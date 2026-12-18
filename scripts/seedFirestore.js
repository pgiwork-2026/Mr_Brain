// Firestore Seed Script for Mr.Brain (`categories` and `questions` collections)
// ================================================================================
// Seeds 6 categories (Alphabets, Numbers, Animals, Colours, Shapes, General Knowledge)
// and 10 sample questions per category (60 questions total).
//
// Usage:
//   node scripts/seedFirestore.js --dry-run          # Verify dataset locally without Firebase keys
//   node scripts/seedFirestore.js                    # Seed Firestore (uses .env or src/services/firebase.js)
//
// Optional environment variables if Firestore rules require signed-in admin credentials:
//   SEED_ADMIN_EMAIL=... SEED_ADMIN_PASSWORD=... node scripts/seedFirestore.js

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getFirestore, serverTimestamp, writeBatch } from 'firebase/firestore';
import { SEED_CATEGORIES, SEED_QUESTIONS } from '../src/data/seedData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

function loadEnvFile() {
  const envPath = path.join(rootDir, '.env');
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

function readConfigFromFirebaseJs() {
  const filePath = path.join(rootDir, 'src', 'services', 'firebase.js');
  if (!fs.existsSync(filePath)) return {};
  const source = fs.readFileSync(filePath, 'utf8');
  const keys = ['apiKey', 'authDomain', 'projectId', 'storageBucket', 'messagingSenderId', 'appId'];
  const parsed = {};
  for (const key of keys) {
    const match = source.match(new RegExp(`${key}:[^'"]*['"]([^'"]+)['"]`));
    if (match && !match[1].startsWith('PASTE_YOUR_')) {
      parsed[key] = match[1];
    }
  }
  return parsed;
}

function resolveFirebaseConfig() {
  loadEnvFile();
  const fromFile = readConfigFromFirebaseJs();
  return {
    apiKey: process.env.VITE_FIREBASE_API_KEY || fromFile.apiKey || '',
    authDomain: process.env.VITE_FIREBASE_AUTH_DOMAIN || fromFile.authDomain || '',
    projectId: process.env.VITE_FIREBASE_PROJECT_ID || fromFile.projectId || '',
    storageBucket: process.env.VITE_FIREBASE_STORAGE_BUCKET || fromFile.storageBucket || '',
    messagingSenderId: process.env.VITE_FIREBASE_MESSAGING_SENDER_ID || fromFile.messagingSenderId || '',
    appId: process.env.VITE_FIREBASE_APP_ID || fromFile.appId || '',
  };
}

function validateSeedDataset() {
  const byCategory = new Map();
  for (const cat of SEED_CATEGORIES) {
    byCategory.set(cat.id, []);
  }
  for (const q of SEED_QUESTIONS) {
    if (!byCategory.has(q.categoryId)) {
      throw new Error(`Unknown categoryId "${q.categoryId}" on question ${q.id}`);
    }
    if (!Array.isArray(q.options) || q.options.length !== 4) {
      throw new Error(`Question ${q.id} must have exactly 4 options`);
    }
    if (!q.options.includes(q.correctOption)) {
      throw new Error(`Question ${q.id} correctOption "${q.correctOption}" is not in options`);
    }
    if (q.imageUrl) {
      const assetPath = path.join(rootDir, 'public', q.imageUrl);
      if (!fs.existsSync(assetPath)) {
        throw new Error(`Missing local question asset "${assetPath}" for ${q.id}`);
      }
    }
    byCategory.get(q.categoryId).push(q);
  }
  for (const [catId, list] of byCategory.entries()) {
    if (list.length !== 10) {
      throw new Error(`Category "${catId}" expected 10 questions, found ${list.length}`);
    }
  }
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');
  validateSeedDataset();

  if (isDryRun) {
    console.log(
      `[dry-run] Validated ${SEED_CATEGORIES.length} categories and ${SEED_QUESTIONS.length} questions (10 per category).`,
    );
    return;
  }

  const config = resolveFirebaseConfig();
  if (!config.apiKey || !config.projectId) {
    console.error(
      'Firebase configuration is missing. Paste your keys in src/services/firebase.js or .env (VITE_FIREBASE_*), then re-run `node scripts/seedFirestore.js`.',
    );
    process.exitCode = 1;
    return;
  }

  const app = initializeApp(config);
  const db = getFirestore(app);

  if (process.env.SEED_ADMIN_EMAIL && process.env.SEED_ADMIN_PASSWORD) {
    const auth = getAuth(app);
    await signInWithEmailAndPassword(
      auth,
      process.env.SEED_ADMIN_EMAIL,
      process.env.SEED_ADMIN_PASSWORD,
    );
  }

  const batch = writeBatch(db);

  for (const category of SEED_CATEGORIES) {
    const ref = doc(db, 'categories', category.id);
    batch.set(ref, {
      ...category,
      updatedAt: serverTimestamp(),
    });
  }

  for (const question of SEED_QUESTIONS) {
    const ref = doc(db, 'questions', question.id);
    batch.set(ref, {
      ...question,
      updatedAt: serverTimestamp(),
    });
  }

  await batch.commit();
  console.log(
    `Successfully seeded ${SEED_CATEGORIES.length} categories and ${SEED_QUESTIONS.length} questions into Firestore project "${config.projectId}".`,
  );
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
