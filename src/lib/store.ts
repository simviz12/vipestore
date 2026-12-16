import { useSyncExternalStore } from "react"
import { FREE_SHIPPING_FROM, WHATSAPP_NUMBER } from "@/config"

/* ───────── Tipos ───────── */
export const CATEGORIES = [
  "Hoodies",
  "Pantalones",
  "Camisetas",
  "Chaquetas",
  "Conjuntos",
  "Gorras",
  "Relojes",
  "Carrieles",
  "Accesorios",
] as const
export type Category = (typeof CATEGORIES)[number]

export type SizeOption = { label: string; soldOut?: boolean }
export type ColorVariant = { id: string; name: string; hex: string; images: string[]; soldOut?: boolean }
export type Product = {
  id: string
  name: string
  price: number
  description: string
  tag?: string
  category?: Category | string
  sizes: SizeOption[]
  colors: ColorVariant[]
}
export type LookbookHotspot = {
  id: string
  x: number
  y: number
  label: string
  productId: string
}
export type LookbookSlide = {
  id: string
  badge: string
  image: string
  hotspots: LookbookHotspot[]
}
export type CartItem = {
  key: string
  productId: string
  name: string
  price: number
  color: string
  size: string
  image: string
  qty: number
}
export type ShippingMethod = "Envío a domicilio" | "Recoger en tienda"
export type PaymentMethod = "Transferencia / Nequi" | "Contraentrega" | "Pago en tienda"
export type Customer = {
  name: string
  phone: string
  city: string
  ship: ShippingMethod
  addr: string
  pay: PaymentMethod
  notes: string
}

export const PAYMENT_OPTIONS_BY_SHIPPING: Record<
  ShippingMethod,
  { value: PaymentMethod; label: string; hint: string }[]
> = {
  "Envío a domicilio": [
    { value: "Transferencia / Nequi", label: "Transferencia / Nequi", hint: "Bancolombia, Nequi o Daviplata" },
    { value: "Contraentrega", label: "Pago contraentrega", hint: "Pagas en efectivo al recibir" },
  ],
  "Recoger en tienda": [
    { value: "Transferencia / Nequi", label: "Transferencia / Nequi", hint: "Separas pagando antes de pasar" },
    { value: "Pago en tienda", label: "Pago en tienda", hint: "Efectivo o transferencia al recoger" },
  ],
}

export function normalizePaymentForShipping(ship: ShippingMethod, pay: string): PaymentMethod {
  if (ship === "Recoger en tienda") {
    return pay === "Transferencia / Nequi" ? "Transferencia / Nequi" : "Pago en tienda"
  }
  return pay === "Transferencia / Nequi" ? "Transferencia / Nequi" : "Contraentrega"
}

export function normalizeCustomer(c: Customer): Customer {
  const ship: ShippingMethod = c.ship === "Recoger en tienda" ? "Recoger en tienda" : "Envío a domicilio"
  return {
    ...c,
    ship,
    pay: normalizePaymentForShipping(ship, c.pay),
  }
}

/* ───────── Utilidades ───────── */
export const uid = () => Math.random().toString(36).slice(2, 10)
export const formatCOP = (n: number) => "$" + Math.round(n).toLocaleString("es-CO")
export const isSoldOut = (p: Product) => p.colors.every((c) => c.soldOut) || p.sizes.every((s) => s.soldOut)

export function inferCategory(p: Product): Category {
  const c = p.category
  if (c === "Cargos") return "Pantalones"
  if (c && (CATEGORIES as readonly string[]).includes(c)) return c as Category
  const n = (p.name + " " + p.description).toLowerCase()
  if (/pantal|cargo|jean|jogger|short/.test(n)) return "Pantalones"
  if (/chaquet|jacket|bomber|rompeviento/.test(n)) return "Chaquetas"
  if (/conjunt|sudadera|set\b/.test(n)) return "Conjuntos"
  if (/gorra|visera|\bcap\b/.test(n)) return "Gorras"
  if (/reloj|watch/.test(n)) return "Relojes"
  if (/carriel|bolso|canguro|mochila|bandolera|riñonera/.test(n)) return "Carrieles"
  if (/tee|camiset|playera|polo/.test(n)) return "Camisetas"
  if (/cadena|anillo|gafa|media|accesor/.test(n)) return "Accesorios"
  return "Hoodies"
}

/** Catálogo y Lookbook inicial (vacíos hasta que se publiquen desde el panel privado). */
export const SEED: Product[] = []
export const SEED_LOOKBOOK: LookbookSlide[] = []

