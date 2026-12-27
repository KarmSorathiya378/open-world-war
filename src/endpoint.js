export function arenaEndpoint(address) {
  try {
    const url = new URL(address.trim())
    if (
      !['ws:', 'wss:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !['/', '/arena'].includes(url.pathname)
    )
      return null
    url.pathname = '/arena'
    return url.href
  } catch {
    return null
  }
}
