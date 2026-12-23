// scripts/migrate-to-venue.mjs
import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { readFileSync } from 'fs'

const VENUE_ID = 'main-venue'

const serviceAccount = JSON.parse(readFileSync('./service-account.json', 'utf8'))
initializeApp({ credential: cert(serviceAccount) })
const db = getFirestore()

async function migrate() {
  const productsSnap = await db.collection('products').get()
  console.log(`Found ${productsSnap.size} products to migrate...`)

  for (const productDoc of productsSnap.docs) {
    const newProductRef = db.doc(`venues/${VENUE_ID}/products/${productDoc.id}`)
    await newProductRef.set(productDoc.data())

    const batchesSnap = await productDoc.ref.collection('batches').get()
    for (const batchDoc of batchesSnap.docs) {
      await newProductRef.collection('batches').doc(batchDoc.id).set(batchDoc.data())
    }
    console.log(`  Migrated "${productDoc.id}" with ${batchesSnap.size} batch(es)`)
  }

  const settingsDoc = await db.doc('settings/venue').get()
  if (settingsDoc.exists) {
    await db.doc(`venues/${VENUE_ID}/settings/venue`).set(settingsDoc.data())
    console.log('Migrated venue settings')
  }

  console.log('Done. Old data left in place — verify the app works, then delete it manually.')
}

migrate().catch(console.error)