// src/components/DeliveryScanner.jsx
// Uses Google Gemini 1.5 Flash (free tier) — no credit card, no cost
// Free limits: 1,500 scans/day, 15/minute — far more than any bar needs

import { useState, useRef } from 'react'
import Tesseract from 'tesseract.js'
import { PRODUCT_CATEGORIES, getCategoryMeta } from '../lib/productOptions'

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${GEMINI_API_KEY}`

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload  = () => resolve(reader.result.split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function sanitiseMime(file) {
  // Gemini accepts jpeg, png, webp, heic, heif
  const map = { 'image/jpg': 'image/jpeg' }
  return map[file.type] || file.type || 'image/jpeg'
}

// ─── Local OCR fallback (tesseract) ──────────────────────────────────────────

async function localOcrAndParse(file) {
  // Preprocess image to improve OCR accuracy, then run Tesseract
  const pre = await preprocessImage(file)
  const { data } = await Tesseract.recognize(pre, 'eng', { tessedit_pageseg_mode: 3 })
  const text = data?.text || ''
  return parseOcrTextToItems(text)
}

function parseOcrTextToItems(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean)
  const items = []

  for (const line of lines) {
    // Extract all integers from the line
    const nums = Array.from(line.matchAll(/(\d+)/g), m => parseInt(m[1], 10))
    if (!nums.length) continue

    // Heuristic to pick the "QTY DELIVERED" value:
    // - If there are >=3 numbers, assume delivered is nums[nums.length - 3]
    // - Else if >=2, assume delivered is nums[nums.length - 2]
    // - Else use the last number
    let quantityNum
    if (nums.length >= 3) quantityNum = nums[nums.length - 3]
    else if (nums.length === 2) quantityNum = nums[nums.length - 2]
    else quantityNum = nums[nums.length - 1]

    const quantity = Math.max(1, Number(quantityNum) || 1)

    // Heuristic: remove trailing numeric blocks and common SKU prefixes from name
    const namePart = line.replace(/\s*\d+[\s\w\W]*$/, '').replace(/^[A-Z0-9\-]{1,15}\s*/, '').trim()
    const name = namePart || line

    items.push({ name: String(name).trim(), quantity: String(quantity), category: 'other', expiryDate: '' })
  }

  return items
}

// ─── Image preprocessing ───────────────────────────────────────────────────

async function preprocessImage(file) {
  // Load image into bitmap
  const imgBitmap = await createImageBitmap(file)
  const maxWidth = 1600
  const scale = Math.min(1, maxWidth / imgBitmap.width) || 1
  const w = Math.max(800, Math.round(imgBitmap.width * scale))
  const h = Math.round(imgBitmap.height * (w / imgBitmap.width))

  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.drawImage(imgBitmap, 0, 0, w, h)

  // Get image data and apply grayscale + contrast boost
  const imageData = ctx.getImageData(0, 0, w, h)
  const data = imageData.data
  // Contrast settings
  const contrast = 1.2 // slightly increase contrast
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2]
    // Grayscale luminance
    let l = 0.299 * r + 0.587 * g + 0.114 * b
    // Apply simple contrast
    l = ((l - 128) * contrast) + 128
    l = Math.max(0, Math.min(255, l))
    data[i] = data[i + 1] = data[i + 2] = l
  }
  ctx.putImageData(imageData, 0, 0)

  // Return a Blob usable by Tesseract
  return await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'))
}

// ─── Gemini Vision call ───────────────────────────────────────────────────────

async function scanWithGemini(base64, mimeType) {
  if (!GEMINI_API_KEY) {
    throw new Error('VITE_GEMINI_API_KEY is missing — see setup instructions.')
  }

  const prompt = `This is a delivery or inventory sheet for a bar or pub.
Your job: extract every product row from it.

Return ONLY a valid JSON array, no markdown, no explanation:
[
  { "name": "Stella Artois Lager", "quantity": 10, "category": "beer" },
  { "name": "Pinot Grigio", "quantity": 6, "category": "wine" }
]

Rules:
- name: the product name exactly as printed
- quantity: prefer "QTY DELIVERED" column; fall back to "QTY ORDERED". Must be a positive integer. Use 1 if unclear.
- category: pick the closest from — beer, wine, spirits, soft-drinks, food, cleaning, other
- Skip header rows, totals, grand totals, blank lines, signatures and dates
- Include every individual product line, even if partially legible

