import { initializeApp } from "firebase/app"
import { getAuth } from "firebase/auth"
import { getFirestore } from "firebase/firestore"

// Your Firebase project config — keep this as-is
const firebaseConfig = {
  apiKey: "AIzaSyDnRG2Lugb1kwmFVqKm1q5WLTSwWqKYfuI",
  authDomain: "stocksafe-1d397.firebaseapp.com",
  projectId: "stocksafe-1d397",
  storageBucket: "stocksafe-1d397.firebasestorage.app",
  messagingSenderId: "446466119038",
  appId: "1:446466119038:web:ddb6578657fe98eaf58f2f"
}

const app = initializeApp(firebaseConfig)

export const auth = getAuth(app)
export const db = getFirestore(app)
