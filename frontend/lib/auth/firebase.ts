import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  GithubAuthProvider,
  signInWithPopup,
  setPersistence,
  browserLocalPersistence,
  type Auth,
} from "firebase/auth";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey:
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    "AIzaSyDDEV-om3SZXQO-bZUUFWZjsKxG_rhd6mw",
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    "invoicestudio-decb1.firebaseapp.com",
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "invoicestudio-decb1",
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    "invoicestudio-decb1.firebasestorage.app",
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "363066663444",
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
    "1:363066663444:web:3c0361ad97b6215bf67d01",
  measurementId:
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-NT9HT5CRBK",
};

// Initialize Firebase only once
export const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Export Firebase Auth for Google and GitHub authentication
export const firebaseAuth: Auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export const githubProvider = new GithubAuthProvider();

// Explicitly use local storage persistence to prevent missing initial state errors
if (typeof window !== "undefined") {
  setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {});
}

// Avoid initializing Analytics during server-side rendering
export let analytics: Analytics | null = null;
if (typeof window !== "undefined") {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      // Analytics unsupported or disabled in this client environment
    });
}

export async function signInWithGooglePopup(): Promise<string> {
  if (typeof window !== "undefined") {
    await setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {});
  }
  const result = await signInWithPopup(firebaseAuth, googleProvider);
  return result.user.getIdToken();
}

export async function signInWithGithubPopup(): Promise<string> {
  if (typeof window !== "undefined") {
    await setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {});
  }
  const result = await signInWithPopup(firebaseAuth, githubProvider);
  return result.user.getIdToken();
}
