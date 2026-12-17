import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from "firebase/firestore";
import { Platform } from "react-native";
import { firebaseConfig } from "@/lib/firebase-config";

let services: { auth: Auth; db: Firestore } | null | undefined;

/** Firebase auth and database, or null when the project is not configured. */
export function getFirebase() {
  if (services !== undefined) return services;
  if (!firebaseConfig || typeof window === "undefined") return (services = null);
  const fresh = !getApps().length;
  const app = fresh ? initializeApp(firebaseConfig) : getApp();
  // On the web, keep a copy in the browser so the list opens fast and works offline.
  const db = fresh && Platform.OS === "web" ? initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }) : getFirestore(app);
  services = { auth: getAuth(app), db };
  return services;
}

export const cloudConfigured = firebaseConfig !== null;
