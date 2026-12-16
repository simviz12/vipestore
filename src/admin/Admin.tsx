import { useEffect, useMemo, useRef, useState } from "react"
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  ImagePlus,
  Link2,
  Loader2,
  Lock,
  PackageCheck,
  PackageX,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react"
import { STORE_NAME } from "@/config"
import {
  CATEGORIES,
  formatCOP,
  inferCategory,
  isSoldOut,
  uid,
  useCatalog,
  useLookbook,
  type Category,
  type ColorVariant,
  type Product,
  type SizeOption,
} from "@/lib/store"
import {
  checkSession,
  hasSession,
  login,
  logout,
  saveCatalog,
  syncCatalog,
  uploadImage,
  useCapabilities,
  useMode,
  validateImportedCatalog,
} from "@/lib/api"
import { Logo } from "@/components/site/logo"
import { LookbookEditor } from "./LookbookEditor"

const ALL_SIZES = ["XS", "S", "M", "L", "XL", "ÚNICA"] as const
const TAG_OPTIONS = [
  { value: "NUEVO", label: "Nuevo" },
  { value: "EXCLUSIVO", label: "Exclusivo" },
  { value: "ÚLTIMAS", label: "Últimas unidades" },
  { value: "BÁSICO", label: "Básico" },
  { value: "DROP 04", label: "Drop 04" },
  { value: "", label: "Sin etiqueta" },
]

const COLOR_PRESETS: Record<string, string> = {
  negro: "#0B0D10",
  "negro asfalto": "#0B0D10",
  carbón: "#16191E",
  carbon: "#16191E",
  grafito: "#2A313B",
  gris: "#8A94A3",
  "gris niebla": "#8A94A3",
  plata: "#CBD5E1",
  azul: "#1A4FA0",
  "azul noche": "#1E3A5F",
  "azul vitrina": "#1A4FA0",
  "azul eléctrico": "#2E8BFF",
  "azul electrico": "#2E8BFF",
  blanco: "#F2F4F7",
  "blanco tiza": "#F2F4F7",
  hueso: "#E8E2D5",
  beige: "#D6C7B2",
  arena: "#C2B29B",
  café: "#4A3525",
  cafe: "#4A3525",
  verde: "#2E4C3B",
  oliva: "#4D5D3B",
  militar: "#4B5320",
  rojo: "#B91C1C",
  vinotinto: "#6B1D2F",
  morado: "#5B21B6",
  naranja: "#EA580C",
  amarillo: "#EAB308",
}

const msg = (e: unknown) => (e instanceof Error ? e.message : "Algo salió mal. Inténtalo de nuevo.")

type FormState = {
  editingId: string | null
  name: string
  price: string
  cat: Category
  tagMode: string
  customTag: string
  description: string
  sizes: SizeOption[]
  colors: ColorVariant[]
  activeColorIdx: number
}

const makeBlankColor = (name = "Negro", hex = "#0B0D10"): ColorVariant => ({
  id: uid(),
  name,
  hex,
  images: [],
  soldOut: false,
})

const createBlankForm = (): FormState => ({
  editingId: null,
  name: "",
  price: "",
  cat: "Hoodies",
  tagMode: "NUEVO",
  customTag: "",
  description: "",
  sizes: [
    { label: "XS" },
    { label: "S" },
    { label: "M" },
    { label: "L" },
    { label: "XL" },
  ],
  colors: [makeBlankColor()],
  activeColorIdx: 0,
})

function goHome(e: React.MouseEvent<HTMLAnchorElement>) {
  if (window.location.pathname === "/" && window.location.hash) {
    e.preventDefault()
    window.location.hash = ""
  }
}

export default function Admin() {
  const [ok, setOk] = useState(hasSession)
  useEffect(() => {
    let meta = document.querySelector('meta[name="robots"]') as HTMLMetaElement | null
    const created = !meta
    if (!meta) {
      meta = document.createElement("meta")
      meta.name = "robots"
      document.head.appendChild(meta)
    }
    const prev = meta.content
    meta.content = "noindex, nofollow"
    return () => {
      if (created) meta?.remove()
      else if (meta) meta.content = prev
    }
  }, [])

  useEffect(() => {
    if (hasSession()) {
      checkSession().then((valid) => setOk(valid))
    } else {
      syncCatalog()
    }
  }, [])
  return (
    <div className="min-h-[100dvh] bg-[#0B0D10] font-sans text-[#F2F4F7]">
      {ok ? (
        <CatalogPanel
          onLock={() => {
            logout()
            setOk(false)
          }}
        />
      ) : (
        <PinGate onOk={() => setOk(true)} />
      )}
    </div>
  )
}

