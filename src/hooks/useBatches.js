// hooks/useBatches.js
import { useEffect, useState, useCallback } from "react"
import {
  collection, getDocs, deleteDoc, doc,
  updateDoc, serverTimestamp, setDoc, addDoc
} from "firebase/firestore"
import { db } from "../firebase"
import { fetchEposSales } from "../services/epos"
import { useAuth } from "../contexts/auth"

function calcDaysLeft(expiryDateStr) {
  const expiry = new Date(expiryDateStr)
  expiry.setHours(0, 0, 0, 0)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.ceil((expiry - today) / (1000 * 60 * 60 * 24))
}

export function useBatches() {
  const { venueId } = useAuth()
  const [batches, setBatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error,   setError]   = useState(null)

  const load = useCallback(async () => {
    if (!venueId) {
      setBatches([])
      setLoading(false)
      return
    }
    try {
      setLoading(true)
      const productsSnap = await getDocs(collection(db, "venues", venueId, "products"))

      const grouped = []

      for (const productDoc of productsSnap.docs) {
        const product    = productDoc.data()
        const batchesSnap = await getDocs(
          collection(db, "venues", venueId, "products", productDoc.id, "batches")
        )

        const batchList = []
        const category = product.category || "other"
        const minStock = Number(product.minStock || 0)
        const costPerUnit = Number(product.costPerUnit || 0)
        batchesSnap.forEach((batchDoc) => {
          const b = batchDoc.data()
          const quantity = Number(b.quantity || 0)
          batchList.push({
            id:         batchDoc.id,
            batchKey:   `${productDoc.id}-${batchDoc.id}`,
            productId:  productDoc.id,
            productName: product.name,
            category,
            minStock,
            costPerUnit,
            quantity,
            batchValue: quantity * costPerUnit,
            expiryDate: b.expiryDate,
            daysLeft:   calcDaysLeft(b.expiryDate),
            status:     b.status || "active",
            createdAt:  b.createdAt,
          })
        })

        const activeQuantity = batchList
          .filter((batch) => batch.status === "active")
          .reduce((sum, batch) => sum + Number(batch.quantity || 0), 0)
        const isLowStock = minStock > 0 && activeQuantity <= minStock

        batchList.forEach((batch) => {
          batch.productActiveQuantity = activeQuantity
          batch.isLowStock = isLowStock
        })

        // Sort batches within product: soonest first
        batchList.sort((a, b) => a.daysLeft - b.daysLeft)

        grouped.push({
          productId: productDoc.id,
          name:      product.name,
          category,
          minStock,
          costPerUnit,
          activeQuantity,
          isLowStock,
          batches:   batchList,
        })
      }

      // Sort products by their soonest expiring batch
      grouped.sort((a, b) => {
        const aMin = a.batches.length ? a.batches[0].daysLeft : 9999
        const bMin = b.batches.length ? b.batches[0].daysLeft : 9999
        return aMin - bMin
      })

      setBatches(grouped)
      setError(null)
    } catch (err) {
      console.error("useBatches load error:", err)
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

  // ── FLAT list helper (for Alerts page) ──────────────────────────────────
  const flatBatches = batches.flatMap(p => p.batches)

  // ── DELETE batch ─────────────────────────────────────────────────────────
  const deleteBatch = async (productId, batchId) => {
    await deleteDoc(doc(db, "venues", venueId, "products", productId, "batches", batchId))
    await load()
  }

  // ── MARK batch status (used / thrown) ───────────────────────────────────
  const markBatch = async (productId, batchId, status) => {
    await updateDoc(
      doc(db, "venues", venueId, "products", productId, "batches", batchId),
      { status }
    )
    await load()
  }

  // ── EDIT batch ──────────────────────────────────────────────────────────
  const editBatch = async (productId, batchId, updates) => {
    await updateDoc(
      doc(db, "venues", venueId, "products", productId, "batches", batchId),
      { ...updates, updatedAt: serverTimestamp() }
    )
    await load()
  }

  const normalizeKey = (value) => String(value || '').trim().toLowerCase()

  const deductStock = async (productId, quantity) => {
    const amount = Number(quantity)
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error('Invalid sale quantity')
    }

    const productRef = doc(db, "venues", venueId, "products", productId)
    const batchesSnap = await getDocs(collection(productRef, "batches"))
    const activeBatches = []

    batchesSnap.forEach((batchDoc) => {
      const batch = batchDoc.data()
      const quantityValue = Number(batch.quantity || 0)
      if (batch.status === 'active' && quantityValue > 0) {
        activeBatches.push({
          id: batchDoc.id,
          quantity: quantityValue,
          expiryDate: batch.expiryDate,
        })
      }
    })

    activeBatches.sort((a, b) => {
      const aDate = new Date(a.expiryDate || 0)
      const bDate = new Date(b.expiryDate || 0)
      return aDate - bDate
    })

    let remaining = amount
    for (const batch of activeBatches) {
      if (remaining <= 0) break
      const deduct = Math.min(batch.quantity, remaining)
      const updatedQuantity = batch.quantity - deduct
      await updateDoc(
        doc(productRef, "batches", batch.id),
        {
          quantity: updatedQuantity,
          status: updatedQuantity <= 0 ? 'used' : 'active',
          updatedAt: serverTimestamp(),
        }
      )
      remaining -= deduct
    }

    if (remaining > 0) {
      throw new Error('Not enough active stock available to satisfy EPOS sale')
    }

    await load()
  }

  const deductStockByName = async (productName, quantity) => {
    const normalizedName = normalizeKey(productName)
    const product = batches.find((item) => normalizeKey(item.name) === normalizedName)
    if (!product) {
      throw new Error(`Product not found for EPOS sale: ${productName}`)
    }

    return deductStock(product.productId, quantity)
  }

  const syncEposSales = async ({ vendor = 'custom', apiUrl, apiToken, since } = {}) => {
    if (!apiUrl) {
      throw new Error('EPOS API URL is not configured')
    }

    const sales = await fetchEposSales(apiUrl, apiToken, vendor, since)
    const synced = []

    for (const sale of sales) {
      const productName = String(sale.productName || sale.name || sale.product || '').trim()
      const quantity = Number(sale.quantity ?? sale.qty ?? 0)
      if (!productName || !Number.isFinite(quantity) || quantity <= 0) continue

      try {
        await deductStockByName(productName, quantity)
        synced.push({ productName, quantity })
      } catch (err) {
        console.warn('EPOS sync skipped:', productName, err.message)
      }
    }

    return synced
  }

  // ── EDIT product details remembered by future batches ───────────────────
  const updateProduct = async (productId, updates) => {
    await updateDoc(doc(db, "venues", venueId, "products", productId), {
      name: updates.name.trim(),
      category: updates.category || "other",
      minStock: Number(updates.minStock || 0),
      costPerUnit: Number(updates.costPerUnit || 0),
      updatedAt: serverTimestamp(),
    })
    await load()
  }

  // ── ADD product + batch ──────────────────────────────────────────────────
  const addProduct = async ({ name, category, minStock, costPerUnit, quantity, expiryDate }) => {
    const cleanName  = name.trim().toLowerCase()
    if (cleanName.includes('/')){
      throw new Error('Product name cannot contain "/"')
    }
    const productRef = doc(db, "venues", venueId, "products", cleanName)

    await setDoc(productRef, {
      name:      name.trim(),
      category:  category || "other",
      minStock:  Number(minStock || 0),
      costPerUnit: Number(costPerUnit || 0),
      updatedAt: serverTimestamp(),
    }, { merge: true })

    await addDoc(collection(productRef, "batches"), {
      quantity:   Number(quantity),
      expiryDate: expiryDate,
      createdAt:  serverTimestamp(),
      status:     "active",
    })

    await load()
  }


  return {
    batches,       // grouped by product
    flatBatches,   // flat array of all batches
    loading,
    error,
    reload: load,
    deleteBatch,
    markBatch,
    editBatch,
    updateProduct,
    addProduct,
    deductStock,
    deductStockByName,
    syncEposSales,
  }
}
