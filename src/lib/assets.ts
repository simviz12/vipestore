import logoImg from "@/img/WhatsApp Image 2026-11-11 at 8.17.10 PM (2).jpeg"
import fachadaImg from "@/img/WhatsApp Image 2026-11-11 at 8.17.10 PM (3).jpeg"
import type { Category } from "./store"

export const BRAND_LOGO_IMG = logoImg
export const BRAND_FACHADA_IMG = fachadaImg

/** Imágenes editoriales para las categorías y secciones visuales */
export const CATEGORY_IMAGES: Record<Category, string> = {
  Hoodies: "https://images.unsplash.com/photo-1556821840-3a63f95609a7?w=700&h=800&fit=crop&q=80",
  Pantalones: "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?w=700&h=800&fit=crop&q=80",
  Camisetas: "https://images.unsplash.com/photo-1583743814966-8936f5b7be1a?w=700&h=800&fit=crop&q=80",
  Chaquetas: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=700&h=800&fit=crop&q=80",
  Conjuntos: "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?w=700&h=800&fit=crop&q=80",
  Gorras: "https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=700&h=800&fit=crop&q=80",
  Relojes: "https://images.unsplash.com/photo-1524805444758-089113d48a6d?w=700&h=800&fit=crop&q=80",
  Carrieles: "https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=700&h=800&fit=crop&q=80",
  Accesorios: "https://images.unsplash.com/photo-1611652022419-a9419f74343d?w=700&h=800&fit=crop&q=80",
}
