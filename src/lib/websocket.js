export function createMatchWebSocketUrl(matchId, configuredUrl, pageLocation = window.location, since) {
  const defaultProtocol = pageLocation.protocol === 'https:' ? 'wss:' : 'ws:'
  const defaultUrl = `${defaultProtocol}//${pageLocation.host}/ws`
  const endpoint = String(configuredUrl || defaultUrl).trim()
  const hasSupportedProtocol = /^(?:ws|wss|http|https):\/\//i.test(endpoint)
  const hasMalformedSupportedProtocol = /^(?:ws|wss|http|https):/i.test(endpoint) && !hasSupportedProtocol

  if (hasMalformedSupportedProtocol) {
    throw new Error('VITE_WS_URL must be a complete ws:// or wss:// URL.')
  }

  const normalizedEndpoint = hasSupportedProtocol || endpoint.startsWith('/')
    ? endpoint
    : `ws://${endpoint}`

  let url
  try {
    url = new URL(normalizedEndpoint, pageLocation.origin)
  } catch {
    throw new Error('VITE_WS_URL is invalid. Use a ws://host/ws URL or leave it empty for the local proxy.')
  }

  if (url.protocol === 'http:') url.protocol = 'ws:'
  if (url.protocol === 'https:') url.protocol = 'wss:'
  if (url.protocol !== 'ws:' && url.protocol !== 'wss:') {
    throw new Error('VITE_WS_URL must use ws:// or wss://.')
  }
  if (url.pathname === '/' || !url.pathname) url.pathname = '/ws'

  url.searchParams.set('matchId', matchId)
  if (Number.isInteger(since) && since >= 0) url.searchParams.set('since', String(since))
  return url.toString()
}

export function reconnectDelay(attempt) {
  return Math.min(1000 * (2 ** Math.max(0, attempt)), 15000)
}
