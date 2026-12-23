import { useEffect, useState } from 'react'
import Toast from '../components/Toast'
import { useVenueSettings } from '../hooks/useVenueSettings'

export default function Settings() {
  const { settings, loading, error, saveSettings } = useVenueSettings()
  const [form, setForm] = useState(settings)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setForm(settings)
    }, 0)

    return () => window.clearTimeout(timer)
  }, [settings])

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (!form.criticalDays || !form.warningDays || form.warningDays <= form.criticalDays) {
      setToast({ msg: 'Warning threshold must be greater than critical threshold.', type: 'error' })
      setTimeout(() => setToast(null), 3000)
      return
    }

    setSaving(true)
    try {
      await saveSettings(form)
      setToast({ msg: 'Venue settings saved', type: 'success' })
    } catch (err) {
      console.error(err)
      setToast({ msg: 'Could not save venue settings', type: 'error' })
    } finally {
      setSaving(false)
      setTimeout(() => setToast(null), 3000)
    }
  }


  if (loading) return (
    <div style={{ padding: 40, display: 'flex', justifyContent: 'center' }}>
      <div className="spinner" />
    </div>
  )

  if (error) return (
    <div style={{ padding: 20, color: 'var(--red)', fontFamily: 'var(--font-mono)', fontSize: '0.85rem' }}>
      Firebase error: {error}
    </div>
  )

  return (
    <>
      <div className="page-hdr">
        <div className="page-hdr-left">
          <h1 className="page-title">Venue Settings</h1>
          <p className="page-subtitle">Brand the app for your venue and regional view</p>
        </div>
      </div>

      <div className="settings-grid">
        <form className="form-card animate-fade-up" onSubmit={handleSubmit}>
          <div className="form-card-title">Venue Details</div>
          <div className="form-card-sub">These details appear in the summary and sidebar</div>

          <div className="form-stack">
            <div className="form-field">
              <label className="form-label" htmlFor="venue-name">Venue Name</label>
              <input
                id="venue-name"
                className="form-input"
                value={form.venueName || ''}
                onChange={(event) => updateField('venueName', event.target.value)}
                placeholder="e.g. Goals Sheffield"
              />
            </div>

            <div className="form-field">
              <label className="form-label" htmlFor="display-title">Display Title</label>
              <input
                id="display-title"
                className="form-input"
                value={form.displayTitle || ''}
                onChange={(event) => updateField('displayTitle', event.target.value)}
                placeholder="GoalsStock"
              />
            </div>

            <div className="form-row">
              <div className="form-field">
                <label className="form-label" htmlFor="manager-name">Manager Name</label>
                <input
                  id="manager-name"
                  className="form-input"
                  value={form.managerName || ''}
                  onChange={(event) => updateField('managerName', event.target.value)}
                  placeholder="e.g. David"
                />
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="region">Region</label>
                <input
                  id="region"
                  className="form-input"
                  value={form.region || ''}
                  onChange={(event) => updateField('region', event.target.value)}
                  placeholder="e.g. North West"
                />
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label className="form-label" htmlFor="epos-vendor">EPOS Vendor</label>
                <select
                  id="epos-vendor"
                  className="form-input"
                  value={form.eposVendor || 'custom'}
                  onChange={(event) => updateField('eposVendor', event.target.value)}
                >
                  <option value="custom">Custom API</option>
                  <option value="square">Square</option>
                </select>
                <p className="form-hint">Select the EPOS vendor you are integrating with.</p>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="epos-api-url">EPOS API URL</label>
                <input
                  id="epos-api-url"
                  className="form-input"
                  value={form.eposApiUrl || ''}
                  onChange={(event) => updateField('eposApiUrl', event.target.value)}
                  placeholder="https://api.your-epos.local"
                />
                <p className="form-hint">Optional: sync sales from your EPOS system to deduct stock automatically.</p>
              </div>
              <div className="form-field">
                <label className="form-label" htmlFor="epos-api-token">EPOS API token</label>
                <input
                  id="epos-api-token"
                  className="form-input"
                  value={form.eposApiToken || ''}
                  onChange={(event) => updateField('eposApiToken', event.target.value)}
                  placeholder="Optional access token"
                />
                <p className="form-hint">Optional bearer token for your EPOS integration endpoint.</p>
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label className="form-label" htmlFor="critical-days">Critical threshold</label>
                <input
                  id="critical-days"
                  className="form-input"
                  type="number"
                  min="1"
                  value={form.criticalDays || ''}
                  onChange={(event) => updateField('criticalDays', event.target.value === '' ? '' : Number(event.target.value))}
                  placeholder="7"
                />
                <p className="form-hint">Stock with fewer days than this moves to critical.</p>
              </div>

              <div className="form-field">
                <label className="form-label" htmlFor="warning-days">Warning threshold</label>
                <input
                  id="warning-days"
                  className="form-input"
                  type="number"
                  min="2"
                  value={form.warningDays || ''}
                  onChange={(event) => updateField('warningDays', event.target.value === '' ? '' : Number(event.target.value))}
                  placeholder="30"
                />
                <p className="form-hint">Stock with fewer days than this moves to warning.</p>
              </div>
            </div>

            <button className="btn btn-amber btn-lg" type="submit" disabled={saving}>
              {saving ? <><span className="spinner spinner-sm" style={{ borderTopColor: '#000' }} /> Saving...</> : 'Save Venue Settings'}
            </button>
          </div>
        </form>

        <section className="venue-preview animate-fade-up">
          <div className="venue-preview-lockup">
            <div className="logo-icon-wrap">🍺</div>
            <div>
              <h2>{form.displayTitle || 'GoalsStock'}</h2>
              <p>{form.venueName || 'Your venue'}</p>
            </div>
          </div>
          <div className="venue-preview-meta">
            <span>Manager</span>
            <strong>{form.managerName || 'Not set'}</strong>
          </div>
          <div className="venue-preview-meta">
            <span>Region</span>
            <strong>{form.region || 'Not set'}</strong>
          </div>
        </section>

      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} />}
    </>
  )
}
