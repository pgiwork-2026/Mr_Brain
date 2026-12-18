// Firebase Configuration Placeholder for Mr.Brain
// =================================================
// WHERE TO PASTE YOUR FIREBASE KEYS:
// 1. Open the Firebase Console (https://console.firebase.google.com/).
// 2. Select your Mr.Brain project (or create a new project).
// 3. Go to Project Settings -> General -> Your apps -> Add Web App (</>).
// 4. Copy the `firebaseConfig` object and paste your values below,
//    OR define matching VITE_FIREBASE_* keys in a local `.env` file.
// 5. In Firebase Authentication, enable the "Email/Password" sign-in provider.
// 6. In Cloud Firestore, create a `users` collection where each document
//    contains `role: "public"` or `role: "admin"` (and for public users,
//    collect only `name`, `email`, and `ageGroup`).

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  // Paste your Firebase Web API Key here
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'PASTE_YOUR_API_KEY_HERE',
  // Paste your Firebase Auth Domain here (e.g. your-project-id.firebaseapp.com)
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'PASTE_YOUR_AUTH_DOMAIN_HERE',
  // Paste your Firebase Project ID here
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'PASTE_YOUR_PROJECT_ID_HERE',
  // Paste your Firebase Storage Bucket here (e.g. your-project-id.firebasestorage.app)
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'PASTE_YOUR_STORAGE_BUCKET_HERE',
  // Paste your Firebase Messaging Sender ID here
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || 'PASTE_YOUR_MESSAGING_SENDER_ID_HERE',
  // Paste your Firebase App ID here
  appId: import.meta.env.VITE_FIREBASE_APP_ID || 'PASTE_YOUR_APP_ID_HERE',
};

export const isFirebaseConfigured = !Object.values(firebaseConfig).some(
  (value) => typeof value === 'string' && value.startsWith('PASTE_YOUR_'),
);

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
