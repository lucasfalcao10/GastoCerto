import { getApp, getApps, initializeApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, initializeFirestore, persistentLocalCache, persistentMultipleTabManager, type Firestore } from "firebase/firestore";
import { Platform } from "react-native";
import { firebaseConfig } from "@/lib/firebase-config";

let services: { auth: Auth; db: Firestore } | null | undefined;

/**
 * On the Cloudflare link the app serves Firebase's sign-in pages itself
 * (worker/index.ts). Then the login stays on the app's own domain, which
 * Safari, iPhones and in-app browsers require.
 */
export const authOnSameSite = typeof window !== "undefined" && window.location.hostname.endsWith(".workers.dev");


/** Firebase auth and database, or null when the project is not configured. */
export function getFirebase() {
  if (services !== undefined) return services;
  if (!firebaseConfig || typeof window === "undefined") return (services = null);
  const fresh = !getApps().length;
  const config = authOnSameSite ? { ...firebaseConfig, authDomain: window.location.host } : firebaseConfig;
  const app = fresh ? initializeApp(config) : getApp();
  // On the web, keep a copy in the browser so the list opens fast and works offline.
  const db = fresh && Platform.OS === "web" ? initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) }) : getFirestore(app);
  services = { auth: getAuth(app), db };
  return services;
}

export const cloudConfigured = firebaseConfig !== null;