/* ───────── Almacén persistente (localStorage) ───────── */
function createStore<T>(key: string, initial: T) {
  const listeners = new Set<() => void>()
  const read = (): T => {
    try {
      const raw = localStorage.getItem(key)
      return raw ? (JSON.parse(raw) as T) : initial
    } catch {
      return initial
    }
  }
  let value = read()
  const emit = () => listeners.forEach((l) => l())
  if (typeof window !== "undefined") {
    window.addEventListener("storage", (e) => {
      if (e.key !== key) return
      value = read()
      emit()
    })
  }
  return {
    get: () => value,
    set(next: T | ((prev: T) => T)): boolean {
      const v = typeof next === "function" ? (next as (p: T) => T)(value) : next
      try {
        localStorage.setItem(key, JSON.stringify(v))
      } catch {
        return false
      }
      value = v
      emit()
      return true
    },
    subscribe(l: () => void) {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
  }
}

export const catalogStore = createStore<Product[]>("viper.catalog.v3", SEED)
export const lookbookStore = createStore<LookbookSlide[]>("viper.lookbook.v1", SEED_LOOKBOOK)
export const cartStore = createStore<CartItem[]>("viper.cart.v3", [])
export const favoritesStore = createStore<string[]>("viper.favs.v1", [])
export const dropListStore = createStore<string[]>("viper.droplist.v1", [])
export const customerStore = createStore<Customer>("viper.customer.v2", {
  name: "",
  phone: "",
  city: "",
  ship: "Envío a domicilio",
  addr: "",
  pay: "Transferencia / Nequi",
  notes: "",
})

export const useCatalog = () => useSyncExternalStore(catalogStore.subscribe, catalogStore.get)
export const useLookbook = () => useSyncExternalStore(lookbookStore.subscribe, lookbookStore.get)
export const useCart = () => useSyncExternalStore(cartStore.subscribe, cartStore.get)
export const useFavorites = () => useSyncExternalStore(favoritesStore.subscribe, favoritesStore.get)

export function toggleFavorite(productId: string) {
  favoritesStore.set((ids) => (ids.includes(productId) ? ids.filter((id) => id !== productId) : [...ids, productId]))
}

/* ───────── Carrito ───────── */
export function addToCart(p: Product, color: ColorVariant, size: string, qty = 1) {
  const key = `${p.id}|${color.id}|${size}`
  cartStore.set((items) => {
    const found = items.find((i) => i.key === key)
    if (found) return items.map((i) => (i.key === key ? { ...i, qty: i.qty + qty } : i))
    return [
      ...items,
      {
        key,
        productId: p.id,
        name: p.name,
        price: p.price,
        color: color.name,
        size,
        image: color.images[0] ?? "",
        qty,
      },
    ]
  })
}

export const setQty = (key: string, qty: number) =>
  cartStore.set((items) => (qty <= 0 ? items.filter((i) => i.key !== key) : items.map((i) => (i.key === key ? { ...i, qty } : i))))
export const removeItem = (key: string) => cartStore.set((items) => items.filter((i) => i.key !== key))
export const clearCart = () => cartStore.set([])
export const cartTotal = (items: CartItem[]) => items.reduce((s, i) => s + i.price * i.qty, 0)
export const cartCount = (items: CartItem[]) => items.reduce((s, i) => s + i.qty, 0)

/* ───────── WhatsApp (573503155239) ───────── */
export function buildWhatsAppMessage(items: CartItem[], rawCustomer: Customer) {
  const c = normalizeCustomer(rawCustomer)
  const now = new Date()
  const two = (n: number) => String(n).padStart(2, "0")
  const code = `VS-${two(now.getDate())}${two(now.getMonth() + 1)}-${two(now.getHours())}${two(now.getMinutes())}`
  const units = cartCount(items)
  const subtotal = cartTotal(items)
  const qualifiesFreeShipping = subtotal >= FREE_SHIPPING_FROM

  const payDisplay =
    c.ship === "Envío a domicilio" && c.pay === "Contraentrega" ? "Pago contraentrega" : c.pay

  const shippingSummary =
    c.ship === "Recoger en tienda"
      ? "Sin costo (recoges en Pasto · Barrio Mercedario)"
      : qualifiesFreeShipping
        ? `Gratis (supera ${formatCOP(FREE_SHIPPING_FROM)})`
        : "Por confirmar según ciudad"

  const itemLines = items.map((it) => {
    const details = [it.color, it.size ? `Talla ${it.size}` : ""].filter(Boolean).join(" · ")
    return `• *${it.qty}× ${it.name}*\n   ${details ? `${details} — ` : ""}${formatCOP(it.price * it.qty)}`
  })

  const customerLines = [
    `• *Nombre:* ${c.name.trim()}`,
    `• *Celular:* ${c.phone.trim()}`,
    `• *Modalidad:* ${c.ship}`,
    ...(c.ship === "Envío a domicilio"
      ? [`• *Ciudad:* ${c.city.trim()}`, `• *Dirección:* ${c.addr.trim()}`]
      : []),
    `• *Forma de pago:* ${payDisplay}`,
    ...(c.notes.trim() ? [`• *Nota:* ${c.notes.trim()}`] : []),
  ]

  const closingLine =
    c.ship === "Recoger en tienda"
      ? "_Quedo atento para confirmar disponibilidad y pasar a recoger en tienda._"
      : "_Quedo atento para confirmar disponibilidad y coordinar el envío._"

  const lines = [
    `*VIPER STORE* — _Nuevo pedido_`,
    `Orden *#${code}*`,
    "",
    "───────────────",
    "*PRENDAS SELECCIONADAS*",
    ...itemLines,
    "",
    "───────────────",
    "*RESUMEN*",
    `• Prendas: ${units} ${units === 1 ? "unidad" : "unidades"}`,
    `• Subtotal: *${formatCOP(subtotal)}*`,
    `• Envío: _${shippingSummary}_`,
    "",
    "───────────────",
    "*DATOS DE ENTREGA Y PAGO*",
    ...customerLines,
    "───────────────",
    "",
    closingLine,
  ]

  const text = lines.join("\n")
  const num = String(WHATSAPP_NUMBER).replace(/\D/g, "")
  return {
    code,
    text,
    url: `https://wa.me/${num}?text=${encodeURIComponent(text)}`,
  }
}

export function buildWhatsAppUrl(items: CartItem[], c: Customer) {
  return buildWhatsAppMessage(items, c).url
}

export function buildDropListWhatsAppUrl(contact: string) {
  const num = String(WHATSAPP_NUMBER).replace(/\D/g, "")
  const text = `*VIPER STORE* — _Lista VIP Drop 04_\nHola, quiero entrar a la lista VIP del Drop 04 "Nocturno".\n• *Contacto:* ${contact}`
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`
}
