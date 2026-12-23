import { useEffect, useMemo, useState } from 'react'
import {
    createUserWithEmailAndPassword,
    onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '../firebase'
import { AuthContext } from './auth'

async function saveUserProfile(user, extra = {}) {
  if (!user) return

  await setDoc(doc(db, 'users', user.uid), {
    uid: user.uid,
    email: user.email,
    displayName: user.displayName || extra.displayName || '',
    lastLoginAt: serverTimestamp(),
    ...extra,
  }, { merge: true })
}

async function fetchVenueId(uid) {
  const snap = await getDoc(doc(db, 'users', uid ))
  return snap.exists() ? snap.data().venueId || null : null
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [venueId, setVenueId] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser)

      if (firebaseUser) {
        try {
          await saveUserProfile(firebaseUser)
          setVenueId(await fetchVenueId(firebaseUser.uid ))
        } catch (err) {
          console.error('Could not update user profile document', err)
          setVenueId(null)
        }
      } else{
        setVenueId(null)
      }
      setLoading(false)
    })

    return unsubscribe
  }, [])

  const value = useMemo(() => ({
    user,
    venueId,
    loading,
    login: async ({ email, password }) => {
      const credential = await signInWithEmailAndPassword(auth, email, password)
      await saveUserProfile(credential.user)
      setVenueId(await fetchVenueId(credential.user.uid))
      return credential.user
    },
    register: async ({ name, email, password }) => {
      const credential = await createUserWithEmailAndPassword(auth, email, password)
      const displayName = name.trim()

      if (displayName) {
        await updateProfile(credential.user, { displayName })
      }

      await saveUserProfile(credential.user, {
        displayName,
        createdAt: serverTimestamp(),
        role: 'staff',
      })

      return credential.user
    },
    logout: () => signOut(auth),
    resetPassword: (email) => sendPasswordResetEmail(auth, email),
  }), [user, venueId, loading])

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}
