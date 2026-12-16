import { CATALOG_KEY, db, json, LOOKBOOK_KEY, requireAdmin, validateCatalog, validateLookbook } from "./_lib.js"

/** GET /api/catalog → el catálogo y el lookbook publicados. */
export async function GET() {
  const r = db()
  if (!r) return json({ configured: false, products: null, lookbook: null })
  const [products, lookbook] = await Promise.all([r.get(CATALOG_KEY), r.get(LOOKBOOK_KEY)])
  return json({ configured: true, products: products ?? null, lookbook: lookbook ?? null })
}

/** PUT /api/catalog → guarda el catálogo y/o el lookbook. Requiere el PIN de admin. */
export async function PUT(req: Request) {
  const denied = await requireAdmin(req)
  if (denied) return denied
  const r = db()
  if (!r) return json({ error: "Falta conectar la base de datos (Upstash Redis) en Vercel." }, 503)

  const raw = await req.text()
  if (raw.length > 900_000) return json({ error: "Los datos son demasiado grandes." }, 413)
  let body: { products?: unknown; lookbook?: unknown }
  try {
    body = JSON.parse(raw)
  } catch {
    return json({ error: "Datos inválidos." }, 400)
  }

  const hasProducts = body.products !== undefined
  const hasLookbook = body.lookbook !== undefined
  if (!hasProducts && !hasLookbook) return json({ error: "Faltan datos por guardar." }, 400)

  if (hasProducts) {
    const problem = validateCatalog(body.products)
    if (problem) return json({ error: problem }, 400)
  }
  if (hasLookbook) {
    const problem = validateLookbook(body.lookbook)
    if (problem) return json({ error: problem }, 400)
  }

  const tasks: Promise<unknown>[] = []
  if (hasProducts) tasks.push(r.set(CATALOG_KEY, body.products))
  if (hasLookbook) tasks.push(r.set(LOOKBOOK_KEY, body.lookbook))
  await Promise.all(tasks)

  return json({ ok: true })
}