function PinGate({ onOk }: { onOk: () => void }) {
  const [pin, setPin] = useState("")
  const [showPin, setShowPin] = useState(false)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pin.trim()) {
      setError("Escribe tu clave privada.")
      return
    }
    setBusy(true)
    try {
      await login(pin.trim())
      onOk()
    } catch (err) {
      setError(msg(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-[100dvh] flex-col">
      <header className="border-b border-[#2A313B]">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <Logo size="sm" />
            <span className="inline-flex items-center gap-1.5 rounded-md border border-[#2A313B] px-2 py-1 font-mono text-[11px] tracking-[0.16em] text-[#C3CAD4]">
              <Lock className="h-3 w-3 text-[#2E8BFF]" />
              ACCESO PRIVADO
            </span>
          </div>
          <a href="/" onClick={goHome} className="text-[14px] font-semibold text-[#7FB5FF] no-underline hover:text-[#B3D3FF]">
            Ver la tienda →
          </a>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center px-6 py-12">
        <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-2xl border border-white/10 bg-[#141922] p-7 shadow-[0_24px_64px_rgba(0,0,0,0.65)]">
          <div className="flex flex-col gap-1.5">
            <div className="font-mono text-[11px] tracking-[0.18em] text-[#8A94A3]">ZONA EXCLUSIVA · {STORE_NAME.toUpperCase()}</div>
            <h1 className="m-0 font-display text-[40px] font-normal leading-none">ACCESO PRIVADO</h1>
            <p className="m-0 text-[14px] text-[#C3CAD4]">
              Solo para el titular de la tienda. Ingresa tu clave de acceso para administrar prendas, fotos e inventario.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-pin" className="text-[13px] text-[#C3CAD4]">
              Clave de acceso / PIN
            </label>
            <div className="relative">
              <input
                id="admin-pin"
                type={showPin ? "text" : "password"}
                autoComplete="current-password"
                autoFocus
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value)
                  if (error) setError("")
                }}
                placeholder="••••••••"
                className="vp-in h-12 w-full rounded-xl border border-[#3A424E] bg-[#0B0D10] pr-11 pl-4 font-mono text-[16px] tracking-[0.16em] text-[#F2F4F7]"
              />
              <button
                type="button"
                aria-label={showPin ? "Ocultar clave" : "Mostrar clave"}
                onClick={() => setShowPin((v) => !v)}
                className="absolute top-1/2 right-2.5 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg border-0 bg-transparent text-[#8A94A3] hover:text-[#F2F4F7]"
              >
                {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" className="rounded-xl border border-[#E5484D]/30 bg-[#2A1714] px-3.5 py-2.5 text-[13px] text-[#FFB4A8]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="vs-press flex h-[52px] w-full items-center justify-center gap-2 rounded-xl border-0 bg-[#2E8BFF] text-[15px] font-bold tracking-[0.04em] text-[#0B0D10] disabled:opacity-60"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {busy ? "VERIFICANDO…" : "VERIFICAR Y ENTRAR"}
          </button>
        </form>
      </main>
    </div>
  )
}

function CatalogPanel({ onLock }: { onLock: () => void }) {
  const catalog = useCatalog()
  const lookbook = useLookbook()
  const mode = useMode()
  const caps = useCapabilities()
  const [tab, setTab] = useState<"catalog" | "lookbook">("catalog")

  const [form, setForm] = useState<FormState>(createBlankForm)
  const [customSizeInput, setCustomSizeInput] = useState("")
  const [imageUrlInput, setImageUrlInput] = useState("")
  const [dragging, setDragging] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [freshId, setFreshId] = useState<string | null>(null)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  // Filtros del listado derecho
  const [search, setSearch] = useState("")
  const [catFilter, setCatFilter] = useState<"Todo" | Category>("Todo")
  const [onlySoldOut, setOnlySoldOut] = useState(false)
  const importRef = useRef<HTMLInputElement | null>(null)

  const activeColor = form.colors[form.activeColorIdx] ?? form.colors[0]

  const showNotice = (text: string) => {
    setNotice(text)
    window.setTimeout(() => {
      setNotice((curr) => (curr === text ? "" : curr))
    }, 3800)
  }

  const updateActiveColor = (updater: (c: ColorVariant) => ColorVariant) => {
    setForm((prev) => ({
      ...prev,
      colors: prev.colors.map((c, idx) => (idx === prev.activeColorIdx ? updater(c) : c)),
    }))
  }

  const handleFiles = async (fileList?: FileList | null) => {
    if (!fileList || fileList.length === 0) return
    const files = Array.from(fileList)
    const remainingSlots = Math.max(0, 12 - (activeColor?.images.length ?? 0))
    if (remainingSlots <= 0) {
      setError("Máximo 12 fotos por color.")
      return
    }
    const validFiles = files.filter((f) => /^image\//.test(f.type)).slice(0, remainingSlots)
    if (validFiles.length === 0) {
      setError("Selecciona archivos de imagen válidos (JPG, PNG o WebP).")
      return
    }

    setError("")
    setUploading(true)
    try {
      const uploadedUrls: string[] = []
      for (const file of validFiles) {
        const url = await uploadImage(file)
        uploadedUrls.push(url)
      }
      updateActiveColor((c) => ({
        ...c,
        images: [...c.images, ...uploadedUrls].slice(0, 12),
      }))
      showNotice(uploadedUrls.length === 1 ? "Foto cargada al color." : `${uploadedUrls.length} fotos cargadas al color.`)
    } catch (err) {
      setError(msg(err))
    } finally {
      setUploading(false)
    }
  }

  const handleAddImageUrl = () => {
    const url = imageUrlInput.trim()
    if (!url) return
    if (activeColor.images.length >= 12) {
      setError("Máximo 12 fotos por color.")
      return
    }
    const validRemote = /^(https:\/\/|\/)/.test(url)
    const validLocalData = mode === "local" && url.startsWith("data:image/")
    if (!validRemote && !validLocalData) {
      setError("El enlace debe empezar por https:// o / (ej. /img/foto.jpg).")
      return
    }
    setError("")
    updateActiveColor((c) => ({ ...c, images: [...c.images, url] }))
    setImageUrlInput("")
  }

  const setCoverPhoto = (imgIdx: number) => {
    if (imgIdx <= 0) return
    updateActiveColor((c) => {
      const next = [...c.images]
      const [chosen] = next.splice(imgIdx, 1)
      return { ...c, images: [chosen, ...next] }
    })
  }

  const removePhoto = (imgIdx: number) => {
    updateActiveColor((c) => ({
      ...c,
      images: c.images.filter((_, i) => i !== imgIdx),
    }))
  }

  const toggleSize = (label: string) => {
    setForm((prev) => {
      if (label === "ÚNICA") {
        const currentUnica = prev.sizes.find((s) => s.label === "ÚNICA")
        return { ...prev, sizes: [currentUnica ?? { label: "ÚNICA" }] }
      }
      const withoutUnica = prev.sizes.filter((s) => s.label !== "ÚNICA")
      const exists = withoutUnica.some((s) => s.label === label)
      const next = exists ? withoutUnica.filter((s) => s.label !== label) : [...withoutUnica, { label }]
      return { ...prev, sizes: next.length ? next : [{ label: "M" }] }
    })
  }

  const addCustomSize = () => {
    const label = customSizeInput.trim().toUpperCase().slice(0, 10)
    if (!label) return
    setForm((prev) => {
      const withoutUnica = prev.sizes.filter((s) => s.label !== "ÚNICA")
      if (withoutUnica.some((s) => s.label === label)) return prev
      return { ...prev, sizes: [...withoutUnica, { label }] }
    })
    setCustomSizeInput("")
  }

  const toggleSizeSoldOut = (label: string) => {
    setForm((prev) => ({
      ...prev,
      sizes: prev.sizes.map((s) => (s.label === label ? { ...s, soldOut: !s.soldOut } : s)),
    }))
  }

  const handleColorNameChange = (val: string) => {
    const preset = COLOR_PRESETS[val.trim().toLowerCase()]
    updateActiveColor((c) => ({ ...c, name: val, ...(preset ? { hex: preset } : {}) }))
  }

  const addColorVariant = () => {
    if (form.colors.length >= 10) {
      setError("Máximo 10 colores por prenda.")
      return
    }
    const defaults: [string, string][] = [
      ["Azul eléctrico", "#2E8BFF"],
      ["Blanco tiza", "#F2F4F7"],
      ["Gris niebla", "#8A94A3"],
      ["Grafito", "#2A313B"],
      ["Verde", "#2E4C3B"],
    ]
    const used = new Set(form.colors.map((c) => c.name.trim().toLowerCase()))
    const [nextName, nextHex] = defaults.find(([n]) => !used.has(n.toLowerCase())) ?? [`Color ${form.colors.length + 1}`, "#1E3A5F"]
    setForm((prev) => ({
      ...prev,
      colors: [...prev.colors, makeBlankColor(nextName, nextHex)],
      activeColorIdx: prev.colors.length,
    }))
  }

  const removeColorVariant = (idx: number) => {
    if (form.colors.length <= 1) return
    setForm((prev) => {
      const nextColors = prev.colors.filter((_, i) => i !== idx)
      const nextIdx = Math.min(prev.activeColorIdx, nextColors.length - 1)
      return { ...prev, colors: nextColors, activeColorIdx: nextIdx }
    })
  }

  const resolvedTag = form.tagMode === "CUSTOM" ? form.customTag.trim().toUpperCase().slice(0, 40) : form.tagMode

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name.trim()) {
      setError("Ponle un nombre a la prenda.")
      return
    }
    const numericPrice = Number(form.price.replace(/[^\d]/g, ""))
    if (!numericPrice || numericPrice <= 0 || numericPrice > 100_000_000) {
      setError("Ponle un precio válido en pesos (ej. 189000).")
      return
    }

    const cleanColors: ColorVariant[] = form.colors.map((c, idx) => ({
      id: c.id || uid(),
      name: c.name.trim() || `Color ${idx + 1}`,
      hex: c.hex || "#0B0D10",
      images: c.images,
      ...(c.soldOut ? { soldOut: true } : {}),
    }))

    const cleanSizes: SizeOption[] = (form.sizes.length ? form.sizes : [{ label: "M" }]).map((s) => ({
      label: s.label.trim() || "M",
      ...(s.soldOut ? { soldOut: true } : {}),
    }))

    setError("")
    setSaving(true)
    try {
      const id = form.editingId ?? `p${Date.now()}`
      const product: Product = {
        id,
        name: form.name.trim(),
        price: numericPrice,
        description: form.description.trim() || "Algodón pesado · Corte oversize.",
        tag: resolvedTag,
        category: form.cat,
        sizes: cleanSizes,
        colors: cleanColors,
      }

      const next = form.editingId
        ? catalog.map((x) => (x.id === form.editingId ? product : x))
        : [product, ...catalog]

      await saveCatalog(next)
      setForm(createBlankForm())
      setImageUrlInput("")
      setFreshId(id)
      showNotice(
        form.editingId
          ? `“${product.name}” actualizado en la tienda.`
          : `“${product.name}” publicado y visible en la tienda.`,
      )
    } catch (err) {
      setError(msg(err))
    } finally {
      setSaving(false)
    }
  }

  const handleRemove = async (id: string) => {
    setSaving(true)
    setError("")
    try {
      const next = catalog.filter((x) => x.id !== id)
      await saveCatalog(next)
      setConfirmId(null)
      if (form.editingId === id) setForm(createBlankForm())
      showNotice("Producto eliminado del catálogo.")
    } catch (err) {
      setError(msg(err))
    } finally {
      setSaving(false)
    }
  }

  const handleToggleProductSoldOut = async (p: Product) => {
    setSaving(true)
    setError("")
    try {
      const currentlySoldOut = isSoldOut(p)
      const nextProduct: Product = currentlySoldOut
        ? {
            ...p,
            colors: p.colors.map((c) => ({ ...c, soldOut: false })),
            sizes: p.sizes.every((s) => s.soldOut) ? p.sizes.map((s) => ({ ...s, soldOut: false })) : p.sizes,
          }
        : {
            ...p,
            colors: p.colors.map((c) => ({ ...c, soldOut: true })),
          }

      const next = catalog.map((x) => (x.id === p.id ? nextProduct : x))
      await saveCatalog(next)
      showNotice(currentlySoldOut ? `“${p.name}” reactivado como disponible.` : `“${p.name}” marcado como agotado.`)
    } catch (err) {
      setError(msg(err))
    } finally {
      setSaving(false)
    }
  }

  const handleDuplicate = async (p: Product) => {
    setSaving(true)
    setError("")
    try {
      const copy: Product = {
        ...p,
        id: `p${Date.now()}`,
        name: `${p.name} (Copia)`,
        colors: p.colors.map((c) => ({ ...c, id: uid(), images: [...c.images] })),
        sizes: p.sizes.map((s) => ({ ...s })),
      }
      const next = [copy, ...catalog]
      await saveCatalog(next)
      setFreshId(copy.id)
      startEdit(copy)
      showNotice(`“${p.name}” duplicado. Puedes editarlo a la izquierda.`)
    } catch (err) {
      setError(msg(err))
    } finally {
      setSaving(false)
    }
  }

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= catalog.length) return
    setSaving(true)
    setError("")
    try {
      const next = [...catalog]
      const [moved] = next.splice(index, 1)
      next.splice(target, 0, moved)
      await saveCatalog(next)
    } catch (err) {
      setError(msg(err))
    } finally {
      setSaving(false)
    }
  }

  const handleClearAll = async () => {
    setSaving(true)
    setError("")
    try {
      await saveCatalog([])
      setConfirmReset(false)
      setConfirmId(null)
      setForm(createBlankForm())
      showNotice("Catálogo vaciado. Ya puedes cargar tus prendas reales.")
    } catch (err) {
      setError(msg(err))
    } finally {
      setSaving(false)
    }
  }

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(catalog, null, 2)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const a = document.createElement("a")
    const date = new Date().toISOString().slice(0, 10)
    a.href = url
    a.download = `viper-catalogo-${date}.json`
    a.click()
    URL.revokeObjectURL(url)
    showNotice("Catálogo exportado en JSON.")
  }

  const handleImportJson = async (file?: File | null) => {
    if (!file) return
    setError("")
    try {
      const raw = await file.text()
      const parsed = JSON.parse(raw)
      const list = Array.isArray(parsed) ? parsed : parsed?.products
      const problem = validateImportedCatalog(list, mode === "local")
      if (problem) {
        setError(problem)
        return
      }
      setSaving(true)
      await saveCatalog(list as Product[])
      setForm(createBlankForm())
      showNotice(`Catálogo importado (${(list as Product[]).length} productos).`)
    } catch (err) {
      setError(err instanceof SyntaxError ? "El archivo JSON no tiene un formato válido." : msg(err))
    } finally {
      setSaving(false)
    }
  }

  const startEdit = (p: Product) => {
    const presetTag = TAG_OPTIONS.some((t) => t.value === (p.tag ?? ""))
    setForm({
      editingId: p.id,
      name: p.name,
      price: String(p.price),
      cat: inferCategory(p),
      tagMode: presetTag ? (p.tag ?? "") : "CUSTOM",
      customTag: presetTag ? "" : (p.tag ?? ""),
      description: p.description || "",
      sizes: p.sizes.length ? p.sizes.map((s) => ({ ...s })) : [{ label: "M" }],
      colors: p.colors.length
        ? p.colors.map((c) => ({ ...c, images: [...c.images] }))
        : [makeBlankColor()],
      activeColorIdx: 0,
    })
    setImageUrlInput("")
    setError("")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const numericPricePreview = Number(form.price.replace(/[^\d]/g, ""))
  const withImgCount = catalog.filter((p) => p.colors.some((c) => c.images.length > 0)).length
  const soldOutCount = catalog.filter((p) => isSoldOut(p)).length
  const availableCount = catalog.length - soldOutCount

  const isFiltered = Boolean(search.trim()) || catFilter !== "Todo" || onlySoldOut
  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase()
    return catalog.filter((it) => {
      if (catFilter !== "Todo" && inferCategory(it) !== catFilter) return false
      if (onlySoldOut && !isSoldOut(it)) return false
      if (!q) return true
      const hay = [it.name, it.tag || "", inferCategory(it), ...it.colors.map((c) => c.name)].join(" ").toLowerCase()
      return hay.includes(q)
    })
  }, [catalog, search, catFilter, onlySoldOut])

  return (
    <div className="min-h-[100dvh] w-full bg-[#0B0D10] text-[#F2F4F7]">
      {/* Header del Panel */}
      <header className="sticky top-0 z-30 border-b border-[#2A313B] bg-[#0B0D10]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <div className="flex flex-wrap items-center gap-3">
            <Logo size="sm" />
            <span className="rounded-md border border-[#2A313B] px-2 py-1 font-mono text-[11px] tracking-[0.18em] text-[#C3CAD4]">
              ADMIN
            </span>
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[11px] tracking-[0.08em]"
              style={
                mode === "remote"
                  ? { borderColor: "rgba(37, 211, 102, 0.3)", background: "rgba(37, 211, 102, 0.08)", color: "#25D366" }
                  : { borderColor: "rgba(138, 148, 163, 0.25)", background: "rgba(255, 255, 255, 0.03)", color: "#9BA4B2" }
              }
            >
              <span>●</span>
              {mode === "remote"
                ? "BASE DE DATOS CONECTADA"
                : mode === "loading"
                  ? "VERIFICANDO…"
                  : "MODO LOCAL (ESTE NAVEGADOR)"}
            </span>
            {mode === "remote" && !caps.uploads && (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[10px] text-amber-300">
                Blob sin conectar · pega enlaces https://
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            <a
              href="/"
              onClick={goHome}
              className="inline-flex h-9 items-center rounded-lg border border-[#2E8BFF]/40 bg-[#2E8BFF]/10 px-3.5 text-[13px] font-semibold text-[#7FB5FF] no-underline transition-colors hover:bg-[#2E8BFF]/20 hover:text-[#B3D3FF]"
            >
              Ver la tienda →
            </a>
            <button
              type="button"
              onClick={onLock}
              className="vs-press h-9 rounded-lg border border-[#2A313B] bg-transparent px-3.5 text-[13px] font-semibold text-[#C3CAD4]"
            >
              Salir
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1360px] px-5 pt-8 pb-16 sm:px-6">
        {/* Encabezado + Métricas */}
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-col gap-1.5">
            <h1 className="m-0 font-display text-[44px] font-normal leading-none sm:text-[52px]">
              {tab === "catalog" ? "CATÁLOGO" : "ARMA TU OUTFIT"}
            </h1>
            <div className="text-[14px] text-[#B8BFCA] sm:text-[15px]">
              {tab === "catalog"
                ? "Gestiona prendas, variantes de color, galería de fotos y disponibilidad de tallas en tiempo real."
                : "Sube tus fotos de outfit, fija los puntos sobre cada prenda y selecciona el producto que representa."}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:flex sm:gap-3">
            <div className="flex flex-col gap-0.5 rounded-xl border border-white/[0.06] bg-[#141922] px-4 py-2.5">
              <span className="font-mono text-[10px] tracking-[0.14em] text-[#8A94A3]">PRODUCTOS</span>
              <span className="font-display text-[28px] leading-none">{catalog.length}</span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-xl border border-white/[0.06] bg-[#141922] px-4 py-2.5">
              <span className="font-mono text-[10px] tracking-[0.14em] text-[#8A94A3]">DISPONIBLES</span>
              <span className="font-display text-[28px] leading-none text-[#25D366]">{availableCount}</span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-xl border border-white/[0.06] bg-[#141922] px-4 py-2.5">
              <span className="font-mono text-[10px] tracking-[0.14em] text-[#8A94A3]">AGOTADOS</span>
              <span className="font-display text-[28px] leading-none text-[#FFB4A8]">{soldOutCount}</span>
            </div>
            <div className="flex flex-col gap-0.5 rounded-xl border border-white/[0.06] bg-[#141922] px-4 py-2.5">
              <span className="font-mono text-[10px] tracking-[0.14em] text-[#8A94A3]">CON FOTO</span>
              <span className="font-display text-[28px] leading-none text-[#7FB5FF]">{withImgCount}</span>
            </div>
          </div>
        </div>

        {/* Pestañas: Catálogo vs Arma tu outfit (Lookbook) */}
        <div className="mb-7 flex flex-wrap gap-2 border-b border-white/[0.08] pb-4">
          <button
            type="button"
            onClick={() => setTab("catalog")}
            className="vs-press inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-[13.5px] font-semibold"
            style={
              tab === "catalog"
                ? { borderColor: "#2E8BFF", background: "rgba(46, 139, 255, 0.16)", color: "#F2F4F7" }
                : { borderColor: "#2E3644", background: "#141922", color: "#9BA4B2" }
            }
          >
            <span>Prendas del catálogo</span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-[#C3CAD4]">{catalog.length}</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("lookbook")}
            className="vs-press inline-flex h-10 items-center gap-2 rounded-xl border px-4 text-[13.5px] font-semibold"
            style={
              tab === "lookbook"
                ? { borderColor: "#2E8BFF", background: "rgba(46, 139, 255, 0.16)", color: "#F2F4F7" }
                : { borderColor: "#2E3644", background: "#141922", color: "#9BA4B2" }
            }
          >
            <Sparkles className="h-3.5 w-3.5 text-[#2E8BFF]" />
            <span>Arma tu outfit (Lookbook)</span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[11px] text-[#C3CAD4]">
              {lookbook.reduce((sum, l) => sum + l.hotspots.length, 0)} pts
            </span>
          </button>
        </div>

        {tab === "lookbook" ? (
          <LookbookEditor onGoCatalog={() => setTab("catalog")} />
        ) : (
          <>
            {notice && (
              <div role="status" className="vs-item mb-6 flex items-center gap-2 rounded-xl border border-[#2E8BFF]/40 bg-[#16243A] px-4 py-3 text-[14px] text-[#F2F4F7]">
                <Check className="h-4 w-4 shrink-0 text-[#2E8BFF]" />
                <span>{notice}</span>
              </div>
            )}

            {/* Layout 2 Columnas */}
            <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[440px_minmax(0,1fr)]">
          {/* Izquierda: Formulario Completo Nuevo / Editar Producto */}
          <form
            onSubmit={handleSubmit}
            className="flex w-full min-w-0 flex-col gap-4 rounded-2xl border border-white/[0.08] bg-[#141922] p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
              <div className="font-mono text-[12px] tracking-[0.18em] text-[#7FB5FF]">
                {form.editingId ? "EDITANDO PRENDA" : "NUEVA PRENDA"}
              </div>
              {form.editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setForm(createBlankForm())
                    setImageUrlInput("")
                    setError("")
                  }}
                  className="border-0 bg-transparent p-0 text-[12px] font-semibold text-[#C3CAD4] underline hover:text-white"
                >
                  Cancelar edición
                </button>
              )}
            </div>

            {/* Nombre */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="vp-name" className="text-[12.5px] font-medium text-[#C3CAD4]">
                Nombre de la prenda
              </label>
              <input
                id="vp-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                placeholder="Ej. Hoodie Corona Heavyweight"
                className="vp-in h-11 w-full rounded-xl border border-[#2E3644] bg-[#0B0D10] px-3.5 text-[14.5px] text-[#F2F4F7]"
              />
            </div>

            {/* Precio + Categoría */}
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="vp-price" className="text-[12.5px] font-medium text-[#C3CAD4]">
                    Precio (COP)
                  </label>
                  {numericPricePreview > 0 && (
                    <span className="font-mono text-[11px] text-[#7FB5FF]">{formatCOP(numericPricePreview)}</span>
                  )}
                </div>
                <input
                  id="vp-price"
                  type="text"
                  inputMode="numeric"
                  value={form.price}
                  onChange={(e) => setForm((prev) => ({ ...prev, price: e.target.value }))}
                  placeholder="189000"
                  className="vp-in h-11 w-full rounded-xl border border-[#2E3644] bg-[#0B0D10] px-3.5 text-[14.5px] text-[#F2F4F7]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="vp-cat" className="text-[12.5px] font-medium text-[#C3CAD4]">
                  Categoría
                </label>
                <select
                  id="vp-cat"
                  value={form.cat}
                  onChange={(e) => setForm((prev) => ({ ...prev, cat: e.target.value as Category }))}
                  className="vp-in h-11 w-full rounded-xl border border-[#2E3644] bg-[#0B0D10] px-3 text-[14.5px] text-[#F2F4F7]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Etiqueta */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="vp-tag" className="text-[12.5px] font-medium text-[#C3CAD4]">
                  Etiqueta
                </label>
                <select
                  id="vp-tag"
                  value={form.tagMode}
                  onChange={(e) => setForm((prev) => ({ ...prev, tagMode: e.target.value }))}
                  className="vp-in h-11 w-full rounded-xl border border-[#2E3644] bg-[#0B0D10] px-3 text-[14.5px] text-[#F2F4F7]"
                >
                  {TAG_OPTIONS.map((t) => (
                    <option key={t.label} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                  <option value="CUSTOM">Personalizada…</option>
                </select>
              </div>
              {form.tagMode === "CUSTOM" && (
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="vp-tag-custom" className="text-[12.5px] font-medium text-[#C3CAD4]">
                    Texto etiqueta
                  </label>
                  <input
                    id="vp-tag-custom"
                    type="text"
                    maxLength={40}
                    value={form.customTag}
                    onChange={(e) => setForm((prev) => ({ ...prev, customTag: e.target.value }))}
                    placeholder="EDICIÓN LIMITADA"
                    className="vp-in h-11 w-full rounded-xl border border-[#2E3644] bg-[#0B0D10] px-3 text-[14px] text-[#F2F4F7]"
                  />
                </div>
              )}
            </div>

            {/* Descripción */}
            <div className="flex flex-col gap-1.5">
              <label htmlFor="vp-desc" className="text-[12.5px] font-medium text-[#C3CAD4]">
                Descripción corta
              </label>
              <textarea
                id="vp-desc"
                rows={2}
                maxLength={1000}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="Algodón pesado 420 g · Corte oversize con capota estructurada."
                className="vp-in w-full resize-none rounded-xl border border-[#2E3644] bg-[#0B0D10] px-3.5 py-2.5 text-[13.5px] leading-relaxed text-[#F2F4F7]"
              />
            </div>

            {/* Tallas + Stock por talla */}
            <div className="flex flex-col gap-2.5 rounded-xl border border-white/[0.06] bg-[#0B0D10]/55 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[#C3CAD4]">Tallas del producto</span>
                <span className="font-mono text-[10px] text-[#8A94A3]">ACTIVA LAS TALLAS</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5">
                {ALL_SIZES.map((s) => {
                  const on = form.sizes.some((sz) => sz.label === s)
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => toggleSize(s)}
                      className="vs-press h-9 rounded-lg text-[12px] font-semibold"
                      style={
                        on
                          ? { background: "#E8EAED", color: "#0B0D10", border: "1px solid #E8EAED" }
                          : { background: "#0B0D10", color: "#8A94A3", border: "1px solid #2E3644" }
                      }
                    >
                      {s}
                    </button>
                  )
                })}
              </div>

              {/* Talla personalizada (p.ej. 28, 30, 32, XXL) */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={10}
                  value={customSizeInput}
                  onChange={(e) => setCustomSizeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      addCustomSize()
                    }
                  }}
                  placeholder="Otra talla (ej. 30, XXL)"
                  className="vp-in h-9 min-w-0 flex-1 rounded-lg border border-[#2E3644] bg-[#0B0D10] px-3 text-[12.5px] text-[#F2F4F7]"
                />
                <button
                  type="button"
                  onClick={addCustomSize}
                  className="vs-press flex h-9 items-center gap-1 rounded-lg border border-[#2E3644] bg-[#141922] px-3 text-[12px] font-semibold text-[#E8EAED]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Talla
                </button>
              </div>

              {/* Control de agotado por talla */}
              {form.sizes.length > 0 && (
                <div className="border-t border-white/[0.06] pt-2.5">
                  <div className="mb-1.5 text-[11px] text-[#8A94A3]">
                    Estado por talla (toca una talla para marcarla agotada / disponible):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {form.sizes.map((sz) => (
                      <button
                        key={sz.label}
                        type="button"
                        onClick={() => toggleSizeSoldOut(sz.label)}
                        className="vs-press inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11px]"
                        style={
                          sz.soldOut
                            ? { borderColor: "rgba(229, 72, 77, 0.45)", background: "rgba(229, 72, 77, 0.12)", color: "#FFB4A8" }
                            : { borderColor: "rgba(37, 211, 102, 0.3)", background: "rgba(37, 211, 102, 0.08)", color: "#9FE6B8" }
                        }
                      >
                        <span className={sz.soldOut ? "line-through" : ""}>{sz.label}</span>
                        <span>{sz.soldOut ? "· Agotada" : "· OK"}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Variantes de Color y Galería de Fotos */}
            <div className="flex flex-col gap-3 rounded-xl border border-white/[0.06] bg-[#0B0D10]/55 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] tracking-[0.14em] text-[#C3CAD4]">
                  COLORES Y FOTOS ({form.colors.length})
                </span>
                <button
                  type="button"
                  onClick={addColorVariant}
                  className="vs-press inline-flex h-8 items-center gap-1 rounded-lg border border-[#2E8BFF]/40 bg-[#2E8BFF]/10 px-2.5 text-[12px] font-semibold text-[#7FB5FF]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Agregar color
                </button>
              </div>

              {/* Pestañas de colores */}
              <div className="flex flex-wrap gap-1.5">
                {form.colors.map((c, idx) => {
                  const active = idx === form.activeColorIdx
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, activeColorIdx: idx }))}
                      className="vs-press inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 text-[12px] font-medium"
                      style={
                        active
                          ? { borderColor: "#2E8BFF", background: "rgba(46, 139, 255, 0.14)", color: "#F2F4F7" }
                          : { borderColor: "#2A313B", background: "#0B0D10", color: "#9BA4B2" }
                      }
                    >
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-white/25"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className={c.soldOut ? "line-through opacity-70" : ""}>{c.name || `Color ${idx + 1}`}</span>
                      <span className="font-mono text-[10px] text-[#8A94A3]">({c.images.length})</span>
                    </button>
                  )
                })}
              </div>

              {/* Editor del color activo */}
              <div className="space-y-3 border-t border-white/[0.06] pt-3">
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    aria-label="Nombre del color"
                    value={activeColor.name}
                    onChange={(e) => handleColorNameChange(e.target.value)}
                    placeholder="Nombre del color (ej. Negro asfalto)"
                    className="vp-in h-10 min-w-0 flex-1 rounded-xl border border-[#2E3644] bg-[#0B0D10] px-3 text-[13.5px] text-[#F2F4F7]"
                  />
                  <input
                    type="color"
                    aria-label="Tono del color"
                    value={activeColor.hex}
                    onChange={(e) => updateActiveColor((c) => ({ ...c, hex: e.target.value }))}
                    className="h-10 w-10 shrink-0 cursor-pointer rounded-xl border border-[#2E3644] bg-[#0B0D10] p-1"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => updateActiveColor((c) => ({ ...c, soldOut: !c.soldOut }))}
                    className="vs-press inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-medium"
                    style={
                      activeColor.soldOut
                        ? { borderColor: "rgba(229, 72, 77, 0.45)", background: "rgba(229, 72, 77, 0.12)", color: "#FFB4A8" }
                        : { borderColor: "#2E3644", background: "#0B0D10", color: "#C3CAD4" }
                    }
                  >
                    {activeColor.soldOut ? "● Color marcado AGOTADO" : "Marcar color agotado"}
                  </button>

                  {form.colors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeColorVariant(form.activeColorIdx)}
                      className="vs-press inline-flex h-8 items-center gap-1 rounded-lg border border-[#E5484D]/30 bg-transparent px-2.5 text-[12px] font-medium text-[#FFB4A8] hover:bg-[#E5484D]/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Quitar color
                    </button>
                  )}
                </div>

                {/* Dropzone de fotos del color */}
                <label
                  htmlFor="vp-file"
                  onDragOver={(e) => {
                    e.preventDefault()
                    if (!dragging) setDragging(true)
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault()
                    setDragging(false)
                    handleFiles(e.dataTransfer.files)
                  }}
                  className="vp-drop relative flex min-h-[132px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl px-4 py-4 text-center text-[#C3CAD4]"
                  style={{
                    border: `2px dashed ${dragging ? "#2E8BFF" : "#303846"}`,
                    background: dragging ? "#16243A" : "#0B0D10",
                  }}
                >
                  {uploading ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="h-6 w-6 animate-spin text-[#2E8BFF]" />
                      <span className="text-[13px] text-[#C3CAD4]">Optimizando foto…</span>
                    </div>
                  ) : (
                    <>
                      <ImagePlus className="h-6 w-6 text-[#7FB5FF]" />
                      <span className="text-[13.5px] font-semibold text-[#F2F4F7]">
                        Sube o arrastra fotos para {activeColor.name || "este color"}
                      </span>
                      <span className="text-[11.5px] text-[#8A94A3]">
                        JPG, PNG o WebP · Hasta 12 fotos ({activeColor.images.length}/12)
                      </span>
                    </>
                  )}
                </label>
                <input
                  id="vp-file"
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => {
                    handleFiles(e.target.files)
                    e.target.value = ""
                  }}
                  className="sr-only"
                />

                {/* Pegar enlace de foto */}
                <div className="flex items-center gap-2">
                  <div className="relative min-w-0 flex-1">
                    <Link2 className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#6F7887]" />
                    <input
                      type="text"
                      value={imageUrlInput}
                      onChange={(e) => setImageUrlInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault()
                          handleAddImageUrl()
                        }
                      }}
                      placeholder="O pega enlace https://..."
                      className="vp-in h-9 w-full rounded-lg border border-[#2E3644] bg-[#0B0D10] pr-3 pl-8 text-[12.5px] text-[#F2F4F7]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddImageUrl}
                    className="vs-press h-9 shrink-0 rounded-lg border border-[#2E3644] bg-[#141922] px-3 text-[12px] font-semibold text-[#E8EAED]"
                  >
                    Agregar URL
                  </button>
                </div>

                {/* Miniaturas cargadas */}
                {activeColor.images.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 pt-1">
                    {activeColor.images.map((url, imgIdx) => (
                      <div key={`${url.slice(0, 24)}-${imgIdx}`} className="group relative aspect-[4/5] overflow-hidden rounded-lg border border-white/10 bg-[#1A1E24]">
                        <img src={url} alt={`Foto ${imgIdx + 1}`} className="h-full w-full object-cover" />
                        {imgIdx === 0 && (
                          <span className="absolute top-1.5 left-1.5 rounded bg-[#2E8BFF] px-1.5 py-0.5 font-mono text-[9px] font-bold text-[#0B0D10]">
                            PORTADA
                          </span>
                        )}
                        <div className="absolute right-1.5 bottom-1.5 left-1.5 flex items-center justify-between gap-1">
                          {imgIdx > 0 ? (
                            <button
                              type="button"
                              title="Usar como portada"
                              onClick={() => setCoverPhoto(imgIdx)}
                              className="flex h-6 items-center gap-1 rounded bg-[#0B0D10]/90 px-1.5 text-[10px] font-semibold text-[#F2F4F7] hover:bg-[#2E8BFF] hover:text-[#0B0D10]"
                            >
                              <Star className="h-3 w-3" />
                              Portada
                            </button>
                          ) : (
                            <span />
                          )}
                          <button
                            type="button"
                            aria-label={`Quitar foto ${imgIdx + 1}`}
                            onClick={() => removePhoto(imgIdx)}
                            className="flex h-6 w-6 items-center justify-center rounded bg-[#0B0D10]/90 text-[#FFB4A8] hover:bg-[#E5484D] hover:text-[#0B0D10]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {error && (
              <div role="alert" className="rounded-xl border border-[#E5484D]/30 bg-[#2A1714] px-3.5 py-2.5 text-[13px] text-[#FFB4A8]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={saving || uploading}
              className="vs-press flex h-[52px] items-center justify-center gap-2 rounded-xl border-0 bg-[#2E8BFF] text-[15px] font-bold tracking-[0.04em] text-[#0B0D10] shadow-[0_8px_24px_rgba(46,139,255,0.25)] disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {form.editingId ? "GUARDAR CAMBIOS" : "PUBLICAR EN CATÁLOGO"}
            </button>
          </form>

          {/* Derecha: Gestor del Catálogo */}
          <div className="flex min-w-0 flex-col gap-4">
            {/* Barra de herramientas, búsqueda y respaldo */}
            <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#141922] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="font-mono text-[12px] tracking-[0.18em] text-[#8A94A3]">
                  EN LA TIENDA AHORA ({filteredCatalog.length})
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportJson}
                    className="vs-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2E3644] bg-[#0B0D10] px-3 text-[12px] font-semibold text-[#C3CAD4] hover:text-white"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exportar JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => importRef.current?.click()}
                    disabled={saving}
                    className="vs-press inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#2E3644] bg-[#0B0D10] px-3 text-[12px] font-semibold text-[#C3CAD4] hover:text-white"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    Importar JSON
                  </button>
                  <input
                    ref={importRef}
                    type="file"
                    accept="application/json,.json"
                    className="sr-only"
                    onChange={(e) => {
                      handleImportJson(e.target.files?.[0])
                      e.target.value = ""
                    }}
                  />

                  {catalog.length > 0 &&
                    (confirmReset ? (
                      <div className="flex items-center gap-1.5 rounded-lg border border-[#E5484D]/40 bg-[#2A1714] px-2.5 py-1">
                        <span className="text-[12px] text-[#FFB4A8]">¿Vaciar todo?</span>
                        <button
                          type="button"
                          onClick={handleClearAll}
                          disabled={saving}
                          className="vs-press h-7 rounded border-0 bg-[#E5484D] px-2.5 text-[12px] font-bold text-[#0B0D10]"
                        >
                          Sí
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="vs-press h-7 rounded border border-[#3A424E] bg-transparent px-2.5 text-[12px] font-semibold text-[#F2F4F7]"
                        >
                          No
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmReset(true)}
                        className="vs-press h-9 rounded-lg border border-[#2E3644] bg-transparent px-3 text-[12px] font-semibold text-[#9BA4B2] hover:text-white"
                      >
                        Vaciar catálogo
                      </button>
                    ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative min-w-[200px] flex-1">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#6F7887]" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar prenda, color o etiqueta…"
                    className="vp-in h-10 w-full rounded-xl border border-[#2E3644] bg-[#0B0D10] pr-3 pl-9 text-[13.5px] text-[#F2F4F7]"
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {(["Todo", ...CATEGORIES] as const).map((cat) => {
                    const active = catFilter === cat
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCatFilter(cat)}
                        className="vs-press h-9 rounded-full border px-3.5 text-[12px] font-semibold"
                        style={
                          active
                            ? { borderColor: "#E8EAED", background: "#E8EAED", color: "#0B0D10" }
                            : { borderColor: "#2E3644", background: "#0B0D10", color: "#C3CAD4" }
                        }
                      >
                        {cat}
                      </button>
                    )
                  })}
                  {soldOutCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setOnlySoldOut((v) => !v)}
                      className="vs-press h-9 rounded-full border px-3.5 text-[12px] font-semibold"
                      style={
                        onlySoldOut
                          ? { borderColor: "#E5484D", background: "#E5484D", color: "#0B0D10" }
                          : { borderColor: "rgba(229, 72, 77, 0.35)", background: "transparent", color: "#FFB4A8" }
                      }
                    >
                      Agotados ({soldOutCount})
                    </button>
                  )}
                </div>
              </div>
            </div>

            {filteredCatalog.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-[#3A424E] p-12 text-center text-[#C3CAD4]">
                {catalog.length === 0
                  ? "El catálogo está vacío. Agrega tu primer producto a la izquierda."
                  : "No hay prendas que coincidan con ese filtro."}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {filteredCatalog.map((it) => {
                  const realIndex = catalog.findIndex((p) => p.id === it.id)
                  const soldOut = isSoldOut(it)
                  const primary = it.colors.find((c) => !c.soldOut) ?? it.colors[0]
                  const img = primary?.images[0] || it.colors.find((c) => c.images.length > 0)?.images[0] || ""
                  const totalPhotos = it.colors.reduce((sum, c) => sum + c.images.length, 0)
                  const confirming = confirmId === it.id

                  return (
                    <div
                      key={it.id}
                      className={`flex flex-col overflow-hidden rounded-2xl border border-white/[0.07] bg-[#141922] ${freshId === it.id ? "vp-new" : ""}`}
                    >
                      <div className="relative flex h-[220px] items-center justify-center overflow-hidden bg-[#1F2632]">
                        {img ? (
                          <img
                            src={img}
                            alt={it.name}
                            className={`absolute inset-0 h-full w-full object-cover ${soldOut ? "opacity-45 grayscale" : ""}`}
                          />
                        ) : (
                          <span className="font-mono text-[11px] text-[#8A94A3]">SIN FOTO</span>
                        )}

                        {(soldOut || it.tag !== "") && (
                          <span
                            className="absolute top-2.5 left-2.5 rounded bg-[#0B0D10]/90 px-2 py-1 font-mono text-[10px] tracking-[0.14em] text-[#F2F4F7]"
                            style={{ border: `1px solid ${soldOut ? "#E5484D" : "#2E8BFF"}` }}
                          >
                            {soldOut ? "AGOTADO" : it.tag || "NUEVO"}
                          </span>
                        )}

                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                          <span className="rounded bg-[#0B0D10]/85 px-2 py-0.5 font-mono text-[10px] text-[#C3CAD4]">
                            {totalPhotos} {totalPhotos === 1 ? "foto" : "fotos"}
                          </span>
                          {!isFiltered && catalog.length > 1 && (
                            <>
                              <button
                                type="button"
                                aria-label={`Mover ${it.name} arriba`}
                                disabled={saving || realIndex === 0}
                                onClick={() => handleMove(realIndex, -1)}
                                className="flex h-6 w-6 items-center justify-center rounded bg-[#0B0D10]/85 text-[#E8EAED] disabled:opacity-30"
                              >
                                <ArrowUp className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Mover ${it.name} abajo`}
                                disabled={saving || realIndex === catalog.length - 1}
                                onClick={() => handleMove(realIndex, 1)}
                                className="flex h-6 w-6 items-center justify-center rounded bg-[#0B0D10]/85 text-[#E8EAED] disabled:opacity-30"
                              >
                                <ArrowDown className="h-3.5 w-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-1 flex-col gap-2 px-3.5 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="truncate text-[15px] font-semibold text-[#F2F4F7]">{it.name}</div>
                            <div className="mt-0.5 text-[12px] text-[#8A94A3]">
                              {inferCategory(it)} · {formatCOP(it.price)}
                            </div>
                          </div>
                        </div>

                        {/* Colores */}
                        <div className="flex flex-wrap items-center gap-1.5">
                          {it.colors.map((c) => (
                            <span
                              key={c.id}
                              title={`${c.name}${c.soldOut ? " (Agotado)" : ""}`}
                              className={`inline-flex items-center gap-1 rounded-full border border-white/10 bg-[#0B0D10]/70 px-2 py-0.5 text-[11px] ${
                                c.soldOut ? "text-[#8A94A3] line-through opacity-60" : "text-[#C3CAD4]"
                              }`}
                            >
                              <span className="h-2.5 w-2.5 rounded-full border border-white/25" style={{ backgroundColor: c.hex }} />
                              {c.name}
                            </span>
                          ))}
                        </div>

                        {/* Tallas */}
                        <div className="flex flex-wrap gap-1">
                          {it.sizes.map((s) => (
                            <span
                              key={s.label}
                              className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                                s.soldOut
                                  ? "bg-[#2A1714] text-[#FFB4A8] line-through opacity-75"
                                  : "bg-[#0B0D10]/80 text-[#C3CAD4]"
                              }`}
                            >
                              {s.label}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="border-t border-white/[0.06] px-3.5 py-3">
                        {confirming ? (
                          <div className="flex items-center gap-2">
                            <span className="flex-1 text-[13px] text-[#FFB4A8]">¿Eliminar prenda?</span>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleRemove(it.id)}
                              className="vs-press h-9 rounded-lg border-0 bg-[#E5484D] px-3.5 text-[12.5px] font-bold text-[#0B0D10]"
                            >
                              Sí
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmId(null)}
                              className="vs-press h-9 rounded-lg border border-[#3A424E] bg-transparent px-3.5 text-[12.5px] font-semibold text-[#F2F4F7]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => startEdit(it)}
                              className="vs-press flex h-9 items-center justify-center rounded-lg border border-[#2E3644] bg-[#0B0D10] text-[12.5px] font-semibold text-[#F2F4F7] hover:border-[#2E8BFF]"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleToggleProductSoldOut(it)}
                              className="vs-press flex h-9 items-center justify-center gap-1 rounded-lg border border-[#2E3644] bg-[#0B0D10] text-[12.5px] font-semibold"
                              style={{ color: soldOut ? "#25D366" : "#FFB4A8" }}
                            >
                              {soldOut ? <PackageCheck className="h-3.5 w-3.5" /> : <PackageX className="h-3.5 w-3.5" />}
                              {soldOut ? "Reactivar" : "Agotar"}
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleDuplicate(it)}
                              className="vs-press flex h-9 items-center justify-center gap-1 rounded-lg border border-[#2E3644] bg-transparent text-[12px] font-medium text-[#C3CAD4]"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              Duplicar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmId(it.id)}
                              aria-label={`Eliminar ${it.name}`}
                              className="vs-press flex h-9 items-center justify-center gap-1 rounded-lg border border-[#2E3644] bg-transparent text-[12px] font-medium text-[#FFB4A8]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Eliminar
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
          </>
        )}
      </div>
    </div>
  )
}
