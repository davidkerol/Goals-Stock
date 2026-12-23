import { useCallback, useEffect, useState } from 'react'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../firebase'
import { useAuth } from '../contexts/auth'

const DEFAULT_SETTINGS = {
  venueName: 'VENUE STOCK',
  managerName: '',
  region: '',
  displayTitle: 'STOCKEROL',
  criticalDays: 7,
  warningDays: 30,
  eposVendor: 'custom',
  eposApiUrl: '',
  eposApiToken: '',
  lastEposSyncAt: null,
}

export function useVenueSettings() {
  const { venueId } = useAuth()
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async () => {
    if (!venueId) {
      setSettings(DEFAULT_SETTINGS)
      setLoading(false)
      return
    }

    try {
      setLoading(true)
      const snapshot = await getDoc(doc(db, 'venues', venueId, 'settings', 'venue'))

      if (snapshot.exists()) {
        setSettings({ ...DEFAULT_SETTINGS, ...snapshot.data() })
      } else {
        setSettings(DEFAULT_SETTINGS)
      }
      setError(null)
    } catch (err) {
      console.error('useVenueSettings load error:', err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }, [venueId])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      load()
    }, 0)

    return () => window.clearTimeout(timer)
  }, [load])

  const saveSettings = async (updates) => {
    if (!venueId) throw new Error('No venue assigned to this account yet')
    const next = { ...settings, ...updates }
    await setDoc(doc(db, 'venues', venueId, 'settings', 'venue'), {
      ...next,
      updatedAt: serverTimestamp(),
    }, { merge: true })
    setSettings(next)
  }

  return { settings, loading, error, saveSettings, reload: load }
}