Return only the JSON array — nothing else.`

  const body = {
    contents: [
      {
        parts: [
          { inline_data: { mime_type: mimeType, data: base64 } },
          { text: prompt },
        ],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      maxOutputTokens: 2048,
    },
  }

  // Retry logic for rate limiting
  let retries = 0
  const maxRetries = 3
  let lastError

  while (retries < maxRetries) {
    const res = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })

    if (res.ok) {
      const data = await res.json()
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || ''
      const clean = text.replace(/```json|```/g, '').trim()

      let parsed
      try { parsed = JSON.parse(clean) }
      catch { throw new Error('Gemini returned an unexpected format. Try a clearer photo.') }

      if (!Array.isArray(parsed)) throw new Error('Unexpected response shape from Gemini.')

      const validCategories = new Set(PRODUCT_CATEGORIES.map(c => c.value))

      return parsed
        .map(item => ({
          name:       String(item.name || '').trim(),
          quantity:   String(Math.max(1, Math.round(Number(item.quantity) || 1))),
          category:   validCategories.has(item.category) ? item.category : 'other',
          expiryDate: '',
        }))
        .filter(item => item.name.length > 1)
    }

    const err = await res.json().catch(() => ({}))
    const msg = err?.error?.message || `Gemini API error ${res.status}`
    lastError = msg

    if (res.status === 429) {
      retries++
      if (retries < maxRetries) {
        const waitTime = Math.pow(2, retries) * 10000 // 20s, 40s, 80s
        console.log(`Rate limited. Retrying in ${waitTime / 1000}s...`)
        await new Promise(resolve => setTimeout(resolve, waitTime))
        continue
      }
    }

    // Non-429 errors or max retries reached
    if (res.status === 400) throw new Error('Invalid request — try a clearer photo.')
    if (res.status === 403) throw new Error('API key is invalid. Check VITE_GEMINI_API_KEY in your .env file.')
    throw new Error(msg)
  }

  throw new Error('Rate limit exceeded. Try again in a few minutes.')
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function DeliveryScanner({ addProduct, showToast }) {
  const [items,         setItems]         = useState([])
  const [currentIndex,  setCurrentIndex]  = useState(0)
  const [status,        setStatus]        = useState(null)
  const [error,         setError]         = useState('')
  const [processing,    setProcessing]    = useState(false)
  const [previewUrl,    setPreviewUrl]    = useState(null)

  const fileInputRef   = useRef(null)
  const cameraInputRef = useRef(null)

  // ── Item editing ────────────────────────────────────────────────────────────

  const updateItem = (i, field, value) =>
    setItems(prev => prev.map((item, idx) => idx === i ? { ...item, [field]: value } : item))

  const clearAll = () => {
    setItems([]); setCurrentIndex(0)
    setStatus(null); setError(''); setPreviewUrl(null)
  }

  // ── Scan ────────────────────────────────────────────────────────────────────

  const processFile = async (file) => {
    if (!file) return
    setError(''); setItems([]); setCurrentIndex(0)
    setPreviewUrl(URL.createObjectURL(file))
    setProcessing(true)
    setStatus('Sending to Gemini…')

    try {
      const base64   = await fileToBase64(file)
      const mimeType = sanitiseMime(file)
      setStatus('Reading delivery sheet…')
      let scanned

      try {
        scanned = await scanWithGemini(base64, mimeType)
      } catch (err) {
        // If Gemini fails due to quota/model/rate-limit, fallback to local OCR
        const msg = String(err?.message || '')
        const shouldFallback = /rate limit|quota|model|not found|exceed|exceeded|API key|invalid/i.test(msg)
        if (shouldFallback) {
          setStatus('Gemini unavailable — using local OCR fallback')
          scanned = await localOcrAndParse(file)
        } else {
          throw err
        }
      }

      if (!scanned || !scanned.length) {
        setStatus(null)
        setError('No products detected. Try a clearer, well-lit photo taken straight-on.')
        return
      }

      setItems(scanned)
      setCurrentIndex(0)
      setStatus(
        `Found ${scanned.length} product${scanned.length !== 1 ? 's' : ''}. ` +
        `Add expiry dates then save each batch.`
      )
    } catch (err) {
      console.error('Scan error:', err)
      setError(err.message || 'Scan failed — please try again.')
      setStatus(null)
    } finally {
      setProcessing(false)
    }
  }

  const handleInput = (e) => { processFile(e.target.files?.[0]); e.target.value = '' }

  // ── Save ────────────────────────────────────────────────────────────────────

  const saveOne = async (index) => {
    const item = items[index]
    if (!item.name.trim())          return setError('Product name is required.')
    if (!item.expiryDate)           return setError('Please add an expiry date before saving.')
    if (Number(item.quantity) <= 0) return setError('Quantity must be greater than 0.')

    setProcessing(true); setError('')
    try {
      await addProduct({ name: item.name, category: item.category, quantity: item.quantity, expiryDate: item.expiryDate })
      showToast?.(`✅ Added ${item.name}`)
      const next = items.filter((_, i) => i !== index)
      setItems(next)
      setCurrentIndex(i => Math.min(i, Math.max(0, next.length - 1)))
      if (!next.length) { setStatus('All items saved! Ready to scan another sheet.'); setPreviewUrl(null) }
    } catch {
      setError('Failed to save — please try again.')
    } finally {
      setProcessing(false)
    }
  }

  const saveAll = async () => {
    const bad = items.filter(i => !i.expiryDate || !i.name.trim() || Number(i.quantity) <= 0)
    if (bad.length) return setError(`${bad.length} item${bad.length > 1 ? 's' : ''} still need expiry dates.`)

    setProcessing(true); setError('')
    try {
      for (const item of items) {
        await addProduct({ name: item.name, category: item.category, quantity: item.quantity, expiryDate: item.expiryDate })
      }
      showToast?.(`✅ Saved all ${items.length} items`)
      clearAll(); setStatus('All done!')
    } catch {
      setError('Some items failed to save. Try saving one at a time.')
    } finally {
      setProcessing(false)
    }
  }

  // ── Derived ─────────────────────────────────────────────────────────────────

  const allReady    = items.length > 0 && items.every(i => i.expiryDate && i.name.trim() && Number(i.quantity) > 0)
  const currentItem = items[currentIndex]

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="scan-upload-card animate-fade-up">

      {/* Header */}
      <div className="section-head">
        <div>
          <h3>📷 Scan delivery sheet</h3>
          <p>Take a photo of any delivery sheet — Gemini AI reads it and fills in all the products automatically.</p>
        </div>
      </div>

      {/* Controls */}
      <div className="scan-upload-controls">
        <button className="btn btn-amber btn-sm" type="button"
          onClick={() => cameraInputRef.current?.click()} disabled={processing}>
          📷 Camera
        </button>
        <button className="btn btn-ghost btn-sm" type="button"
          onClick={() => fileInputRef.current?.click()} disabled={processing}>
          📁 Upload photo
        </button>
        {(items.length > 0 || previewUrl) && (
          <button className="btn btn-danger btn-sm" type="button"
            onClick={clearAll} disabled={processing}>
            Clear
          </button>
        )}
      </div>

      {/* Hidden inputs */}
      <input ref={cameraInputRef} type="file" accept="image/*" capture="environment"
        onChange={handleInput} style={{ display: 'none' }} />
      <input ref={fileInputRef}   type="file" accept="image/*"
        onChange={handleInput} style={{ display: 'none' }} />

      {/* Missing API key warning */}
      {!GEMINI_API_KEY && (
        <div className="error-note">
          ⚠️ Add <code>VITE_GEMINI_API_KEY</code> to your <code>.env</code> file, then restart the dev server.
          Get a free key at <strong>aistudio.google.com</strong>.
        </div>
      )}

      {/* Status bar */}
      {(status || processing) && (
        <div className="scan-upload-status">
          {processing && <div className="spinner" style={{ width: 16, height: 16, borderTopColor: 'var(--amber)' }} />}
          {status && <span>{status}</span>}
        </div>
      )}

      {/* Error */}
      {error && <div className="error-note">{error}</div>}

      {/* Image preview (while scanning / no results yet) */}
      {previewUrl && !items.length && (
        <div style={{ margin: '10px 0' }}>
          <img src={previewUrl} alt="Sheet preview"
            style={{ maxHeight: 130, maxWidth: '100%', borderRadius: 'var(--r-md)',
                     border: '1px solid var(--border)', objectFit: 'contain' }} />
        </div>
      )}

      {/* Idle hint */}
      {!items.length && !processing && !status && GEMINI_API_KEY && (
        <div className="scan-upload-hint">
          💡 Works with any supplier's sheet. For best results: flat on a table, good light, camera directly above.
        </div>
      )}

      {/* ── Review items ── */}
      {items.length > 0 && currentItem && (
        <div className="scan-upload-items">

          {/* Navigation */}
          <div className="scan-review-head">
            <div>
              <strong>Item {currentIndex + 1} of {items.length}</strong>
              <span className="scan-item-name-preview">{currentItem.name}</span>
            </div>
            <div className="scan-review-nav">
              <button className="btn btn-ghost btn-sm" type="button"
                onClick={() => setCurrentIndex(i => Math.max(0, i - 1))}
                disabled={processing || currentIndex === 0}>← Prev</button>
              <button className="btn btn-ghost btn-sm" type="button"
                onClick={() => setCurrentIndex(i => Math.min(items.length - 1, i + 1))}
                disabled={processing || currentIndex >= items.length - 1}>Next →</button>
            </div>
          </div>

          {/* Current item form */}
          <div className="scan-upload-item active">
            <div className="form-row">
              <div className="form-field">
                <label className="form-label">Product Name</label>
                <input className="form-input" value={currentItem.name}
                  onChange={e => updateItem(currentIndex, 'name', e.target.value)} />
              </div>
              <div className="form-field">
                <label className="form-label">Quantity</label>
                <input className="form-input" type="number" min="1" value={currentItem.quantity}
                  onChange={e => updateItem(currentIndex, 'quantity', e.target.value)} />
              </div>
            </div>

            <div className="form-row">
              <div className="form-field">
                <label className="form-label">Category</label>
                <select className="form-input" value={currentItem.category}
                  onChange={e => updateItem(currentIndex, 'category', e.target.value)}>
                  {PRODUCT_CATEGORIES.map(c => (
                    <option key={c.value} value={c.value}>{c.icon} {c.label}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label className="form-label">
                  Expiry Date <span style={{ color: 'var(--red)' }}>*</span>
                </label>
                <input className="form-input" type="date" value={currentItem.expiryDate}
                  onChange={e => updateItem(currentIndex, 'expiryDate', e.target.value)} />
              </div>
            </div>

            <div className="scan-upload-actions">
              <span style={{ fontSize: '0.8rem', color: 'var(--text-3)' }}>
                {getCategoryMeta(currentItem.category).icon} {getCategoryMeta(currentItem.category).label}
              </span>
              <button className="btn btn-amber btn-sm" type="button"
                onClick={() => saveOne(currentIndex)} disabled={processing}>
                Save & next →
              </button>
            </div>
          </div>

          {/* Queue pills — click any to jump to it */}
          <div className="scan-queue">
            {items.map((item, i) => (
              <button key={i} type="button"
                className={[
                  'scan-queue-item',
                  i === currentIndex ? 'active' : '',
                  item.expiryDate    ? 'done'   : '',
                ].join(' ')}
                onClick={() => setCurrentIndex(i)}>
                <span>{i + 1}</span>
                <strong>{item.name}</strong>
                <small>{item.expiryDate ? '✓' : 'needs date'}</small>
              </button>
            ))}
          </div>

          {/* Save all footer */}
          <div className="scan-upload-footer">
            <span style={{ fontSize: '0.75rem', color: 'var(--text-3)', fontFamily: 'var(--font-mono)' }}>
              {items.filter(i => i.expiryDate).length}/{items.length} have expiry dates
            </span>
            <button className="btn btn-ghost btn-sm" type="button"
              onClick={saveAll}
              disabled={processing || !allReady}
              title={allReady ? `Save all ${items.length} items` : 'All items need expiry dates first'}>
              💾 Save all {items.length} at once
            </button>
          </div>
        </div>
      )}
    </div>
  )
}