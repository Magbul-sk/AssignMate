import type { ApiErrorBody, ApiFieldError } from '@/types/assignment'

/**
 * Where the API lives. Empty by default, so requests go to the same site at a relative path ("/api/...").
 * In production the API is served from the same domain; in development Vite forwards /api to the local
 * backend (see vite.config.ts). Set VITE_API_BASE_URL only to call an API on another domain.
 */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly fieldErrors: ApiFieldError[]

  constructor(message: string, status: number, code = 'error', fieldErrors: ApiFieldError[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

const NETWORK_MESSAGE =
  'We couldn’t reach the AssignMate server. Please check your connection and try again.'

function errorFromBody(status: number, body: unknown): ApiError {
  const data = (body ?? {}) as Partial<ApiErrorBody>
  const message =
    typeof data.detail === 'string' && data.detail
      ? data.detail
      : status === 429
        ? 'Too many attempts. Please wait a few minutes and try again.'
        : status === 413
          ? 'Your upload is too large. Please reduce the file size.'
          : 'Something went wrong. Please try again.'
  return new ApiError(message, status, data.code ?? 'error', data.errors ?? [])
}

export async function getJson<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { Accept: 'application/json', ...init?.headers },
    })
  } catch {
    throw new ApiError(NETWORK_MESSAGE, 0, 'network_error')
  }
  const body = await response.json().catch(() => null)
  if (!response.ok) throw errorFromBody(response.status, body)
  return body as T
}

/**
 * POST multipart/form-data using XMLHttpRequest so we can report real upload progress
 * (fetch does not expose upload progress events).
 */
export function postMultipart<T>(
  path: string,
  formData: FormData,
  { onProgress, signal }: { onProgress?: (percent: number) => void; signal?: AbortSignal } = {},
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', `${API_BASE_URL}${path}`)
    xhr.setRequestHeader('Accept', 'application/json')
    xhr.timeout = 120_000

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) onProgress(Math.round((event.loaded / event.total) * 100))
    }
    xhr.onload = () => {
      let body: unknown = null
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        /* non-JSON response */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as T)
      else reject(errorFromBody(xhr.status, body))
    }
    xhr.onerror = () => reject(new ApiError(NETWORK_MESSAGE, 0, 'network_error'))
    xhr.ontimeout = () =>
      reject(new ApiError('The request timed out. Please try again.', 0, 'timeout'))
    xhr.onabort = () => reject(new ApiError('The request was cancelled.', 0, 'aborted'))
    signal?.addEventListener('abort', () => xhr.abort(), { once: true })

    xhr.send(formData)
  })
}
