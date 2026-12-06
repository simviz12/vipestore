/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ADMIN_PATH?: string
  readonly VITE_ADMIN_KEY?: string
  readonly VITE_DEV_ADMIN_PIN?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
