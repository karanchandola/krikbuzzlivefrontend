import axios from 'axios'

const refreshTokenPath = '/users/refresh-token'
export const authSessionExpiredEvent = 'auth:session-expired'
let refreshPromise

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  withCredentials: true,
})

api.interceptors.request.use((config) => ({
  ...config,
  withCredentials: true,
}))

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const request = error?.config
    const status = error?.response?.status
    const errorCode = error?.response?.data?.code
    const requestPath = String(request?.url || '').split('?')[0]
    const isAuthEntryRequest = ['/users/login', '/users/signup', refreshTokenPath]
      .some((path) => requestPath.endsWith(path))

    if (
      !request
      || request._retry
      || isAuthEntryRequest
      || (status !== 401 && errorCode !== 'ACCESS_TOKEN_MISSING')
    ) {
      return Promise.reject(error)
    }

    request._retry = true

    try {
      if (!refreshPromise) {
        refreshPromise = api.post(refreshTokenPath).finally(() => {
          refreshPromise = null
        })
      }

      await refreshPromise
      return api.request(request)
    } catch (refreshError) {
      const refreshStatus = refreshError?.response?.status
      const refreshCode = refreshError?.response?.data?.code
      if (refreshStatus === 401 || refreshStatus === 403 || refreshCode === 'ACCESS_TOKEN_MISSING') {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event(authSessionExpiredEvent))
        }
      }
      return Promise.reject(refreshError)
    }
  },
)

export function unwrap(response) {
  const payload = response?.data
  return payload?.data ?? payload
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return error?.response?.data?.message
    || error?.response?.data?.error
    || error?.message
    || fallback
}
