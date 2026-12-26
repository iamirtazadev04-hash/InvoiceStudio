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
import { allowsAnalytics } from "./link-token";

const firebaseConfig = {
  apiKey:
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY ||
    "AIzaSyC_czxRjENIk6QF-5BGHjCGtqaTmXZF_Qk",
  authDomain:
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN ||
    "invoicestudio-b9ca9.firebaseapp.com",
  projectId:
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "invoicestudio-b9ca9",
  storageBucket:
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET ||
    "invoicestudio-b9ca9.firebasestorage.app",
  messagingSenderId:
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || "137212116937",
  appId:
    process.env.NEXT_PUBLIC_FIREBASE_APP_ID ||
    "1:137212116937:web:65216648bf26739cedb218",
  measurementId:
    process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID || "G-V11QWBZDVE",
};

// Initialize Firebase only once
export const app: FirebaseApp =
  getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Export Firebase Auth for Google and GitHub authentication
export const firebaseAuth: Auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });
googleProvider.addScope("openid");
googleProvider.addScope("email");
googleProvider.addScope("profile");

export const githubProvider = new GithubAuthProvider();
githubProvider.addScope("user:email");
githubProvider.setCustomParameters({ allow_signup: "true" });

// Explicitly use local storage persistence to prevent missing initial state errors
if (typeof window !== "undefined") {
  setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {});
}

// Avoid initializing Analytics during server-side rendering, or while the address can hold a link token
export let analytics: Analytics | null = null;
if (typeof window !== "undefined") {
  isSupported()
    .then((supported) => {
      if (supported && allowsAnalytics(window.location)) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      // Analytics unsupported or disabled in this client environment
    });
}

export async function signInWithGooglePopup(): Promise<{
  idToken: string;
  email: string | null;
  name: string | null;
  photoURL: string | null;
}> {
  if (typeof window !== "undefined") {
    await setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {});
  }
  const result = await signInWithPopup(firebaseAuth, googleProvider);
  return {
    idToken: await result.user.getIdToken(true),
    email: result.user.email,
    name: result.user.displayName,
    photoURL: result.user.photoURL,
  };
}

export async function signInWithGithubPopup(): Promise<string> {
  if (typeof window !== "undefined") {
    await setPersistence(firebaseAuth, browserLocalPersistence).catch(() => {});
  }
  const result = await signInWithPopup(firebaseAuth, githubProvider);
  return result.user.getIdToken(true);
}

export function formatFirebaseAuthError(error: unknown, fallback: string): string | null {
  const msg = error instanceof Error ? error.message : fallback;
  if (
    msg.includes("popup-closed-by-user") ||
    msg.includes("cancelled-popup-request")
  ) {
    return null;
  }
  if (msg.includes("account-exists-with-different-credential")) {
    return "This account already exists. Please sign in instead.";
  }
  if (msg.includes("unauthorized-domain")) {
    return "This domain is not authorized for OAuth sign-in. Please add it to Firebase Authorized Domains.";
  }
  if (msg.includes("operation-not-allowed")) {
    return "This sign-in provider is not enabled in Firebase Authentication yet.";
  }
  return msg;
}
