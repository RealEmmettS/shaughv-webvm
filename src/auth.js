import { GithubAuthProvider, signInWithPopup } from 'firebase/auth'
const button = document.getElementById('login'),
  message = document.getElementById('result')
if (import.meta.env.VITE_FIREBASE_CONFIG) {
  import('./sync').then(({ auth }) => {
    button.disabled = false
    button.onclick = async () => {
      button.disabled = true
      try {
        await signInWithPopup(auth, new GithubAuthProvider())
        message.textContent = 'Signed in. Return to ShaughVM.'
        button.hidden = true
        window.close()
      } catch {
        message.textContent = 'GitHub sign-in did not finish. Try again or return to ShaughVM.'
        button.disabled = false
      }
    }
  })
} else message.textContent = 'Account sync is unavailable. You can still use the full course as a guest.'
