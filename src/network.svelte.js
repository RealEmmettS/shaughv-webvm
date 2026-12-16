export const net = $state({ status: 'Offline', ip: '', exit: false, url: '', http: '' })
export const enabled = sessionStorage.getItem('network') === 'yes'
export const control = sessionStorage.getItem('control') || ''
export function restartNetwork(on, server = '') {
  if (on && server) {
    const u = new URL(server)
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash)
      throw Error('Use a clean HTTPS Headscale URL.')
    server = u.href
  }
  if (on) {
    sessionStorage.setItem('network', 'yes')
    sessionStorage.setItem('control', server)
  } else {
    sessionStorage.removeItem('network')
    sessionStorage.removeItem('control')
  }
  location.reload()
}
export function network() {
  if (!enabled) return
  net.status = 'Starting'
  return {
    controlUrl: control || undefined,
    loginUrlCb(url) {
      const target = new URL(url)
      if (target.protocol !== 'https:') return
      net.status = 'Sign-in required'
      net.url = target.href
    },
    stateUpdateCb(state) {
      net.status =
        [
          'Starting',
          'In use elsewhere',
          'Sign-in required',
          'Approval required',
          'Disconnected',
          'Starting',
          'Connected',
        ][state] || 'Unavailable'
      if (state === 6) net.url = ''
      else {
        net.ip = ''
        net.exit = false
      }
    },
    netmapUpdateCb(map) {
      net.ip = map?.self?.addresses?.[0] || ''
      net.exit = !!map?.peers?.some((peer) => peer.exitNode)
    },
  }
}
export async function diagnostic() {
  try {
    const t = performance.now()
    const result = await fetch('/favicon.ico', {
      method: 'HEAD',
      cache: 'no-store',
      signal: AbortSignal.timeout(7000),
    })
    net.http = 'HTTP ' + result.status + ' · ' + Math.round(performance.now() - t) + ' ms'
  } catch {
    net.http = 'Site unreachable'
  }
}
