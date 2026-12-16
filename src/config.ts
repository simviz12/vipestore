/**
 * ⚙️ CONFIGURACIÓN DE LA TIENDA — edita solo este archivo.
 */

/** Número de WhatsApp que recibe los pedidos: código de país + número, sin "+" ni espacios. */
export const WHATSAPP_NUMBER = "573503155239"

/** Formato visible del número de WhatsApp. */
export const WHATSAPP_DISPLAY = "350 315 5239"

/* La clave del panel privado NO va aquí: se configura como variable secreta ADMIN_PIN en Vercel (ver README). */

const cleanSlug = (v: string) => v.replace(/^#+/, "").replace(/^\/+|\/+$/g, "")

/**
 * Ruta privada para el dueño/administrador de la tienda (nunca uses "/admin").
 * Puedes personalizarla en Vercel con la variable VITE_ADMIN_PATH y añadir una llave en URL con VITE_ADMIN_KEY.
 */
export const ADMIN_ROUTE_PATH = cleanSlug(
  import.meta.env.VITE_ADMIN_PATH || "acceso-privado/viper-9x4k-m7p2-catalogo",
)

/** Llave opcional de consulta (?k=...) para exigir un segundo código en el enlace privado. */
export const ADMIN_ROUTE_KEY = (import.meta.env.VITE_ADMIN_KEY || "").trim()

/** Perfil de Instagram (déjalo vacío si aún no lo quieres mostrar). */
export const INSTAGRAM_URL = "https://www.instagram.com/viperstoree2024/"

/** Perfil de TikTok (déjalo vacío si aún no lo quieres mostrar). */
export const TIKTOK_URL = "https://www.tiktok.com/@juanfelipe9910?_r=1&_t=ZS-97NqIUGhyyd"

/** Monto desde el cual el envío es gratis (COP). */
export const FREE_SHIPPING_FROM = 200000

export const STORE_NAME = "Viper Store"
export const STORE_CITY = "Pasto, Nariño"
export const STORE_NEIGHBORHOOD = "Barrio Mercedario"
