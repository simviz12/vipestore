import React, { lazy, Suspense, useEffect, useState } from "react"
import ReactDOM from "react-dom/client"
import { ADMIN_ROUTE_KEY, ADMIN_ROUTE_PATH } from "./config"
import App from "./App"
import "./index.css"

const Admin = lazy(() => import("./admin/Admin"))

/**
 * Solo abre el panel si coincide la ruta privada exacta (pathname o #/ruta)
 * y, si se configuró VITE_ADMIN_KEY, también el parámetro ?k=...
 */
function isAdminRoute() {
  const path = location.pathname.replace(/^\/+|\/+$/g, "")
  const hashRaw = location.hash.replace(/^#\/?/, "")
  const [hashPath, hashQuery = ""] = hashRaw.split("?")

  const matchesPath = path === ADMIN_ROUTE_PATH || hashPath.replace(/\/+$/, "") === ADMIN_ROUTE_PATH
  if (!matchesPath) return false

  if (!ADMIN_ROUTE_KEY) return true
  const params = new URLSearchParams(location.search || (hashQuery ? `?${hashQuery}` : ""))
  return params.get("k") === ADMIN_ROUTE_KEY
}

function Root() {
  const [admin, setAdmin] = useState(isAdminRoute)
  useEffect(() => {
    const on = () => setAdmin(isAdminRoute())
    window.addEventListener("hashchange", on)
    window.addEventListener("popstate", on)
    return () => {
      window.removeEventListener("hashchange", on)
      window.removeEventListener("popstate", on)
    }
  }, [])
  return admin ? (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#0B0D10]" />}>
      <Admin />
    </Suspense>
  ) : (
    <App />
  )
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>,
)
