import createClient from 'openapi-fetch'
import type { paths } from './schema'

export const api = createClient<paths>({
  baseUrl:
    import.meta.env.VITE_API_URL ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost'),
  // Resolución diferida: permite sustituir fetch en tests y mantiene el comportamiento nativo.
  fetch: (request) => globalThis.fetch(request),
})
