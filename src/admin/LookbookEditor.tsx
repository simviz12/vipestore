import { useEffect, useRef, useState } from "react"
import {
  ArrowDown,
  ArrowUp,
  Check,
  Crosshair,
  Eye,
  EyeOff,
  ImagePlus,
  Link2,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react"
import {
  formatCOP,
  inferCategory,
  uid,
  useCatalog,
  useLookbook,
  type Category,
  type LookbookHotspot,
  type LookbookSlide,
  type Product,
} from "@/lib/store"
import { saveLookbook, uploadImage, useMode } from "@/lib/api"

const SECTION_SUGGESTIONS: string[] = [
  "Parte superior",
  "Pantalón",
  "Chaqueta",
  "Conjunto",
  "Camiseta",
  "Gorra",
  "Reloj",
  "Carriel",
  "Accesorio",
]

const CATEGORY_TO_SECTION: Record<Category, string> = {
  Hoodies: "Parte superior",
  Pantalones: "Pantalón",
  Camisetas: "Camiseta",
  Chaquetas: "Chaqueta",
  Conjuntos: "Conjunto",
  Gorras: "Gorra",
  Relojes: "Reloj",
  Carrieles: "Carriel",
  Accesorios: "Accesorio",
}

const msg = (e: unknown) => (e instanceof Error ? e.message : "Algo salió mal. Inténtalo de nuevo.")
const clampPct = (n: number) => Math.round(Math.min(97, Math.max(3, n)) * 10) / 10

const createEmptySlide = (index: number): LookbookSlide => ({
  id: `look-${uid()}`,
  badge: `LOOK ${String(index + 1).padStart(2, "0")} · COLECCIÓN`,
  image: "",
  hotspots: [],
})

function cloneSlides(slides: LookbookSlide[]): LookbookSlide[] {
  return slides.map((s) => ({
    ...s,
    hotspots: s.hotspots.map((h) => ({ ...h })),
  }))
}

export function LookbookEditor({ onGoCatalog }: { onGoCatalog: () => void }) {
  const catalog = useCatalog()
  const savedLookbook = useLookbook()
  const mode = useMode()

  const [slides, setSlides] = useState<LookbookSlide[]>(() =>
    savedLookbook.length > 0 ? cloneSlides(savedLookbook) : [createEmptySlide(0)],
  )
  const [activeSlideIdx, setActiveSlideIdx] = useState(0)
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(
    () => savedLookbook[0]?.hotspots[0]?.id ?? null,
  )
  const [clickMode, setClickMode] = useState<"add" | "move">("add")
  const [showPreviewCard, setShowPreviewCard] = useState(true)
  const [imageUrlInput, setImageUrlInput] = useState("")
  const [draggingFile, setDraggingFile] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const canvasRef = useRef<HTMLDivElement | null>(null)
  const draggingSpotRef = useRef<{ id: string; moved: boolean } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  // Sincroniza cuando llega el lookbook publicado y el editor no tiene cambios sin guardar.
  // También aplica una lista vacía, para que un look ya borrado no vuelva a pintarse.
  useEffect(() => {
    if (dirty || removing) return
    if (savedLookbook.length === 0) {
      setSlides((curr) => {
        const onlyBlankDraft = curr.length === 1 && !curr[0].image && curr[0].hotspots.length === 0
        return onlyBlankDraft ? curr : [createEmptySlide(0)]
      })
      setSelectedSpotId(null)
      return
    }
    setSlides(cloneSlides(savedLookbook))
    setSelectedSpotId((curr) => curr ?? savedLookbook[0]?.hotspots[0]?.id ?? null)
  }, [savedLookbook, dirty, removing])

  const activeSlide = slides[activeSlideIdx] ?? slides[0]
  const selectedSpot = activeSlide?.hotspots.find((h) => h.id === selectedSpotId) ?? null

  const showNotice = (text: string) => {
    setNotice(text)
    window.setTimeout(() => {
      setNotice((curr) => (curr === text ? "" : curr))
    }, 3800)
  }

  const updateSlide = (updater: (slide: LookbookSlide) => LookbookSlide) => {
    setDirty(true)
    setError("")
    setSlides((prev) => prev.map((s, idx) => (idx === activeSlideIdx ? updater(s) : s)))
  }

  const updateSpot = (spotId: string, updater: (spot: LookbookHotspot) => LookbookHotspot) => {
    updateSlide((slide) => ({
      ...slide,
      hotspots: slide.hotspots.map((h) => (h.id === spotId ? updater(h) : h)),
    }))
  }

  const pickDefaultProduct = (slide: LookbookSlide): Product | undefined => {
    const usedIds = new Set(slide.hotspots.map((h) => h.productId))
    return catalog.find((p) => !usedIds.has(p.id)) ?? catalog[0]
  }

  const sectionForProduct = (p?: Product) => {
    if (!p) return "Prenda"
    return CATEGORY_TO_SECTION[inferCategory(p)] || "Prenda"
  }

  const handleUploadFile = async (file?: File | null) => {
    if (!file) return
    if (!/^image\//.test(file.type)) {
      setError("Ese archivo no es una imagen válida (usa JPG, PNG o WebP).")
      return
    }
    setError("")
    setUploading(true)
    try {
      const url = await uploadImage(file)
      updateSlide((s) => ({ ...s, image: url }))
      showNotice("Foto del outfit cargada. Ya puedes fijar los puntos sobre las prendas.")
    } catch (err) {
      setError(msg(err))
    } finally {
      setUploading(false)
    }
  }

  const handleApplyUrl = () => {
    const url = imageUrlInput.trim()
    if (!url) return
    const validRemote = /^(https:\/\/|\/)/.test(url)
    const validLocalData = mode === "local" && url.startsWith("data:image/")
    if (!validRemote && !validLocalData) {
      setError("El enlace de imagen debe empezar por https:// o /.")
      return
    }
    updateSlide((s) => ({ ...s, image: url }))
    setImageUrlInput("")
  }

  const getCoordsFromClient = (clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return null
    const x = clampPct(((clientX - rect.left) / rect.width) * 100)
    const y = clampPct(((clientY - rect.top) / rect.height) * 100)
    return { x, y }
  }

  const addSpotAt = (x: number, y: number) => {
    if (activeSlide.hotspots.length >= 20) {
      setError("Máximo 20 puntos por look.")
      return
    }
    const prod = pickDefaultProduct(activeSlide)
    const spot: LookbookHotspot = {
      id: `pt-${uid()}`,
      x,
      y,
      label: sectionForProduct(prod),
      productId: prod?.id ?? "",
    }
    updateSlide((s) => ({ ...s, hotspots: [...s.hotspots, spot] }))
    setSelectedSpotId(spot.id)
    setClickMode("add")
  }

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!activeSlide.image) return
    // Si acabamos de soltar un drag de punto, no agregamos otro punto encima
    if (draggingSpotRef.current?.moved) return
    const coords = getCoordsFromClient(e.clientX, e.clientY)
    if (!coords) return

    if (clickMode === "move" && selectedSpot) {
      updateSpot(selectedSpot.id, (h) => ({ ...h, x: coords.x, y: coords.y }))
      setClickMode("add")
      return
    }

    addSpotAt(coords.x, coords.y)
  }

  const handleSpotPointerDown = (e: React.PointerEvent<HTMLButtonElement>, spotId: string) => {
    e.stopPropagation()
    setSelectedSpotId(spotId)
    e.currentTarget.setPointerCapture(e.pointerId)
    draggingSpotRef.current = { id: spotId, moved: false }
  }

  const handleSpotPointerMove = (e: React.PointerEvent<HTMLButtonElement>, spotId: string) => {
    if (!draggingSpotRef.current || draggingSpotRef.current.id !== spotId) return
    const coords = getCoordsFromClient(e.clientX, e.clientY)
    if (!coords) return
    draggingSpotRef.current.moved = true
    updateSpot(spotId, (h) => ({ ...h, x: coords.x, y: coords.y }))
  }

  const handleSpotPointerUp = (e: React.PointerEvent<HTMLButtonElement>, spotId: string) => {
    if (!draggingSpotRef.current || draggingSpotRef.current.id !== spotId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
    window.setTimeout(() => {
      draggingSpotRef.current = null
    }, 0)
  }

  const handleRemoveSpot = (spotId: string) => {
    const remaining = activeSlide.hotspots.filter((h) => h.id !== spotId)
    updateSlide((s) => ({ ...s, hotspots: remaining }))
    if (selectedSpotId === spotId) {
      setSelectedSpotId(remaining[0]?.id ?? null)
      setClickMode("add")
    }
  }

  const handleMoveSpotOrder = (idx: number, delta: -1 | 1) => {
    const target = idx + delta
    if (target < 0 || target >= activeSlide.hotspots.length) return
    updateSlide((s) => {
      const next = [...s.hotspots]
      const [item] = next.splice(idx, 1)
      next.splice(target, 0, item)
      return { ...s, hotspots: next }
    })
  }

  const handleProductChange = (spotId: string, productId: string) => {
    const prod = catalog.find((p) => p.id === productId)
    updateSpot(spotId, (h) => {
      const isGenericOrPreviousAuto =
        !h.label.trim() ||
        h.label === "Prenda" ||
        Object.values(CATEGORY_TO_SECTION).includes(h.label)
      return {
        ...h,
        productId,
        label: prod && isGenericOrPreviousAuto ? sectionForProduct(prod) : h.label,
      }
    })
  }

  const handleAddSlide = () => {
    if (slides.length >= 12) {
      setError("Máximo 12 looks.")
      return
    }
    const created = createEmptySlide(slides.length)
    setDirty(true)
    setSlides((prev) => [...prev, created])
    setActiveSlideIdx(slides.length)
    setSelectedSpotId(null)
    setClickMode("add")
  }

  const normalizeSlide = (s: LookbookSlide, idx: number): LookbookSlide => ({
    id: s.id || `look-${uid()}`,
    badge: s.badge.trim() || `LOOK ${String(idx + 1).padStart(2, "0")} · COLECCIÓN`,
    image: s.image.trim(),
    hotspots: s.hotspots.map((h) => ({
      id: h.id || `pt-${uid()}`,
      x: clampPct(h.x),
      y: clampPct(h.y),
      label: h.label.trim() || "Prenda",
      productId: h.productId,
    })),
  })

  const slideProblem = (s: LookbookSlide): string | null => {
    if (!s.image && s.hotspots.length === 0) return null
    if (!s.image) return `El look “${s.badge}” tiene puntos pero le falta la foto.`
    if (s.hotspots.length === 0) {
      return `Agrega al menos 1 punto sobre la foto de “${s.badge}” (o quita el look si aún no lo vas a mostrar).`
    }
    const missingProduct = s.hotspots.find((h) => !h.productId || !catalog.some((p) => p.id === h.productId))
    if (missingProduct) {
      return `El punto “${missingProduct.label}” en “${s.badge}” necesita tener un producto seleccionado.`
    }
    return null
  }

  /** Looks listos para publicar. Un borrador a medias no bloquea el borrado de otro look. */
  const publishableSlides = (list: LookbookSlide[]) => {
    const out: LookbookSlide[] = []
    list.forEach((raw, idx) => {
      const slide = normalizeSlide(raw, out.length || idx)
      if (!slide.image && slide.hotspots.length === 0) return
      if (!slideProblem(slide)) {
        out.push(slide)
        return
      }
      const previous = savedLookbook.find((s) => s.id === raw.id)
      if (previous) out.push(cloneSlides([previous])[0])
    })
    return out
  }

  const handleRemoveSlide = async (idx: number) => {
    const removed = slides[idx]
    if (!removed || saving || removing) return

    const snapshot = cloneSlides(slides)
    const snapshotIdx = activeSlideIdx
    const snapshotSpot = selectedSpotId
    const snapshotDirty = dirty

    const next = slides.length <= 1 ? [createEmptySlide(0)] : slides.filter((_, i) => i !== idx)
    const nextIdx = slides.length <= 1 ? 0 : Math.min(activeSlideIdx, next.length - 1)

    setError("")
    setDirty(true)
    setSlides(next)
    setActiveSlideIdx(nextIdx)
    setSelectedSpotId(next[nextIdx]?.hotspots[0]?.id ?? null)
    setClickMode("add")

    const removedWasPublished = savedLookbook.some((s) => s.id === removed.id)
    if (!removedWasPublished) {
      showNotice("Ese look todavía no estaba publicado. Quedó fuera del editor.")
      return
    }

    setRemoving(true)
    try {
      const toSave = publishableSlides(next)
      await saveLookbook(toSave)
      const hasDraft = next.some((s) => {
        const normalized = normalizeSlide(s, 0)
        return Boolean(normalized.image || normalized.hotspots.length) && Boolean(slideProblem(normalized))
      })
      setDirty(hasDraft)
      showNotice(
        toSave.length === 0
          ? "Look eliminado. Ya no aparece en la tienda."
          : "Look eliminado. La tienda ya quedó actualizada.",
      )
    } catch (err) {
      setSlides(snapshot)
      setActiveSlideIdx(snapshotIdx)
      setSelectedSpotId(snapshotSpot)
      setDirty(snapshotDirty)
      setError(msg(err))
    } finally {
      setRemoving(false)
    }
  }

  const handleSaveAll = async () => {
    setError("")
    const toSave = slides
      .map((s, idx) => normalizeSlide(s, idx))
      .filter((s) => s.image !== "" || s.hotspots.length > 0)

    for (const s of toSave) {
      const problem = slideProblem(s)
      if (problem) {
        setError(problem)
        return
      }
    }

    setSaving(true)
    try {
      await saveLookbook(toSave)
      setDirty(false)
      if (toSave.length === 0) {
        setSlides([createEmptySlide(0)])
        setActiveSlideIdx(0)
        setSelectedSpotId(null)
        showNotice("Lookbook ocultado en la tienda.")
      } else {
        setSlides(cloneSlides(toSave))
        setActiveSlideIdx((curr) => Math.min(curr, toSave.length - 1))
        showNotice("¡Lookbook guardado! Ya se ve en la sección «Arma tu outfit» de la tienda.")
      }
    } catch (err) {
      setError(msg(err))
    } finally {
      setSaving(false)
    }
  }

  const previewSpot = selectedSpot ?? activeSlide?.hotspots[0] ?? null
  const previewProduct = previewSpot ? catalog.find((p) => p.id === previewSpot.productId) : undefined

  return (
    <div className="flex flex-col gap-6">
      {/* Barra superior del Lookbook */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/[0.08] bg-[#141922] p-4 sm:p-5">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 font-mono text-[11px] tracking-[0.16em] text-[#7FB5FF]">
            <Sparkles className="h-3.5 w-3.5" />
            <span>EDITOR VISUAL · ARMA TU OUTFIT</span>
          </div>
          <p className="m-0 text-[13.5px] text-[#B8BFCA]">
            Sube una foto de outfit, toca la imagen para poner cada punto en la prenda exacta y elige qué producto del catálogo representa.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveAll}
          disabled={saving || uploading || removing}
          className="vs-press flex h-11 items-center justify-center gap-2 rounded-xl border-0 bg-[#2E8BFF] px-5 text-[14px] font-bold tracking-[0.03em] text-[#0B0D10] shadow-[0_8px_24px_rgba(46,139,255,0.28)] disabled:opacity-60"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{dirty ? "GUARDAR LOOKBOOK *" : "GUARDAR LOOKBOOK"}</span>
        </button>
      </div>

      {catalog.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3.5 text-[13.5px] text-amber-200">
          <span>Primero debes publicar al menos una prenda en el Catálogo para poder enlazarla a los puntos del outfit.</span>
          <button
            type="button"
            onClick={onGoCatalog}
            className="vs-press h-9 rounded-lg border-0 bg-amber-400 px-3.5 text-[12.5px] font-bold text-[#0B0D10]"
          >
            Ir al Catálogo
          </button>
        </div>
      )}

      {notice && (
        <div role="status" className="vs-item flex items-center gap-2 rounded-xl border border-[#2E8BFF]/40 bg-[#16243A] px-4 py-3 text-[14px] text-[#F2F4F7]">
          <Check className="h-4 w-4 shrink-0 text-[#2E8BFF]" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-xl border border-[#E5484D]/30 bg-[#2A1714] px-4 py-3 text-[13.5px] text-[#FFB4A8]">
          {error}
        </div>
      )}

      {/* Selector de Looks (Look 01, Look 02...) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {slides.map((s, idx) => {
            const active = idx === activeSlideIdx
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  setActiveSlideIdx(idx)
                  setSelectedSpotId(s.hotspots[0]?.id ?? null)
                  setClickMode("add")
                }}
                className="vs-press inline-flex h-9 items-center gap-2 rounded-xl border px-3.5 text-[13px] font-semibold"
                style={
                  active
                    ? { borderColor: "#2E8BFF", background: "rgba(46, 139, 255, 0.16)", color: "#F2F4F7" }
                    : { borderColor: "#2E3644", background: "#141922", color: "#9BA4B2" }
                }
              >
                <span>Look {String(idx + 1).padStart(2, "0")}</span>
                <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-[#C3CAD4]">
                  {s.hotspots.length} pts
                </span>
              </button>
            )
          })}
          <button
            type="button"
            onClick={handleAddSlide}
            className="vs-press inline-flex h-9 items-center gap-1.5 rounded-xl border border-dashed border-[#3A424E] bg-transparent px-3 text-[12.5px] font-semibold text-[#7FB5FF] hover:border-[#2E8BFF]"
          >
            <Plus className="h-3.5 w-3.5" />
            Agregar otro look
          </button>
        </div>

        {(slides.length > 1 || activeSlide.image || activeSlide.hotspots.length > 0) && (
          <button
            type="button"
            onClick={() => handleRemoveSlide(activeSlideIdx)}
            disabled={saving || removing || uploading}
            className="vs-press inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#E5484D]/30 bg-transparent px-3 text-[12.5px] font-semibold text-[#FFB4A8] hover:bg-[#E5484D]/10 disabled:opacity-60"
          >
            {removing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
            {removing ? "Eliminando…" : slides.length > 1 ? "Eliminar este look" : "Limpiar look"}
          </button>
        )}
      </div>

      {/* Editor 2 Columnas */}
      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-[460px_minmax(0,1fr)]">
        {/* Columna izquierda: Imagen interactiva donde se ponen y arrastran los puntos */}
        <div className="flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-[#141922] p-4 sm:p-5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="lb-badge" className="text-[12px] font-medium text-[#C3CAD4]">
              Etiqueta del look
            </label>
            <input
              id="lb-badge"
              type="text"
              maxLength={60}
              value={activeSlide.badge}
              onChange={(e) => updateSlide((s) => ({ ...s, badge: e.target.value }))}
              placeholder="LOOK 01 · COLECCIÓN"
              className="vp-in h-10 w-full rounded-xl border border-[#2E3644] bg-[#0B0D10] px-3.5 font-mono text-[12.5px] tracking-[0.12em] text-[#F2F4F7]"
            />
          </div>

          {/* Controles superiores sobre el lienzo */}
          {activeSlide.image && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setClickMode("add")}
                  className="vs-press inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-semibold"
                  style={
                    clickMode === "add"
                      ? { borderColor: "#2E8BFF", background: "rgba(46, 139, 255, 0.16)", color: "#F2F4F7" }
                      : { borderColor: "#2E3644", background: "#0B0D10", color: "#9BA4B2" }
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Clic agrega punto
                </button>
                {selectedSpot && (
                  <button
                    type="button"
                    onClick={() => setClickMode((m) => (m === "move" ? "add" : "move"))}
                    className="vs-press inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[11.5px] font-semibold"
                    style={
                      clickMode === "move"
                        ? { borderColor: "#25D366", background: "rgba(37, 211, 102, 0.16)", color: "#9FE6B8" }
                        : { borderColor: "#2E3644", background: "#0B0D10", color: "#9BA4B2" }
                    }
                  >
                    <Crosshair className="h-3.5 w-3.5" />
                    Mover punto #{activeSlide.hotspots.findIndex((h) => h.id === selectedSpot.id) + 1}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  title="Mostrar u ocultar vista previa de tarjeta inferior"
                  onClick={() => setShowPreviewCard((v) => !v)}
                  className="vs-press inline-flex h-8 items-center gap-1 rounded-lg border border-[#2E3644] bg-[#0B0D10] px-2.5 text-[11.5px] text-[#C3CAD4]"
                >
                  {showPreviewCard ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  Tarjeta
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="vs-press h-8 rounded-lg border border-[#2E3644] bg-[#0B0D10] px-2.5 text-[11.5px] font-semibold text-[#7FB5FF]"
                >
                  Cambiar foto
                </button>
              </div>
            </div>
          )}

          {/* Lienzo interactivo aspect-[4/5] (misma proporción exacta que la tienda) */}
          {activeSlide.image ? (
            <div
              ref={canvasRef}
              onClick={handleCanvasClick}
              className="relative aspect-[4/5] w-full cursor-crosshair overflow-hidden rounded-2xl border border-white/10 bg-[#1F2632] select-none"
            >
              <img
                src={activeSlide.image}
                alt={activeSlide.badge || "Lookbook"}
                draggable={false}
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0D10]/80 via-transparent to-[#0B0D10]/25" />

              <span className="pointer-events-none absolute top-3.5 left-3.5 rounded bg-[#0B0D10]/85 px-2.5 py-1 font-mono text-[10px] tracking-[0.14em] text-[#C3CAD4]">
                {activeSlide.badge || "LOOK 01 · COLECCIÓN"}
              </span>

              <span className="pointer-events-none absolute top-3.5 right-3.5 rounded bg-[#0B0D10]/85 px-2.5 py-1 font-mono text-[10px] text-[#9BA4B2]">
                {clickMode === "move" && selectedSpot
                  ? "Toca donde quieres mover el punto"
                  : "Toca la imagen para fijar punto · Arrastra para ajustar"}
              </span>

              {/* Puntos colocados */}
              {activeSlide.hotspots.map((spot, idx) => {
                const isSelected = spot.id === selectedSpot?.id
                return (
                  <button
                    key={spot.id}
                    type="button"
                    aria-label={`Punto ${idx + 1}: ${spot.label}`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setSelectedSpotId(spot.id)
                    }}
                    onPointerDown={(e) => handleSpotPointerDown(e, spot.id)}
                    onPointerMove={(e) => handleSpotPointerMove(e, spot.id)}
                    onPointerUp={(e) => handleSpotPointerUp(e, spot.id)}
                    className="touch-none absolute -mt-4 -ml-4 flex h-8 w-8 cursor-grab items-center justify-center rounded-full border-[3px] border-[#0B0D10] p-0 font-mono text-[11px] font-bold shadow-[0_6px_18px_rgba(0,0,0,0.55)] transition-transform active:cursor-grabbing"
                    style={{
                      left: `${spot.x}%`,
                      top: `${spot.y}%`,
                      background: isSelected ? "#F2F4F7" : "#2E8BFF",
                      color: "#0B0D10",
                      transform: isSelected ? "scale(1.2)" : "scale(1)",
                      zIndex: isSelected ? 20 : 10,
                    }}
                  >
                    {idx + 1}
                  </button>
                )
              })}

              {/* Tarjeta flotante de vista previa (pointer-events-none para no estorbar clics abajo) */}
              {showPreviewCard && previewSpot && (
                <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-10 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0D10]/90 p-3 backdrop-blur-sm">
                  <div className="min-w-0">
                    <div className="font-mono text-[10px] tracking-[0.16em] text-[#2E8BFF]">
                      {(previewSpot.label || "PRENDA").toUpperCase()}
                    </div>
                    <div className="mt-0.5 truncate text-[14px] font-semibold text-[#F2F4F7]">
                      {previewProduct ? previewProduct.name : "Sin producto asignado"}
                    </div>
                    <div className="mt-0.5 font-mono text-[12px] text-[#C3CAD4]">
                      {previewProduct ? formatCOP(previewProduct.price) : "Elige un producto →"}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg bg-[#2E8BFF] px-3 py-1.5 text-[11px] font-bold text-[#0B0D10]">
                    + Agregar
                  </span>
                </div>
              )}

              {uploading && (
                <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-2 bg-[#0B0D10]/80 backdrop-blur-sm">
                  <Loader2 className="h-7 w-7 animate-spin text-[#2E8BFF]" />
                  <span className="text-[13px] text-[#F2F4F7]">Subiendo foto del look…</span>
                </div>
              )}
            </div>
          ) : (
            <div
              onDragOver={(e) => {
                e.preventDefault()
                if (!draggingFile) setDraggingFile(true)
              }}
              onDragLeave={() => setDraggingFile(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDraggingFile(false)
                handleUploadFile(e.dataTransfer.files?.[0])
              }}
              onClick={() => fileInputRef.current?.click()}
              className="vp-drop flex aspect-[4/5] w-full cursor-pointer flex-col items-center justify-center gap-2.5 rounded-2xl px-6 text-center text-[#C3CAD4]"
              style={{
                border: `2px dashed ${draggingFile ? "#2E8BFF" : "#303846"}`,
                background: draggingFile ? "#16243A" : "#0B0D10",
              }}
            >
              {uploading ? (
                <>
                  <Loader2 className="h-8 w-8 animate-spin text-[#2E8BFF]" />
                  <span className="text-[14px]">Optimizando foto del outfit…</span>
                </>
              ) : (
                <>
                  <ImagePlus className="h-9 w-9 text-[#7FB5FF]" />
                  <span className="text-[15px] font-semibold text-[#F2F4F7]">Sube o arrastra la foto del outfit</span>
                  <span className="max-w-[280px] text-[12.5px] text-[#8A94A3]">
                    Foto vertical (4:5 recomendado) donde se vean las prendas para ubicar cada punto encima.
                  </span>
                </>
              )}
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              handleUploadFile(e.target.files?.[0])
              e.target.value = ""
            }}
            className="sr-only"
          />

          {/* Opción URL de imagen */}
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
                    handleApplyUrl()
                  }
                }}
                placeholder="O pega enlace de imagen https://..."
                className="vp-in h-9 w-full rounded-lg border border-[#2E3644] bg-[#0B0D10] pr-3 pl-8 text-[12.5px] text-[#F2F4F7]"
              />
            </div>
            <button
              type="button"
              onClick={handleApplyUrl}
              className="vs-press h-9 shrink-0 rounded-lg border border-[#2E3644] bg-[#0B0D10] px-3 text-[12px] font-semibold text-[#E8EAED]"
            >
              Usar URL
            </button>
          </div>
        </div>

        {/* Columna derecha: Lista punto por punto + selector de sección y producto */}
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/[0.08] bg-[#141922] p-4">
            <div>
              <div className="font-mono text-[12px] tracking-[0.16em] text-[#8A94A3]">
                PUNTOS EN ESTE LOOK ({activeSlide.hotspots.length}/20)
              </div>
              <div className="mt-0.5 text-[12.5px] text-[#9BA4B2]">
                Cada punto conecta un lugar de la foto con una prenda del catálogo.
              </div>
            </div>
            {activeSlide.image && (
              <button
                type="button"
                onClick={() => addSpotAt(50, Math.min(72, 25 + activeSlide.hotspots.length * 14))}
                className="vs-press inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#2E8BFF]/40 bg-[#2E8BFF]/15 px-3 text-[12.5px] font-semibold text-[#7FB5FF]"
              >
                <Plus className="h-3.5 w-3.5" />
                Agregar punto
              </button>
            )}
          </div>

          {activeSlide.hotspots.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#3A424E] bg-[#141922]/50 p-10 text-center">
              <div className="font-display text-[24px] text-[#F2F4F7]">SIN PUNTOS TODAVÍA</div>
              <p className="mx-auto mt-2 max-w-[360px] text-[13.5px] text-[#9BA4B2]">
                {activeSlide.image
                  ? "Haz clic directamente sobre cualquier prenda en la imagen de la izquierda para fijar el Punto 1."
                  : "Primero sube una foto del outfit a la izquierda y luego toca sobre cada prenda para colocar los puntos."}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {activeSlide.hotspots.map((spot, idx) => {
                const isSelected = spot.id === selectedSpot?.id
                const linkedProduct = catalog.find((p) => p.id === spot.productId)
                const thumb = linkedProduct?.colors[0]?.images[0] || ""

                return (
                  <div
                    key={spot.id}
                    onClick={() => setSelectedSpotId(spot.id)}
                    className="rounded-2xl border p-4 transition-colors"
                    style={
                      isSelected
                        ? { borderColor: "#2E8BFF", background: "#141D2B" }
                        : { borderColor: "rgba(255,255,255,0.08)", background: "#141922" }
                    }
                  >
                    {/* Encabezado del punto */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-mono text-[12px] font-bold"
                          style={
                            isSelected
                              ? { background: "#F2F4F7", color: "#0B0D10" }
                              : { background: "#2E8BFF", color: "#0B0D10" }
                          }
                        >
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-[14px] font-semibold text-[#F2F4F7]">
                            {spot.label || `Punto ${idx + 1}`}
                          </div>
                          <div className="font-mono text-[11px] text-[#8A94A3]">
                            Posición: X {spot.x}% · Y {spot.y}%
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Subir punto ${idx + 1}`}
                          disabled={idx === 0}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleMoveSpotOrder(idx, -1)
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2E3644] bg-[#0B0D10] text-[#E8EAED] disabled:opacity-30"
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Bajar punto ${idx + 1}`}
                          disabled={idx === activeSlide.hotspots.length - 1}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleMoveSpotOrder(idx, 1)
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#2E3644] bg-[#0B0D10] text-[#E8EAED] disabled:opacity-30"
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Eliminar punto ${idx + 1}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleRemoveSpot(spot.id)
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5484D]/30 bg-transparent text-[#FFB4A8] hover:bg-[#E5484D]/15"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Campos del punto */}
                    <div className="mt-3.5 grid grid-cols-1 gap-3 border-t border-white/[0.06] pt-3.5 sm:grid-cols-2">
                      {/* Nombre de sección */}
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor={`spot-label-${spot.id}`} className="text-[12px] font-medium text-[#C3CAD4]">
                          Sección en este punto
                        </label>
                        <input
                          id={`spot-label-${spot.id}`}
                          type="text"
                          maxLength={60}
                          value={spot.label}
                          onChange={(e) => updateSpot(spot.id, (h) => ({ ...h, label: e.target.value }))}
                          placeholder="Ej. Parte superior, Gorra, Pantalón"
                          className="vp-in h-10 w-full rounded-xl border border-[#2E3644] bg-[#0B0D10] px-3 text-[13.5px] text-[#F2F4F7]"
                        />
                        <div className="flex flex-wrap gap-1 pt-0.5">
                          {SECTION_SUGGESTIONS.map((sec) => (
                            <button
                              key={sec}
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                updateSpot(spot.id, (h) => ({ ...h, label: sec }))
                              }}
                              className="rounded-md border px-2 py-0.5 text-[10.5px] font-medium transition-colors"
                              style={
                                spot.label === sec
                                  ? { borderColor: "#2E8BFF", background: "rgba(46, 139, 255, 0.2)", color: "#F2F4F7" }
                                  : { borderColor: "#2E3644", background: "#0B0D10", color: "#9BA4B2" }
                              }
                            >
                              {sec}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Selector de producto */}
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor={`spot-prod-${spot.id}`} className="text-[12px] font-medium text-[#C3CAD4]">
                          Producto vinculado
                        </label>
                        <select
                          id={`spot-prod-${spot.id}`}
                          value={spot.productId}
                          onChange={(e) => handleProductChange(spot.id, e.target.value)}
                          className="vp-in h-10 w-full rounded-xl border border-[#2E3644] bg-[#0B0D10] px-3 text-[13.5px] text-[#F2F4F7]"
                        >
                          <option value="">Selecciona un producto…</option>
                          {catalog.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({inferCategory(p)}) — {formatCOP(p.price)}
                            </option>
                          ))}
                        </select>

                        {linkedProduct ? (
                          <div className="flex items-center gap-2.5 rounded-xl border border-white/[0.06] bg-[#0B0D10]/80 p-2">
                            <div className="h-9 w-8 shrink-0 overflow-hidden rounded bg-[#1F2632]">
                              {thumb ? (
                                <img src={thumb} alt={linkedProduct.name} className="h-full w-full object-cover" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center font-mono text-[8px] text-[#8A94A3]">VS</div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-[12.5px] font-semibold text-[#F2F4F7]">{linkedProduct.name}</div>
                              <div className="font-mono text-[11px] text-[#7FB5FF]">{formatCOP(linkedProduct.price)}</div>
                            </div>
                          </div>
                        ) : (
                          <div className="rounded-xl border border-[#E5484D]/35 bg-[#2A1714] px-3 py-2 text-[11.5px] text-[#FFB4A8]">
                            Elige un producto del catálogo para activar este punto.
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Ajuste fino de coordenadas X / Y */}
                    {isSelected && (
                      <div className="mt-3 grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-3">
                        <label className="flex flex-col gap-1 text-[11px] text-[#9BA4B2]">
                          <span>Posición horizontal (X: {spot.x}%)</span>
                          <input
                            type="range"
                            min={3}
                            max={97}
                            step={0.5}
                            value={spot.x}
                            onChange={(e) => updateSpot(spot.id, (h) => ({ ...h, x: Number(e.target.value) }))}
                            className="accent-[#2E8BFF]"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-[11px] text-[#9BA4B2]">
                          <span>Posición vertical (Y: {spot.y}%)</span>
                          <input
                            type="range"
                            min={3}
                            max={97}
                            step={0.5}
                            value={spot.y}
                            onChange={(e) => updateSpot(spot.id, (h) => ({ ...h, y: Number(e.target.value) }))}
                            className="accent-[#2E8BFF]"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving || uploading || removing}
              className="vs-press flex h-12 w-full items-center justify-center gap-2 rounded-xl border-0 bg-[#2E8BFF] px-6 text-[14.5px] font-bold tracking-[0.03em] text-[#0B0D10] shadow-[0_8px_24px_rgba(46,139,255,0.28)] disabled:opacity-60 sm:w-auto"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{dirty ? "GUARDAR LOOKBOOK EN LA TIENDA *" : "GUARDAR LOOKBOOK EN LA TIENDA"}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
