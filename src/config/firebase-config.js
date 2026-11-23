// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";
import { getDatabase } from "firebase/database";

// -----------------------
// User Firebase Config
// -----------------------
const firebaseConfig = {
  apiKey: "AIzaSyBxDYKQf_TD6GIXi-YlXyGq_BuAxFbc9Oo",
  authDomain: "cropguide-ab132.firebaseapp.com",
  databaseURL: "https://cropguide-ab132-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "cropguide-ab132",
  storageBucket: "cropguide-ab132.firebasestorage.app",
  messagingSenderId: "80256190604",
  appId: "1:80256190604:web:a2f2b675630be8f01a53a9",
  measurementId: "G-QLS9NS7K24"
};

// ✅ Initialize default app only if not already initialized
const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);
export const db = getFirestore(app);
export const analytics = getAnalytics(app);
export { app }; // ✅ Now exported safely
export const storage = getStorage(app); // after initializing app
export const realtimeDB = getDatabase(app);

export const auth_admin = auth;
export const db_admin = db;
export const analytics_admin = analytics;
export const app_admin = app;
