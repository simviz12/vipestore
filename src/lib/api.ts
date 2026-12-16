import { useSyncExternalStore } from "react"
import { catalogStore, lookbookStore, type LookbookSlide, type Product } from "./store"

/**
 * Conexión con el servidor (funciones de Vercel en /api).
 * - "remote": hay base de datos; lo que el admin guarda lo ven todos.
 * - "local": no hay servidor (p. ej. `npm run dev`); los cambios quedan en este navegador.
 */
export type Mode = "loading" | "remote" | "local"
export type Capabilities = { database: boolean; uploads: boolean }

let mode: Mode = "loading"
let caps: Capabilities = { database: false, uploads: false }
const listeners = new Set<() => void>()
const emit = () => listeners.forEach((l) => l())

const setMode = (m: Mode) => {
  mode = m
  emit()
}

const setCaps = (c: Capabilities) => {
  caps = c
  emit()
}

export const useMode = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => mode,
  )

export const useCapabilities = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => void listeners.delete(l)
    },
    () => caps,
  )

const PIN_KEY = "viper.admin.pin"
const getPin = () => sessionStorage.getItem(PIN_KEY) || ""
export const hasSession = () => Boolean(getPin())
export const logout = () => sessionStorage.removeItem(PIN_KEY)

export class ApiError extends Error {}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, { ...init, headers: { "x-admin-pin": getPin(), ...(init.headers || {}) } })
  } catch {
    throw new ApiError("Sin conexión. Revisa tu internet e inténtalo de nuevo.")
  }
  const data = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(data?.error || `Error del servidor (${res.status}).`)
  return data as T
}

/** Trae el catálogo publicado. Se llama una vez al abrir la página. */
let synced: Promise<void> | null = null
export function syncCatalog(force = false) {
  if (force) synced = null
  synced ??= (async () => {
    try {
      const res = await fetch("/api/catalog", { cache: "no-store" })
      const type = res.headers.get("content-type") || ""
      if (!res.ok || !type.includes("application/json")) return setMode("local")
      const data = (await res.json()) as {
        configured: boolean
        products: Product[] | null
        lookbook?: LookbookSlide[] | null
      }
      if (!data.configured) return setMode("local")
      if (Array.isArray(data.products)) catalogStore.set(data.products)
      if (Array.isArray(data.lookbook)) lookbookStore.set(data.lookbook)
      setMode("remote")
    } catch {
      setMode("local")
    }
  })()
  return synced
}

/** Comprueba sesión activa en modo remoto para obtener capacidades actuales. */
export async function checkSession(): Promise<boolean> {
  await syncCatalog()
  if (!hasSession()) return false
  if (mode === "local") {
    setCaps({ database: false, uploads: false })
    return true
  }
  try {
    const res = await call<{ ok: boolean } & Capabilities>("/api/login", { method: "POST" })
    setCaps({ database: res.database, uploads: res.uploads })
    return true
  } catch {
    logout()
    return false
  }
}

/** Entra al panel. En modo local (solo desarrollo) acepta el PIN de prueba. */
export async function login(pin: string): Promise<Capabilities> {
  await syncCatalog()
  if (mode === "local") {
    const devPin = import.meta.env.VITE_DEV_ADMIN_PIN || "1234"
    if (!import.meta.env.DEV) throw new ApiError("El servidor no está configurado todavía. Revisa el README (variables de Vercel).")
    if (pin !== devPin) throw new ApiError("PIN incorrecto.")
    sessionStorage.setItem(PIN_KEY, pin)
    const next = { database: false, uploads: false }
    setCaps(next)
    return next
  }
  sessionStorage.setItem(PIN_KEY, pin)
  try {
    const res = await call<{ ok: boolean } & Capabilities>("/api/login", { method: "POST" })
    const next = { database: res.database, uploads: res.uploads }
    setCaps(next)
    return next
  } catch (e) {
    logout()
    throw e
  }
}

/** Guarda el catálogo completo. En modo remoto lo publica para todos. */
export async function saveCatalog(next: Product[]) {
  await syncCatalog()
  if (mode === "remote") {
    await call("/api/catalog", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ products: next }) })
    catalogStore.set(next)
    return
  }
  if (!catalogStore.set(next)) {
    throw new ApiError("El navegador alcanzó su límite de almacenamiento local. Usa enlaces https:// o menos fotos por prenda.")
  }
}

