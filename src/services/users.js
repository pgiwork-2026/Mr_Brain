// Users Service — Public profile updates & admin user management (Firestore + local preview fallback).

import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase.js';
import { isSupabaseConfigured, supabase } from './supabase.js';
import { updateCurrentSessionProfile } from './auth.js';

export function formatAgeGroupLabel(ageGroup) {
  const map = {
    '5-7': 'Age 5 to 7',
    '8-10': 'Age 8 to 10',
    '11-12': 'Age 11 to 12',
  };
  return map[ageGroup] || (ageGroup ? `Age ${ageGroup}` : 'Age 8 to 10');
}

/**
 * Update the signed-in user's profile fields (name, ageGroup, email, avatar id)
 * in Firestore `users/{uid}` and sync the active session.
 *
 * @param {string} uid
 * @param {{ name: string, ageGroup: string, email: string, avatar: string }} profileData
 */
export async function updateUserProfile(uid, profileData) {
  if (!uid) {
    throw new Error('User session not found.');
  }

  const clean = {
    name: String(profileData.name || '').trim(),
    ageGroup: String(profileData.ageGroup || '8-10').trim(),
    email: String(profileData.email || '').trim().toLowerCase(),
    avatar: String(profileData.avatar || 'default').trim(),
  };

  if (!clean.name || !clean.email) {
    throw new Error('Please enter both name and email.');
  }

  if (isSupabaseConfigured) {
    const { error } = await supabase
      .from('users')
      .update({
        name: clean.name,
        age_group: clean.ageGroup,
        email: clean.email,
        avatar: clean.avatar,
        updated_at: new Date().toISOString(),
      })
      .eq('id', uid);
    if (error) {
      throw error;
    }
  } else if (isFirebaseConfigured) {
    await setDoc(
      doc(db, 'users', uid),
      {
        ...clean,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  }

  updateCurrentSessionProfile(clean);
  return clean;
}

const LOCAL_DISABLED_KEY = 'mrbrain_disabled_users';

function getLocalDisabledMap() {
  try {
    const raw = localStorage.getItem(LOCAL_DISABLED_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function toEpochMs(value) {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  return 0;
}

/**
 * List all public users with their quiz count for the Admin Users screen.
 */
export async function listPublicUsersWithStats() {
  let users = [];
  let results = [];

  if (isSupabaseConfigured) {
    const [uRes, rRes] = await Promise.all([
      supabase.from('users').select('id, name, email, age_group, avatar, role, created_at').eq('role', 'public'),
      supabase.from('results').select('id, user_id, score, total, created_at'),
    ]);
    users = Array.isArray(uRes.data) ? uRes.data : [];
    results = Array.isArray(rRes.data) ? rRes.data : [];
  } else if (isFirebaseConfigured) {
    const { collection, getDocs } = await import('firebase/firestore');
    const [uSnap, rSnap] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'results')),
    ]);
    users = uSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((u) => u.role === 'public');
    results = rSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } else {
    users = [
      {
        id: 'preview-public-1',
        name: 'Aarav',
        email: 'aarav@mrbrain.app',
        age_group: '8-10',
        avatar: 'lion',
        role: 'public',
        created_at: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
    ];
    results = [
      { id: 'r1', user_id: 'preview-public-1', category: 'Alphabets', score: 9, total: 10, created_at: new Date().toISOString() },
    ];
  }

  const disabledMap = getLocalDisabledMap();
  const countByUser = new Map();
  results.forEach((r) => {
    const uid = r.user_id || r.userId;
    if (uid) countByUser.set(uid, (countByUser.get(uid) || 0) + 1);
  });

  return users
    .map((u) => {
      const uid = u.id || u.uid;
      const joinedMs = toEpochMs(u.created_at || u.createdAt) || Date.now();
      return {
        uid,
        name: u.name || 'Explorer',
        email: u.email || '',
        ageGroup: u.age_group || u.ageGroup || '8-10',
        avatar: u.avatar || 'default',
        joinedMs,
        joinedDate: new Date(joinedMs).toISOString().slice(0, 10),
        quizzesPlayed: countByUser.get(uid) || 0,
        disabled: Boolean(u.disabled ?? disabledMap[uid]),
      };
    })
    .sort((a, b) => b.joinedMs - a.joinedMs);
}

/**
 * Enable or disable a user account.
 */
export async function setUserDisabled(uid, disabled) {
  const flag = Boolean(disabled);
  const map = getLocalDisabledMap();
  map[uid] = flag;
  localStorage.setItem(LOCAL_DISABLED_KEY, JSON.stringify(map));

  if (isFirebaseConfigured) {
    await setDoc(doc(db, 'users', uid), { disabled: flag, updatedAt: serverTimestamp() }, { merge: true });
  }
  return flag;
}

/**
 * Fetch one user's profile, stats, and quiz history for User Detail.
 */
export async function getUserDetailWithHistory(uid) {
  const users = await listPublicUsersWithStats();
  const user = users.find((u) => u.uid === uid) || null;
  if (!user) return null;

  let history = [];
  if (isSupabaseConfigured) {
    const { data } = await supabase
      .from('results')
      .select('id, category, score, total, time_taken, created_at')
      .eq('user_id', uid)
      .order('created_at', { ascending: false });
    history = Array.isArray(data) ? data : [];
  } else if (isFirebaseConfigured) {
    const { collection, getDocs, query, where } = await import('firebase/firestore');
    const snap = await getDocs(query(collection(db, 'results'), where('userId', '==', uid)));
    history = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }

  const quizzesPlayed = history.length;
  const avgScore = quizzesPlayed
    ? Math.round(
        history.reduce((sum, r) => sum + ((Number(r.score) || 0) / (Number(r.total) || 10)) * 100, 0) /
          quizzesPlayed,
      )
    : 0;
  const bestScore = quizzesPlayed
    ? Math.max(...history.map((r) => Math.round(((Number(r.score) || 0) / (Number(r.total) || 10)) * 100)))
    : 0;

  return {
    user,
    stats: { quizzesPlayed, avgScore, bestScore },
    history,
  };
}
