# Viper Store

Tienda online: catálogo, bolsa de compras, pedidos por WhatsApp y panel privado para manejar las prendas.

## Publicar en Vercel (una sola vez)

1. Entra a [vercel.com](https://vercel.com), inicia sesión con GitHub y toca **Add New → Project**.
2. Elige el repositorio **tiendaderopa** y toca **Deploy** (Vercel detecta todo solo).
3. **Base de datos** (para que lo que guardes en el panel lo vean todos):
   en el proyecto → pestaña **Storage** → **Create Database** → **Upstash for Redis** (plan gratis) → conéctala al proyecto.
4. **Fotos** (para subir fotos desde el panel):
   **Storage** → **Create** → **Blob** → conéctalo al proyecto.
5. **Seguridad del panel privado**: en **Settings → Environment Variables** agrega:
   - `ADMIN_PIN` = clave privada larga (números, letras y símbolos; nunca la compartas).
   - `VITE_ADMIN_PATH` = ruta secreta personalizada para tu cliente (opcional; sobreescribe la ruta por defecto).
   - `VITE_ADMIN_KEY` = llave extra en la URL `?k=...` (opcional, para exigir enlace con token + clave).
6. **Deployments** → en el último, menú `⋯` → **Redeploy** (para que tome los cambios).

Listo: entra al enlace privado que entregaste al dueño de la tienda. Debe decir **“BASE DE DATOS CONECTADA”**.

## Usar el panel privado

- No hay ningún enlace público al panel dentro de la tienda ni en `/admin`.
- Ingresa al enlace privado configurado y escribe `ADMIN_PIN` (tras 5 intentos fallidos se bloquea esa IP 15 minutos).
- **Nueva prenda** → nombre, precio, categoría, tallas (con control de agotado por talla), colores, múltiples fotos y **Publicar en catálogo**.
- **Exportar / Importar JSON**, duplicar, reordenar y marcar prendas agotadas o reactivarlas sin borrarlas.

## Configuración

`src/config.ts`: número de WhatsApp que recibe los pedidos, Instagram, TikTok, envío gratis y configuración base de ruta privada.
La clave `ADMIN_PIN` **no** va en el código: es variable secreta de Vercel.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173
npm run build
```

Estructura: `api/` funciones del servidor (catálogo, login, subida de fotos) · `src/lib/api.ts` conexión con el servidor · `src/lib/store.ts` datos, bolsa y mensaje de WhatsApp · `src/admin/` panel privado.
