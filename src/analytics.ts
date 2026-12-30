import {inject, pageview, track} from '@vercel/analytics'

// Only the two public game origins. In particular, a local or portable game
// must never request the analytics script, including in a production build.
const hosts = ['https://stoptheblackout.com', 'https://the-last-human-sage.vercel.app']
type Signals = {doNotTrack?: string | null; globalPrivacyControl?: boolean}

export function publicPage({origin, pathname}: Pick<Location, 'origin' | 'pathname'>, signals: Signals) {
  if (!hosts.includes(origin) || signals.globalPrivacyControl || signals.doNotTrack === '1') return
  if (pathname === '/' || pathname === '/index.html') return '/'
  if (pathname === '/landing.html') return pathname
}

export function enableAnalytics() {
  try {
    const path = publicPage(window.location, navigator)
    if (!path) return
    const url = window.location.origin + path
    inject({
      mode: 'production',
      disableAutoTrack: true,
      // Never include a seed, query string, fragment or arbitrary path.
      beforeSend: event => ({...event, url})
    })
    // One view per document. Changing the case seed via history.replaceState
    // should not count as another visit to the site.
    pageview({path, route: path})
    return (name: string, fields?: Record<string, string | boolean | number>) => {
      try { track(name, fields) } catch { /* A blocked tracker cannot interrupt play. */ }
    }
  } catch {
    // Some browsers and content blockers prohibit loading analytics.
    return undefined
  }
}
