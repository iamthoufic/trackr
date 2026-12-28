/** Rename the platform here (and in index.html, for the title shown while loading). */
export const APP_NAME = 'Shortlist'

const env = import.meta.env
export const useEmulators = env.VITE_USE_EMULATORS === '1'

export const firebaseConfig = useEmulators
  ? { apiKey: 'demo', authDomain: 'localhost', projectId: 'demo-job-tracker', appId: 'demo' }
  : {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    }

/** Without Firebase keys the app still works, saving to this browser only. */
export const cloudEnabled = Boolean(firebaseConfig.apiKey && firebaseConfig.projectId)