/** Guarda el lookbook ("Arma tu outfit") completo. En modo remoto lo publica para todos. */
export async function saveLookbook(next: LookbookSlide[]) {
  await syncCatalog()
  if (mode === "remote") {
    await call("/api/catalog", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lookbook: next }),
    })
    lookbookStore.set(next)
    return
  }
  if (!lookbookStore.set(next)) {
    throw new ApiError("El navegador alcanzó su límite de almacenamiento local. Usa una imagen más liviana o un enlace https://.")
  }
}

/** Reduce la foto en el navegador (más liviana y rápida de cargar). */
function shrink(file: File, max: number, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement("canvas")
      c.width = Math.max(1, Math.round(img.width * k))
      c.height = Math.max(1, Math.round(img.height * k))
      const ctx = c.getContext("2d")
      if (!ctx) {
        URL.revokeObjectURL(url)
        reject(new ApiError("No pudimos procesar esa foto en el navegador."))
        return
      }
      ctx.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      c.toBlob((b) => (b ? resolve(b) : reject(new ApiError("No pudimos comprimir esa foto."))), "image/jpeg", quality)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new ApiError("No pudimos leer esa foto. Prueba con JPG, PNG o WebP."))
    }
    img.src = url
  })
}

/** Sube una foto y devuelve el enlace que se guarda en el producto. */
export async function uploadImage(file: File): Promise<string> {
  await syncCatalog()
  const isRemote = mode === "remote"
  const blob = await shrink(file, isRemote ? 1400 : 900, isRemote ? 0.85 : 0.78)
  if (isRemote) {
    const { url } = await call<{ url: string }>("/api/upload", {
      method: "POST",
      headers: { "content-type": "image/jpeg" },
      body: blob,
    })
    return url
  }
  return await new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(new ApiError("Error leyendo la imagen procesada."))
    r.readAsDataURL(blob)
  })
}

const isStr = (v: unknown, max = 500): v is string => typeof v === "string" && v.length <= max

/** Valida un arreglo de productos importado desde JSON antes de guardarlo. */
export function validateImportedCatalog(data: unknown, allowDataUrls: boolean): string | null {
  if (!Array.isArray(data)) return "El archivo JSON debe contener una lista de productos."
  if (data.length > 300) return "Máximo 300 productos por catálogo."
  for (const raw of data) {
    const p = raw as Record<string, unknown> | null
    if (!p || typeof p !== "object") return "Hay un elemento inválido en el catálogo."
    const label = isStr(p.name) && p.name ? `“${p.name}”` : "un producto"
    if (!isStr(p.id, 80) || !p.id) return `Falta el id de ${label}.`
    if (!isStr(p.name, 120) || !p.name.trim()) return "Hay un producto sin nombre."
    if (typeof p.price !== "number" || !(p.price > 0) || p.price > 100_000_000) return `Precio inválido en ${label}.`
    if (!isStr(p.description, 1000)) return `Descripción inválida en ${label}.`
    if (p.tag !== undefined && !isStr(p.tag, 40)) return `Etiqueta inválida en ${label}.`
    if (p.category !== undefined && !isStr(p.category, 40)) return `Categoría inválida en ${label}.`
    if (!Array.isArray(p.sizes) || !p.sizes.length || p.sizes.some((s) => !s || !isStr((s as Record<string, unknown>).label, 10))) {
      return `Tallas inválidas en ${label}.`
    }
    if (!Array.isArray(p.colors) || !p.colors.length) return `${label} necesita al menos un color.`
    for (const rawC of p.colors) {
      const c = rawC as Record<string, unknown> | null
      if (!c || !isStr(c.id, 80) || !isStr(c.name, 60) || !isStr(c.hex, 20)) return `Color inválido en ${label}.`
      if (!Array.isArray(c.images) || c.images.length > 12) return `Demasiadas fotos en ${label}.`
      for (const img of c.images) {
        const validRemote = isStr(img, 2000) && /^(https:\/\/|\/)/.test(img)
        const validLocalData = allowDataUrls && typeof img === "string" && img.startsWith("data:image/")
        if (!validRemote && !validLocalData) {
          return `Enlace de foto inválido en “${String(c.name)}” de ${label}.`
        }
      }
    }
  }
  return null
}
