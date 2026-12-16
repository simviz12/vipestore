import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { ChevronDown, ChevronLeft, ChevronRight, MapPin, RefreshCw, Ruler, Truck } from "lucide-react"
import {
  FREE_SHIPPING_FROM,
  INSTAGRAM_URL,
  STORE_CITY,
  STORE_NEIGHBORHOOD,
  TIKTOK_URL,
  WHATSAPP_DISPLAY,
  WHATSAPP_NUMBER,
} from "@/config"
import { BRAND_FACHADA_IMG, BRAND_LOGO_IMG, CATEGORY_IMAGES } from "@/lib/assets"
import { syncCatalog } from "@/lib/api"
import {
  addToCart,
  cartCount,
  CATEGORIES,
  formatCOP,
  inferCategory,
  isSoldOut,
  useCart,
  useCatalog,
  useLookbook,
  type Category,
  type ColorVariant,
  type Product,
} from "@/lib/store"
import { Logo } from "@/components/site/logo"
import { ProductSheet } from "@/components/shop/product-sheet"
import { CheckoutFlow, type CheckoutStage } from "@/components/shop/checkout-flow"
import { InfoModal, type InfoModalType } from "@/components/shop/info-modals"

type FilterOption = "Todo" | Category
type Flyer = { id: number; x: number; y: number; tx: number; ty: number; go: boolean }
type ToastState = { id: number; text: string } | null

const FILTER_LABELS: FilterOption[] = ["Todo", ...CATEGORIES]
const PRIMARY_NAV_CATEGORIES: Category[] = ["Hoodies", "Pantalones", "Camisetas", "Chaquetas", "Conjuntos"]
const MORE_NAV_CATEGORIES: Category[] = ["Gorras", "Relojes", "Carrieles", "Accesorios"]

const CATEGORY_TILES: { num: string; label: string; cat: Category; img: string; accent: string }[] = [
  { num: "01", label: "HOODIES", cat: "Hoodies", img: CATEGORY_IMAGES.Hoodies, accent: "#1A1E24" },
  { num: "02", label: "PANTALONES", cat: "Pantalones", img: CATEGORY_IMAGES.Pantalones, accent: "#1E3A5F" },
  { num: "03", label: "CAMISETAS", cat: "Camisetas", img: CATEGORY_IMAGES.Camisetas, accent: "#1A1E24" },
  { num: "04", label: "CHAQUETAS", cat: "Chaquetas", img: CATEGORY_IMAGES.Chaquetas, accent: "#16202C" },
  { num: "05", label: "CONJUNTOS", cat: "Conjuntos", img: CATEGORY_IMAGES.Conjuntos, accent: "#1D2430" },
  { num: "06", label: "GORRAS", cat: "Gorras", img: CATEGORY_IMAGES.Gorras, accent: "#1A1E24" },
  { num: "07", label: "RELOJES", cat: "Relojes", img: CATEGORY_IMAGES.Relojes, accent: "#1A222D" },
  { num: "08", label: "CARRIELES", cat: "Carrieles", img: CATEGORY_IMAGES.Carrieles, accent: "#1E2A3A" },
  { num: "09", label: "ACCESORIOS", cat: "Accesorios", img: CATEGORY_IMAGES.Accesorios, accent: "#2A313B" },
]

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")

function WhatsAppIcon({ size = 18 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M4 20l1.3-4A8 8 0 1 1 8.4 19z" />
      <path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-1.8-1-1 .9a4 4 0 0 1-2.4-2.4l.9-1-1-1.8z" />
    </svg>
  )
}

function InstagramIcon({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  )
}

function TikTokIcon({ size = 16 }: { size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.2a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.73a8.19 8.19 0 0 0 4.76 1.52V6.8a4.84 4.84 0 0 1-1-.11z" />
    </svg>
  )
}

