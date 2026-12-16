import { version, count } from './learn'
export const configured = !!import.meta.env.VITE_FIREBASE_CONFIG
const key = 'shaughvm-guest-v' + version
function local() {
  try {
    return JSON.parse(sessionStorage.getItem(key) || '{}')
  } catch {
    return {}
  }
}
export const profile = $state({ uid: null, name: 'Guest', message: '', labs: local(), preview: false })
let firebase, sub, auth, watch
export async function startSync() {
  if (!configured) return
  try {
    firebase = await import('./sync')
    auth = firebase.auth
    watch = firebase.observe(async (user) => {
      sub?.()
      sub = null
      profile.message = ''
      profile.uid = user?.uid || null
      profile.name = user?.displayName || 'Guest'
      profile.labs = user ? {} : local()
      if (user) {
        sub = firebase.watch(
          user.uid,
          (docs) => {
            if (profile.uid !== user.uid) return
            for (const doc of docs) {
              const entry = doc.data()
              if (entry.version === version && entry.lesson < count && /^[a-f0-9]{32}$/.test(entry.seed))
                profile.labs[entry.lesson] = entry
            }
          },
          () => (profile.message = 'Cannot sync. Keep this tab open to continue.'),
        )
      }
    })
  } catch {
    profile.message = 'Sync is unavailable. Guest lessons still work.'
  }
  return () => {
    sub?.()
    watch?.()
  }
}
export function progress(index, id, completed = false) {
  const entry = { lesson: index, seed: id, version, completed: completed || !!profile.labs[index]?.completed }
  profile.labs[index] = entry
  if (profile.uid) {
    firebase.save(profile.uid, entry).catch(() => {
      profile.message = 'Save failed. Keep this tab open.'
    })
  } else {
    try {
      sessionStorage.setItem(key, JSON.stringify(profile.labs))
    } catch {
      profile.message = 'Tab storage unavailable.'
    }
  }
}
export async function connect(out) {
  if (!configured) {
    profile.preview = !out
    return
  }
  if (out) {
    await firebase.logout()
    return
  }
  if (!auth) throw Error('Sync is unavailable. Continue as guest.')
  const tab = window.open('/auth.html', '_blank', 'noopener,noreferrer')
  await new Promise((resolve, reject) => {
    const id = setInterval(() => {
      if (auth.currentUser) {
        clearInterval(id)
        clearTimeout(stop)
        resolve()
      }
    }, 350)
    const stop = setTimeout(() => {
      clearInterval(id)
      reject(Error('Sign-in did not complete. Allow pop-ups and retry.'))
    }, 90000)
  })
}
