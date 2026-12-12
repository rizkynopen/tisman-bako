/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "false" untuk memakai backend FastAPI asli */
  readonly VITE_USE_MOCK?: string;
  /** Isi dengan bagian path untuk memaksa endpoint itu gagal (uji state error) */
  readonly VITE_MOCK_FAIL?: string;
  /** Base URL backend, mis. http://127.0.0.1:8000 */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