export default function App() {
  const catalog = useCatalog()
  const lookbook = useLookbook()
  const cart = useCart()
  const count = cartCount(cart)

  const [filter, setFilter] = useState<FilterOption>("Todo")
  const [moreOpen, setMoreOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [stage, setStage] = useState<CheckoutStage>("off")
  const [infoModal, setInfoModal] = useState<InfoModalType>(null)
  const [activeLookIdx, setActiveLookIdx] = useState(0)
  const [activeHotspot, setActiveHotspot] = useState<number>(0)
  const moreMenuRef = useRef<HTMLDivElement | null>(null)

  // Animación carrito volador, rebote y toast
  const [flyers, setFlyers] = useState<Flyer[]>([])
  const [justAdded, setJustAdded] = useState<Record<string, number>>({})
  const [bump, setBump] = useState(0)
  const [toast, setToast] = useState<ToastState>(null)
  const seqRef = useRef(0)
  const timersRef = useRef<number[]>([])
  const cartBtnRef = useRef<HTMLButtonElement | null>(null)
  const searchInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    syncCatalog()
  }, [])

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus()
  }, [searchOpen])

  useEffect(() => {
    if (!moreOpen) return
    const onPointer = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) setMoreOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMoreOpen(false)
    }
    window.addEventListener("mousedown", onPointer)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("mousedown", onPointer)
      window.removeEventListener("keydown", onKey)
    }
  }, [moreOpen])

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t))
    }
  }, [])

  const schedule = useCallback((fn: () => void, ms: number) => {
    const t = window.setTimeout(fn, ms)
    timersRef.current.push(t)
  }, [])

  const triggerFlyAndAdd = useCallback(
    (p: Product, color: ColorVariant, size: string, e?: React.MouseEvent<HTMLButtonElement>) => {
      const btn = e?.currentTarget
      const cartEl = cartBtnRef.current
      let x = window.innerWidth / 2
      let y = window.innerHeight / 2
      let tx = window.innerWidth - 60
      let ty = 48
      if (btn) {
        const r = btn.getBoundingClientRect()
        x = r.left + r.width / 2
        y = r.top + r.height / 2
      }
      if (cartEl) {
        const c = cartEl.getBoundingClientRect()
        tx = c.left + c.width / 2
        ty = c.top + c.height / 2
      }

      const id = ++seqRef.current
      setFlyers((prev) => [...prev, { id, x, y, tx, ty, go: false }])
      setJustAdded((prev) => ({ ...prev, [p.id]: id }))

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setFlyers((prev) => prev.map((f) => (f.id === id ? { ...f, go: true } : f)))
        })
      })

      schedule(() => {
        addToCart(p, color, size, 1)
        setFlyers((prev) => prev.filter((f) => f.id !== id))
        setBump((b) => b + 1)
        setToast({ id, text: `${p.name} agregado` })
      }, 680)

      schedule(() => {
        setJustAdded((prev) => {
          if (prev[p.id] !== id) return prev
          const copy = { ...prev }
          delete copy[p.id]
          return copy
        })
        setToast((prev) => (prev && prev.id === id ? null : prev))
      }, 3200)
    },
    [schedule],
  )

  const handleQuickAdd = useCallback(
    (p: Product, e: React.MouseEvent<HTMLButtonElement>) => {
      if (isSoldOut(p)) {
        setSelectedProduct(p)
        return
      }
      const color = p.colors.find((c) => !c.soldOut) ?? p.colors[0]
      const size =
        p.sizes.find((s) => !s.soldOut && s.label === "M")?.label ??
        p.sizes.find((s) => !s.soldOut)?.label ??
        p.sizes[0]?.label ??
        "M"
      triggerFlyAndAdd(p, color, size, e)
    },
    [triggerFlyAndAdd],
  )

  const filteredProducts = useMemo(() => {
    const q = norm(query.trim())
    return catalog.filter((p) => {
      const cat = inferCategory(p)
      if (filter !== "Todo" && cat !== filter) return false
      if (!q) return true
      const haystack = norm(
        [p.name, p.description, p.tag ?? "", cat, ...p.colors.map((c) => c.name)].join(" "),
      )
      return haystack.includes(q)
    })
  }, [catalog, filter, query])

  const jumpToCategory = (cat: FilterOption) => {
    setFilter(cat)
    setMoreOpen(false)
    document.getElementById("tienda")?.scrollIntoView({ behavior: "smooth" })
  }

  // Looks configurados desde el panel privado ("Arma tu outfit")
  const resolvedLooks = useMemo(() => {
    const productById = new Map(catalog.map((p) => [p.id, p]))
    return lookbook
      .map((slide) => {
        const spots = slide.hotspots
          .map((h) => {
            const product = productById.get(h.productId)
            return product ? { ...h, product } : null
          })
          .filter((s): s is NonNullable<typeof s> => Boolean(s))
        return { ...slide, spots }
      })
      .filter((slide) => Boolean(slide.image) && slide.spots.length > 0)
  }, [lookbook, catalog])

  const currentLook = resolvedLooks[activeLookIdx] ?? resolvedLooks[0]
  const outfitPieces = currentLook?.spots ?? []

  const handleExploreLooks = () => {
    const activePiece = outfitPieces[activeHotspot]?.product ?? outfitPieces[0]?.product
    if (activePiece) {
      setSelectedProduct(activePiece)
    } else {
      document.getElementById("tienda")?.scrollIntoView({ behavior: "smooth" })
    }
  }

  const handleAddFullOutfit = () => {
    let addedCount = 0
    const seen = new Set<string>()
    outfitPieces.forEach(({ product }) => {
      if (!product || isSoldOut(product) || seen.has(product.id)) return
      seen.add(product.id)
      const c = product.colors.find((x) => !x.soldOut) ?? product.colors[0]
      const s =
        product.sizes.find((x) => !x.soldOut && x.label === "M")?.label ??
        product.sizes.find((x) => !x.soldOut)?.label ??
        "M"
      addToCart(product, c, s, 1)
      addedCount += 1
    })
    if (addedCount === 0) return
    setBump((b) => b + 1)
    const id = ++seqRef.current
    setToast({
      id,
      text: addedCount === 1 ? `${outfitPieces[0].product.name} agregado` : `Look completo (${addedCount} prendas) agregado`,
    })
    schedule(() => {
      setToast((prev) => (prev && prev.id === id ? null : prev))
    }, 3400)
  }

  const bumpClass = bump === 0 ? "" : bump % 2 ? "vs-bump-a" : "vs-bump-b"
  const showMobileBar = count > 0 && stage === "off" && !selectedProduct && !infoModal
  const waDirect = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent("Hola Viper Store, quiero más información sobre las prendas disponibles.")}`

  return (
    <div className="min-h-[100dvh] w-full bg-[#0B0D10] font-sans text-[#E8EAED]">
      {/* ───────── Top Marquee Eléctrico ───────── */}
      <div className="overflow-hidden whitespace-nowrap bg-[#2E8BFF] py-2 font-mono text-[11px] font-medium tracking-[0.14em] text-[#0B0D10] sm:py-2.5 sm:text-[12px] sm:tracking-[0.16em]">
        <div className="vs-marquee">
          {[0, 1, 2, 3].map((k) => (
            <span key={k} className="pr-10 sm:pr-12">
              ROPA TAN CHIMBA QUE NO SE REPITE ✦ ENVÍO GRATIS DESDE {formatCOP(FREE_SHIPPING_FROM)} ✦ PEDIDOS POR WHATSAPP {WHATSAPP_DISPLAY} ✦ LOCAL SUPPORT LOCAL ✦ PASTO, NARIÑO · ENVÍOS A TODA COLOMBIA ✦
            </span>
          ))}
        </div>
      </div>

      {/* ───────── Header Sticky ───────── */}
      <header className="sticky top-0 z-40 border-b border-[#2A313B] bg-[#0B0D10]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-3.5">
          <a href="#inicio" aria-label="Viper Store, inicio" className="shrink-0 no-underline">
            <Logo />
          </a>

          <nav className="hidden items-center gap-5 text-[14px] font-medium xl:gap-6 xl:text-[15px] lg:flex">
            <a href="#tienda" className="whitespace-nowrap text-[#E8EAED] transition-colors hover:text-[#2E8BFF]">
              Catálogo
            </a>
            {PRIMARY_NAV_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => jumpToCategory(cat)}
                className="whitespace-nowrap border-0 bg-transparent p-0 text-[14px] font-medium text-[#E8EAED] transition-colors hover:text-[#2E8BFF] xl:text-[15px]"
              >
                {cat}
              </button>
            ))}
            <div ref={moreMenuRef} className="relative">
              <button
                type="button"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen((v) => !v)}
                className="inline-flex items-center gap-1 whitespace-nowrap border-0 bg-transparent p-0 text-[14px] font-medium text-[#E8EAED] transition-colors hover:text-[#2E8BFF] xl:text-[15px]"
              >
                <span>Más</span>
                <ChevronDown className={`h-3.5 w-3.5 transition-transform ${moreOpen ? "rotate-180 text-[#2E8BFF]" : ""}`} />
              </button>
              {moreOpen && (
                <div className="vs-pop absolute top-full left-0 z-50 mt-3 min-w-[180px] rounded-xl border border-white/10 bg-[#0D1016] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.7)]">
                  {MORE_NAV_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => jumpToCategory(cat)}
                      className="flex w-full items-center justify-between rounded-lg border-0 bg-transparent px-3 py-2 text-left text-[13.5px] font-medium text-[#E8EAED] transition-colors hover:bg-white/[0.06] hover:text-[#2E8BFF]"
                    >
                      <span>{cat}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            {resolvedLooks.length > 0 && (
              <a href="#outfit" className="whitespace-nowrap text-[#E8EAED] transition-colors hover:text-[#2E8BFF]">
                Arma tu outfit
              </a>
            )}
          </nav>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              aria-label="Buscar prendas"
              aria-expanded={searchOpen}
              onClick={() => {
                setSearchOpen((v) => !v)
                if (!searchOpen) {
                  setTimeout(() => document.getElementById("tienda")?.scrollIntoView({ behavior: "smooth" }), 80)
                }
              }}
              className="vs-press flex h-11 w-11 items-center justify-center rounded-full border bg-transparent text-[#E8EAED]"
              style={{ borderColor: searchOpen || query ? "#2E8BFF" : "#2A313B" }}
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.5-3.5" />
              </svg>
            </button>

            <button
              ref={cartBtnRef}
              type="button"
              data-cart="1"
              onClick={() => {
                setToast(null)
                setStage("cart")
              }}
              aria-label={`Abrir carrito (${count})`}
              className={`vs-press ${bumpClass} flex h-11 items-center gap-2 rounded-full border border-[#2A313B] bg-[#1A1E24] pr-1.5 pl-3 text-[14px] font-semibold text-[#E8EAED] sm:gap-2.5 sm:pr-2 sm:pl-4`}
            >
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                <path d="M5 8h14l-1 12H6L5 8z" />
                <path d="M9 8V6a3 3 0 016 0v2" />
              </svg>
              <span className="hidden sm:inline">Carrito</span>
              <span
                className="flex h-[26px] min-w-[26px] items-center justify-center rounded-full px-1.5 font-mono text-[12px] transition-colors sm:text-[13px]"
                style={
                  count > 0
                    ? { background: "#2E8BFF", color: "#0B0D10" }
                    : { background: "#2A313B", color: "#B8BFCA" }
                }
              >
                {count}
              </span>
            </button>
          </div>
        </div>

        {/* Barra de búsqueda desplegable */}
        {searchOpen && (
          <div className="border-t border-[#2A313B] bg-[#0B0D10]">
            <div className="mx-auto flex max-w-[1280px] items-center gap-2.5 px-4 py-3 sm:px-6">
              <input
                ref={searchInputRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar hoodie, pantalón, chaqueta, conjunto, gorra, reloj, carriel..."
                className="vp-in h-11 flex-1 border border-[#3A424E] bg-[#1A1E24] px-4 text-[16px] text-[#F2F4F7] placeholder:text-[#8A94A3] sm:text-[15px]"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  className="vs-press h-11 border border-[#2A313B] bg-transparent px-4 text-[13px] font-semibold text-[#C3CAD4]"
                >
                  Limpiar
                </button>
              )}
              <button
                type="button"
                aria-label="Cerrar búsqueda"
                onClick={() => setSearchOpen(false)}
                className="vs-press flex h-11 w-11 items-center justify-center border border-[#2A313B] bg-transparent text-[#E8EAED]"
              >
                <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* ───────── Hero Principal (Vitrina limpia sin ícono VIPER TV) ───────── */}
      <section
        id="inicio"
        className="relative flex min-h-[520px] items-end overflow-hidden border-b border-[#2A313B] md:min-h-[580px] lg:min-h-[620px]"
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <img
            className="vs-kb absolute inset-0 h-full w-full object-cover"
            src={BRAND_FACHADA_IMG}
            alt="Fachada Viper Store"
            style={{ objectPosition: "center 42%" }}
          />
          <div className="vs-sweep" />
        </div>

        {/* Gradientes limpios para contraste */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 md:hidden"
          style={{
            background:
              "linear-gradient(0deg, rgba(11,13,16,1) 0%, rgba(11,13,16,.84) 40%, rgba(11,13,16,.28) 76%, rgba(11,13,16,.45) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden md:block"
          style={{
            background:
              "linear-gradient(90deg, rgba(11,13,16,.95) 0%, rgba(11,13,16,.80) 44%, rgba(11,13,16,.30) 100%)",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-0 bottom-0 left-0 h-[140px]"
          style={{ background: "linear-gradient(0deg, #0B0D10, rgba(11,13,16,0))" }}
        />

        {/* Contenido Hero con espaciado respirable */}
        <div className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-wrap items-end justify-between gap-8 px-4 pt-16 pb-8 sm:px-6 md:py-16 lg:py-20">
          <div className="flex min-w-0 max-w-[720px] flex-col gap-5 md:gap-6">
            <div className="inline-flex w-fit items-center gap-2 border border-[#2E8BFF]/40 bg-[#0B0D10]/80 px-3 py-1.5 font-mono text-[11px] font-medium tracking-[0.16em] text-[#F2F4F7] backdrop-blur-sm">
              <span className="h-2 w-2 rounded-full bg-[#2E8BFF] animate-pulse" />
              VIPER STORE · {STORE_CITY.toUpperCase()}
            </div>

            <h1 className="m-0 font-display text-[54px] font-normal leading-[0.98] tracking-[0.01em] text-[#F2F4F7] sm:text-[78px] lg:text-[106px]">
              <span className="block">ROPA TAN</span>
              <span className="font-marker my-1 inline-block -rotate-[2.5deg] text-[62px] leading-[1.08] text-[#2E8BFF] sm:my-1.5 sm:text-[88px] lg:text-[118px]">
                chimba
              </span>
              <span className="block">QUE NO SE REPITE.</span>
            </h1>

            <p className="m-0 max-w-[520px] text-[15px] leading-[1.6] text-[#D5DAE1] sm:text-[17px]">
              Hoodies pesados, pantalones, chaquetas, conjuntos, gorras, relojes y carrieles. Piezas limitadas, hechas pa&apos; la calle.
            </p>

            {/* CTAs */}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <a
                href="#tienda"
                className="vs-press inline-flex h-[52px] items-center justify-center bg-[#2E8BFF] px-8 text-[15px] font-bold tracking-[0.04em] text-[#0B0D10] no-underline shadow-[0_4px_24px_rgba(46,139,255,0.35)]"
              >
                VER CATÁLOGO
              </a>
              <a
                href={waDirect}
                target="_blank"
                rel="noopener noreferrer"
                className="vs-press inline-flex h-[52px] items-center justify-center gap-2 border border-[#3A424E] bg-[#1A1E24]/90 px-6 text-[14px] font-semibold text-[#F2F4F7] no-underline backdrop-blur-sm hover:border-[#25D366] hover:text-[#25D366]"
              >
                <WhatsAppIcon size={18} />
                <span>WhatsApp ({WHATSAPP_DISPLAY})</span>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ───────── Categorías con imágenes editoriales ───────── */}
      <section className="mx-auto max-w-[1280px] px-4 pt-12 sm:px-6 sm:pt-16">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {CATEGORY_TILES.map((tile, idx) => (
            <button
              key={tile.num}
              type="button"
              onClick={() => jumpToCategory(tile.cat)}
              className={`vs-tile group relative flex h-[116px] flex-col justify-between overflow-hidden rounded-xl border border-[#2A313B] p-3.5 text-left sm:h-[146px] sm:p-5 ${
                idx === CATEGORY_TILES.length - 1 ? "col-span-2 sm:col-span-1" : ""
              }`}
              style={{ backgroundColor: tile.accent }}
            >
              <img
                src={tile.img}
                alt={tile.label}
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover opacity-55 transition-transform duration-500 group-hover:scale-105"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{ background: "linear-gradient(180deg, rgba(11,13,16,0.3) 0%, rgba(11,13,16,0.9) 100%)" }}
              />
              <span className="relative z-10 font-mono text-[10px] tracking-[0.16em] text-[#C3CAD4] sm:text-[11px]">
                {tile.num}
              </span>
              <span className="relative z-10 font-display text-[22px] leading-none text-[#F2F4F7] sm:text-[30px]">
                {tile.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* ───────── Catálogo: LO MÁS MOVIDO ───────── */}
      <section id="tienda" className="mx-auto max-w-[1280px] pt-14 sm:px-6 sm:pt-20">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4 px-4 sm:mb-8 sm:px-0">
          <div>
            <h2 className="m-0 font-display text-[36px] font-normal leading-none text-[#F2F4F7] sm:text-[52px]">
              LO MÁS MOVIDO
            </h2>
            {query.trim() && (
              <p className="mt-2 font-mono text-[12px] text-[#8A94A3]">
                Mostrando {filteredProducts.length} resultados para &ldquo;{query.trim()}&rdquo;
              </p>
            )}
          </div>

          {/* Filtros Desktop */}
          <div className="hidden flex-wrap gap-2 sm:flex">
            {FILTER_LABELS.map((l) => {
              const on = filter === l
              return (
                <button
                  key={l}
                  type="button"
                  onClick={() => setFilter(l)}
                  className="vs-press h-11 rounded-full px-5 text-[14px] font-semibold"
                  style={
                    on
                      ? { background: "#E8EAED", color: "#0B0D10", border: "1px solid #E8EAED" }
                      : { background: "transparent", color: "#E8EAED", border: "1px solid #2A313B" }
                  }
                >
                  {l}
                </button>
              )
            })}
          </div>
        </div>

        {/* Filtros scroll horizontal en móvil */}
        <div className="vs-scroll flex gap-2 overflow-x-auto px-4 pb-5 sm:hidden">
          {FILTER_LABELS.map((l) => {
            const on = filter === l
            return (
              <button
                key={l}
                type="button"
                onClick={() => setFilter(l)}
                className="vs-press h-10 shrink-0 rounded-full px-4 text-[13px] font-semibold"
                style={
                  on
                    ? { background: "#F2F4F7", color: "#0B0D10", border: "1px solid #F2F4F7" }
                    : { background: "transparent", color: "#F2F4F7", border: "1px solid #2A313B" }
                }
              >
                {l}
              </button>
            )
          })}
        </div>

        {/* Grid de Productos */}
        {catalog.length === 0 ? (
          <div className="mx-4 rounded-2xl border border-dashed border-[#3A424E] bg-[#11151C]/70 px-6 py-16 text-center sm:mx-0">
            <div className="font-mono text-[11px] tracking-[0.18em] text-[#2E8BFF]">PRÓXIMAMENTE</div>
            <div className="mt-2 font-display text-[32px] leading-none text-[#F2F4F7] sm:text-[38px]">
              NUEVA COLECCIÓN EN CAMINO
            </div>
            <p className="mx-auto mt-3 max-w-[440px] text-[14px] leading-relaxed text-[#9BA4B2]">
              Estamos subiendo las prendas reales de este drop. Escríbenos directo por WhatsApp si quieres adelantos o atención personalizada.
            </p>
            <a
              href={waDirect}
              target="_blank"
              rel="noopener noreferrer"
              className="vs-press mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-6 text-[14px] font-bold text-[#07130B] no-underline"
            >
              <WhatsAppIcon size={18} />
              <span>Hablar por WhatsApp</span>
            </a>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mx-4 rounded-2xl border border-dashed border-[#3A424E] px-6 py-14 text-center sm:mx-0">
            <div className="font-display text-[28px] text-[#F2F4F7]">NO ENCONTRAMOS PRENDAS</div>
            <p className="mt-2 text-[14px] text-[#8A94A3]">Prueba otra categoría o limpia el buscador.</p>
            <button
              type="button"
              onClick={() => {
                setFilter("Todo")
                setQuery("")
              }}
              className="vs-press mt-5 h-11 rounded-xl bg-[#2E8BFF] px-6 text-[14px] font-bold text-[#0B0D10]"
            >
              Ver todo el catálogo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-x-3 gap-y-6 px-4 sm:grid-cols-2 sm:gap-6 sm:px-0 md:grid-cols-3 lg:grid-cols-4">
            {filteredProducts.map((p) => {
              const soldOut = isSoldOut(p)
              const primaryColor = p.colors.find((c) => !c.soldOut) ?? p.colors[0]
              const img = primaryColor?.images[0] ?? ""
              const added = Boolean(justAdded[p.id])

              return (
                <article key={p.id} className="vs-card flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(p)}
                    aria-label={`Ver ${p.name}, ${formatCOP(p.price)}`}
                    className="vs-photo relative flex aspect-[4/5] w-full flex-col justify-between overflow-hidden border-0 bg-[#1A1E24] p-2.5 text-left sm:p-3.5"
                  >
                    {img ? (
                      <img
                        src={img}
                        alt={p.name}
                        loading="lazy"
                        className={`absolute inset-0 h-full w-full object-cover transition-transform duration-500 ${soldOut ? "opacity-40 grayscale" : ""}`}
                      />
                    ) : (
                      <span className="mt-auto font-mono text-[10px] text-[#8A94A3] sm:text-[12px]">[FOTO PRODUCTO]</span>
                    )}
                    {(soldOut || p.tag !== "") && (
                      <span
                        className="relative z-10 self-start bg-[#0B0D10]/90 px-2 py-1 font-mono text-[9px] tracking-[0.14em] text-[#F2F4F7] sm:px-2.5 sm:py-1 sm:text-[11px]"
                        style={{ border: `1px solid ${soldOut ? "#E5484D" : "#2E8BFF"}` }}
                      >
                        {soldOut ? "AGOTADO" : p.tag || "NUEVO"}
                      </span>
                    )}
                  </button>

                  {/* Info producto */}
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(p)}
                    className="flex flex-1 flex-col gap-1 border-0 bg-transparent p-0 text-left sm:flex-row sm:items-start sm:justify-between sm:gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="line-clamp-1 text-[14px] font-semibold leading-snug text-[#F2F4F7] sm:text-[16px]">
                        {p.name}
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-1.5 text-[12px] text-[#8A94A3] sm:text-[13px]">
                        <span className="flex min-w-0 items-center gap-1.5 truncate">
                          <span className="truncate">{primaryColor?.name ?? "Negro"}</span>
                          {p.colors.length > 1 && (
                            <span className="shrink-0 font-mono text-[10px] text-[#7FB5FF]">+{p.colors.length - 1}</span>
                          )}
                        </span>
                        <span className="shrink-0 font-mono text-[#F2F4F7] sm:hidden">{formatCOP(p.price)}</span>
                      </div>
                    </div>
                    <div className="hidden shrink-0 font-mono text-[14px] text-[#E8EAED] sm:block">
                      {formatCOP(p.price)}
                    </div>
                  </button>

                  {/* Botón Agregar rápido */}
                  <button
                    type="button"
                    onClick={(e) => handleQuickAdd(p, e)}
                    className="vs-press mt-auto h-11 w-full text-[13px] font-bold sm:text-[14px] sm:font-semibold"
                    style={
                      soldOut
                        ? { background: "transparent", color: "#8A94A3", border: "1px solid #2A313B" }
                        : added
                          ? { background: "#2E8BFF", color: "#0B0D10", border: "1px solid #2E8BFF" }
                          : { background: "transparent", color: "#F2F4F7", border: "1px solid #3A424E" }
                    }
                  >
                    <span className="sm:hidden">{soldOut ? "Ver detalles" : added ? "✓ Agregado" : "Agregar +"}</span>
                    <span className="hidden sm:inline">
                      {soldOut ? "Agotado · Ver detalles" : added ? "✓ Agregado al carrito" : "Agregar rápido +"}
                    </span>
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* ───────── ARMA TU OUTFIT (EL LOOK COMPLETO, EN UN CLIC) ───────── */}
      {currentLook && outfitPieces.length > 0 && (() => {
        const currentSpot = outfitPieces[activeHotspot] ?? outfitPieces[0]
        const spotSoldOut = isSoldOut(currentSpot.product)
        return (
          <section id="outfit" className="mx-auto max-w-[1280px] px-4 pt-16 sm:px-6 sm:pt-24">
            <div className="grid grid-cols-1 overflow-hidden rounded-2xl border border-[#2A313B] bg-[#141922] lg:grid-cols-[1fr_480px]">
              <div className="flex flex-col justify-center gap-5 p-7 sm:p-12 lg:p-14">
                <div className="font-mono text-[13px] tracking-[0.2em] text-[#8A94A3]">
                  ARMA TU OUTFIT
                </div>

                <h2 className="m-0 font-display text-[44px] font-normal uppercase leading-[1.0] text-[#F2F4F7] sm:text-[56px]">
                  EL LOOK COMPLETO,
                  <br />
                  EN UN CLIC.
                </h2>

                <p className="m-0 max-w-[440px] text-[15px] leading-[1.55] text-[#B8BFCA] sm:text-[17px]">
                  Cada foto del lookbook tiene puntos sobre las prendas. Toca, elige talla y agrega todo el outfit junto.
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleExploreLooks}
                    className="vs-press inline-flex h-[52px] items-center justify-center rounded-xl border-0 bg-[#E8EAED] px-7 text-[15px] font-bold text-[#0B0D10] transition-colors hover:bg-white"
                  >
                    Explorar looks
                  </button>
                  <button
                    type="button"
                    onClick={handleAddFullOutfit}
                    className="vs-press inline-flex h-[52px] items-center justify-center rounded-xl border border-[#3A424E] bg-transparent px-6 text-[14px] font-semibold text-[#F2F4F7] transition-colors hover:border-[#2E8BFF] hover:text-[#2E8BFF]"
                  >
                    + Agregar todo el outfit
                  </button>
                </div>
              </div>

              <div className="relative aspect-[4/5] w-full overflow-hidden bg-[#1F2632]">
                <img
                  src={currentLook.image}
                  alt={currentLook.badge || "Lookbook Viper Store"}
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover object-center"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B0D10]/85 via-transparent to-[#0B0D10]/25" />

                <div className="absolute top-4 right-4 left-4 flex items-center justify-between gap-2">
                  <span className="rounded bg-[#0B0D10]/85 px-3 py-1.5 font-mono text-[11px] tracking-[0.15em] text-[#C3CAD4] backdrop-blur-sm">
                    {currentLook.badge || "LOOK 01 · COLECCIÓN"}
                  </span>

                  {resolvedLooks.length > 1 && (
                    <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0B0D10]/85 p-1 backdrop-blur-sm">
                      <button
                        type="button"
                        aria-label="Look anterior"
                        onClick={() => {
                          setActiveLookIdx((i) => (i - 1 + resolvedLooks.length) % resolvedLooks.length)
                          setActiveHotspot(0)
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded border-0 bg-transparent text-[#E8EAED] hover:bg-white/10"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <span className="px-1.5 font-mono text-[11px] text-[#C3CAD4]">
                        {activeLookIdx + 1}/{resolvedLooks.length}
                      </span>
                      <button
                        type="button"
                        aria-label="Siguiente look"
                        onClick={() => {
                          setActiveLookIdx((i) => (i + 1) % resolvedLooks.length)
                          setActiveHotspot(0)
                        }}
                        className="flex h-7 w-7 items-center justify-center rounded border-0 bg-transparent text-[#E8EAED] hover:bg-white/10"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Hotspots interactivos colocados por el dueño */}
                {outfitPieces.map((spot, idx) => {
                  const active = (outfitPieces[activeHotspot] ? activeHotspot : 0) === idx
                  return (
                    <button
                      key={spot.id}
                      type="button"
                      aria-label={`Ver ${spot.product.name} (${spot.label})`}
                      onClick={() => setActiveHotspot(idx)}
                      className="vs-hotspot absolute -mt-4 -ml-4 flex h-8 w-8 items-center justify-center rounded-full border-[3px] border-[#0B0D10] p-0 transition-transform"
                      style={{
                        left: `${spot.x}%`,
                        top: `${spot.y}%`,
                        background: active ? "#F2F4F7" : "#2E8BFF",
                        transform: active ? "scale(1.22)" : "scale(1)",
                      }}
                    >
                      <span className="h-2 w-2 rounded-full bg-[#0B0D10]" />
                    </button>
                  )
                })}

                {/* Tarjeta flotante de la prenda activa */}
                {currentSpot?.product && (
                  <div className="absolute right-4 bottom-4 left-4 flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0B0D10]/95 p-3.5 backdrop-blur-sm sm:p-4">
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] tracking-[0.16em] text-[#2E8BFF]">
                        {currentSpot.label.toUpperCase()}
                      </div>
                      <div className="mt-0.5 truncate text-[15px] font-semibold text-[#F2F4F7]">
                        {currentSpot.product.name}
                      </div>
                      <div className="mt-0.5 font-mono text-[13px] text-[#C3CAD4]">
                        {formatCOP(currentSpot.product.price)}
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(currentSpot.product)}
                        className="vs-press h-10 rounded-lg border border-[#3A424E] bg-transparent px-3.5 text-[12px] font-semibold text-[#F2F4F7]"
                      >
                        Ver detalles
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleQuickAdd(currentSpot.product, e)}
                        className="vs-press h-10 rounded-lg border-0 px-4 text-[12px] font-bold"
                        style={
                          spotSoldOut
                            ? { background: "#2A313B", color: "#9BA4B2" }
                            : { background: "#2E8BFF", color: "#0B0D10" }
                        }
                      >
                        {spotSoldOut ? "Agotado" : "+ Agregar"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        )
      })()}

      {/* ───────── Footer con marca de agua gigante ───────── */}
      <footer className={`mx-auto max-w-[1280px] px-4 pt-16 sm:px-6 sm:pt-24 ${showMobileBar ? "pb-28 sm:pb-12" : "pb-12"}`}>
        <div className="flex flex-wrap items-end gap-x-5 gap-y-2 sm:gap-x-7">
          <div className="font-display text-[72px] leading-[0.86] tracking-[0.02em] text-[#1A1E24] sm:text-[116px] lg:text-[152px]">
            VIPER
          </div>
          <div className="font-marker -rotate-[4deg] pb-1 text-[34px] leading-none text-[#1A4FA0] sm:pb-2 sm:text-[52px] lg:text-[68px]">
            Store
          </div>
        </div>

        <div className="mt-7 flex flex-col justify-between gap-6 border-t border-[#2A313B] pt-6 text-[13px] text-[#8A94A3] sm:text-[14px] lg:flex-row lg:items-center">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
            <button
              type="button"
              onClick={() => setInfoModal("shipping")}
              className="inline-flex items-center gap-2 border-0 bg-transparent p-0 text-[13px] text-[#8A94A3] hover:text-[#F2F4F7] sm:text-[14px]"
            >
              <Truck className="h-4 w-4 text-[#2E8BFF]" />
              <span>Envíos</span>
            </button>
            <button
              type="button"
              onClick={() => setInfoModal("returns")}
              className="inline-flex items-center gap-2 border-0 bg-transparent p-0 text-[13px] text-[#8A94A3] hover:text-[#F2F4F7] sm:text-[14px]"
            >
              <RefreshCw className="h-4 w-4 text-[#2E8BFF]" />
              <span>Cambios y devoluciones</span>
            </button>
            <button
              type="button"
              onClick={() => setInfoModal("sizes")}
              className="inline-flex items-center gap-2 border-0 bg-transparent p-0 text-[13px] text-[#8A94A3] hover:text-[#F2F4F7] sm:text-[14px]"
            >
              <Ruler className="h-4 w-4 text-[#2E8BFF]" />
              <span>Guía de tallas</span>
            </button>
            <span className="inline-flex items-center gap-1.5 text-[13px] text-[#C3CAD4] sm:text-[14px]">
              <MapPin className="h-4 w-4 text-[#2E8BFF]" />
              <span>{STORE_CITY} · {STORE_NEIGHBORHOOD}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={waDirect}
              target="_blank"
              rel="noopener noreferrer"
              className="vs-press inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141922] px-3.5 py-2 text-[13px] font-medium text-[#E8EAED] no-underline transition-colors hover:border-[#25D366]/60 hover:text-[#25D366]"
            >
              <WhatsAppIcon size={16} />
              <span>WhatsApp · {WHATSAPP_DISPLAY}</span>
            </a>
            {INSTAGRAM_URL && (
              <a
                href={INSTAGRAM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="vs-press inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141922] px-3.5 py-2 text-[13px] font-medium text-[#E8EAED] no-underline transition-colors hover:border-[#E1306C]/60 hover:text-white"
              >
                <InstagramIcon size={16} />
                <span>Instagram</span>
              </a>
            )}
            {TIKTOK_URL && (
              <a
                href={TIKTOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="vs-press inline-flex items-center gap-2 rounded-xl border border-white/10 bg-[#141922] px-3.5 py-2 text-[13px] font-medium text-[#E8EAED] no-underline transition-colors hover:border-[#2E8BFF]/60 hover:text-white"
              >
                <TikTokIcon size={15} />
                <span>TikTok</span>
              </a>
            )}
          </div>
        </div>
      </footer>

      {/* ───────── Barra inferior flotante en móvil cuando hay items ───────── */}
      {showMobileBar && (
        <div className="fixed right-3 bottom-[max(14px,env(safe-area-inset-bottom))] left-3 z-30 md:hidden">
          <button
            type="button"
            onClick={() => {
              setToast(null)
              setStage("cart")
            }}
            className="vs-press flex h-[56px] w-full items-center justify-between border-0 bg-[#F2F4F7] pr-2 pl-[18px] text-[14px] font-bold text-[#0B0D10]"
            style={{ boxShadow: "0 12px 32px rgba(0,0,0,0.6)" }}
          >
            <span>
              {count} {count === 1 ? "prenda" : "prendas"} en tu carrito
            </span>
            <span className="flex h-10 items-center bg-[#2E8BFF] px-3.5 text-[#0B0D10]">Ver carrito</span>
          </button>
        </div>
      )}

      {/* ───────── Bolsitas voladoras hacia el carrito ───────── */}
      {flyers.map((fl) => (
        <div
          key={fl.id}
          aria-hidden="true"
          style={{
            position: "fixed",
            zIndex: 65,
            pointerEvents: "none",
            width: 44,
            height: 44,
            borderRadius: 22,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#2E8BFF",
            color: "#0B0D10",
            boxShadow: "0 10px 28px rgba(0,0,0,.55), 0 0 0 4px rgba(11,13,16,.9)",
            transition:
              "left .68s cubic-bezier(.55,0,.85,.45), top .68s cubic-bezier(.15,.6,.35,1), transform .68s ease-in, opacity .68s ease-in",
            left: (fl.go ? fl.tx : fl.x) - 22,
            top: (fl.go ? fl.ty : fl.y) - 22,
            transform: fl.go ? "scale(.35) rotate(-20deg)" : "scale(1.1)",
            opacity: fl.go ? 0.5 : 1,
          }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round">
            <path d="M5 8h14l-1 12H6L5 8z" />
            <path d="M9 8V6a3 3 0 016 0v2" />
          </svg>
        </div>
      ))}

      {/* ───────── Toast de agregado al carrito ───────── */}
      {toast && stage === "off" && (
        <div
          role="status"
          className="vs-toast fixed bottom-[82px] left-1/2 z-[70] flex max-w-[calc(100%-24px)] -translate-x-1/2 items-center gap-3.5 bg-[#E8EAED] py-2.5 pr-2.5 pl-4 text-[13px] font-semibold text-[#0B0D10] sm:bottom-7 sm:gap-4 sm:text-[14px]"
          style={{ boxShadow: "0 16px 40px rgba(0,0,0,0.55)" }}
        >
          <span className="flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full bg-[#1E3A5F] text-[#E8EAED]">
            <svg aria-hidden="true" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12l5 5 9-10" />
            </svg>
          </span>
          <span className="truncate">{toast.text}</span>
          <button
            type="button"
            onClick={() => {
              setToast(null)
              setStage("cart")
            }}
            className="vs-press h-10 shrink-0 border-0 bg-[#0B0D10] px-4 text-[13px] font-bold text-[#E8EAED]"
          >
            Ver carrito
          </button>
        </div>
      )}

      {/* ───────── Ficha de Producto ───────── */}
      <ProductSheet
        product={selectedProduct}
        catalog={catalog}
        onClose={() => setSelectedProduct(null)}
        onAdd={triggerFlyAndAdd}
        onOpenCart={() => setStage("cart")}
        onOpenSizeGuide={() => setInfoModal("sizes")}
        onSelectProduct={(p) => setSelectedProduct(p)}
      />

      {/* ───────── Flujo de Carrito + Datos + Cinemática + WhatsApp ───────── */}
      <CheckoutFlow
        stage={stage}
        onStageChange={setStage}
        onCartMutate={() => setBump((b) => b + 1)}
      />

      {/* ───────── Modales de Info (Guía de tallas, Envíos, Cambios) ───────── */}
      <InfoModal type={infoModal} onClose={() => setInfoModal(null)} />
    </div>
  )
}
