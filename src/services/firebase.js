// src/services/firebase.js
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithCredential } from "firebase/auth/web-extension";
import { getFirestore } from "firebase/firestore";

// Using Vite's env variables with fallback values to ensure clean builds
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || "AIzaSyFakeKeyPlaceholderForBuild",
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || "omnitoolkit-fake.firebaseapp.com",
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || "omnitoolkit-fake",
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || "omnitoolkit-fake.appspot.com",
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || "1234567890",
  appId: import.meta.env.VITE_FIREBASE_APP_ID || "1:1234567890:web:abcdef12345"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const googleProvider = new GoogleAuthProvider();

export const handleGoogleSignIn = async () => {
  const CLIENT_ID = "601661984756-v1bv141v7o8id065igvti3ec766733h5.apps.googleusercontent.com";
  const REDIRECT_URI = chrome.identity.getRedirectURL();

  const authUrl = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authUrl.searchParams.set("client_id", CLIENT_ID);
  authUrl.searchParams.set("response_type", "token");
  authUrl.searchParams.set("redirect_uri", REDIRECT_URI);
  authUrl.searchParams.set("scope", "email profile");
  authUrl.searchParams.set("prompt", "select_account"); // Forces Google account picker modal

  return new Promise((resolve, reject) => {
    if (typeof chrome !== "undefined" && chrome.identity && chrome.identity.launchWebAuthFlow) {
      chrome.identity.launchWebAuthFlow(
        { url: authUrl.toString(), interactive: true },
        async (redirectUrl) => {
          if (chrome.runtime.lastError || !redirectUrl) {
            console.error("Auth Flow Error:", chrome.runtime.lastError?.message);
            return reject(new Error(chrome.runtime.lastError?.message || "Authentication cancelled"));
          }

          try {
            // Extract access token from redirect URL hash
            const urlParams = new URLSearchParams(new URL(redirectUrl).hash.substring(1));
            const accessToken = urlParams.get("access_token");

            if (!accessToken) {
              return reject(new Error("No access token received from Google."));
            }

            const credential = GoogleAuthProvider.credential(null, accessToken);
            const result = await signInWithCredential(auth, credential);
            resolve(result.user);
          } catch (err) {
            console.error("Firebase Sign-In Error:", err);
            reject(err);
          }
        }
      );
    } else {
      reject(new Error("Chrome Identity API launchWebAuthFlow is unavailable in this environment."));
    }
  });
};

export { signInWithCredential, GoogleAuthProvider };
