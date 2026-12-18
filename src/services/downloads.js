// Admin Dashboard & Downloads Service — Aggregates users, quiz results,
// active users (7d), downloads by platform, 30-day quiz trend, and recent activity.

import { collection, getDocs } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase.js';
import { isSupabaseConfigured, supabase } from './supabase.js';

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

function formatDayKey(ms) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatShortLabel(ms) {
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function buildLast30DaysSeries(results) {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const countsByDay = new Map();

  for (let i = 29; i >= 0; i -= 1) {
    const t = now - i * dayMs;
    countsByDay.set(formatDayKey(t), { label: formatShortLabel(t), count: 0 });
  }

  results.forEach((r) => {
    const ms = toEpochMs(r.created_at || r.createdAt || r.completedAt);
    if (!ms) return;
    const key = formatDayKey(ms);
    if (countsByDay.has(key)) {
      countsByDay.get(key).count += 1;
    }
  });

  return Array.from(countsByDay.values());
}

function computeMetrics({ users, results, downloads }) {
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;

  const activeUserIds = new Set();
  results.forEach((r) => {
    const ms = toEpochMs(r.created_at || r.createdAt || r.completedAt);
    if (ms >= sevenDaysAgo) {
      const uid = r.user_id || r.userId;
      if (uid) activeUserIds.add(uid);
    }
  });

  const downloadsByPlatform = { android: 0, ios: 0, web: 0 };
  downloads.forEach((d) => {
    const p = String(d.platform || '').toLowerCase();
    if (p === 'android') downloadsByPlatform.android += 1;
    else if (p === 'ios') downloadsByPlatform.ios += 1;
    else if (p === 'web') downloadsByPlatform.web += 1;
  });

  const totalDownloads =
    downloadsByPlatform.android + downloadsByPlatform.ios + downloadsByPlatform.web;

  const userNameById = new Map(
    users.map((u) => [u.id || u.uid, u.name || u.email || 'Explorer']),
  );

  const signupEvents = users.map((u) => ({
    type: 'signup',
    title: `${u.name || 'New User'} joined Mr.Brain`,
    subtitle: u.email || 'Public user',
    timestamp: toEpochMs(u.created_at || u.createdAt),
  }));

  const quizEvents = results.map((r) => {
    const uid = r.user_id || r.userId;
    const who = userNameById.get(uid) || 'Explorer';
    const cat = r.category || r.categoryName || 'Quiz';
    const score = r.score ?? 0;
    const total = r.total ?? 10;
    return {
      type: 'quiz',
      title: `${who} completed ${cat}`,
      subtitle: `Score: ${score}/${total}`,
      timestamp: toEpochMs(r.created_at || r.createdAt || r.completedAt),
    };
  });

  const recentActivity = [...signupEvents, ...quizEvents]
    .filter((e) => e.timestamp > 0)
    .sort((a, b) => b.timestamp - a.timestamp)
    .slice(0, 8);

  return {
    totalUsers: users.length,
    quizzesTaken: results.length,
    activeUsers7d: activeUserIds.size,
    totalDownloads,
    quizzesPerDay30d: buildLast30DaysSeries(results),
    downloadsByPlatform,
    recentActivity,
  };
}

/**
 * Fetch Overall Dashboard metrics from Supabase, Firestore, or local preview fallback.
 */
export async function getAdminDashboardMetrics() {
  if (isSupabaseConfigured) {
    const [usersRes, resultsRes] = await Promise.all([
      supabase.from('users').select('id, name, email, role, created_at'),
      supabase.from('results').select('id, user_id, category, score, total, created_at'),
    ]);

    const users = Array.isArray(usersRes.data) ? usersRes.data : [];
    const results = Array.isArray(resultsRes.data) ? resultsRes.data : [];
    const downloads = [];

    return computeMetrics({ users, results, downloads });
  }

  if (isFirebaseConfigured) {
    const [usersSnap, resultsSnap, downloadsSnap] = await Promise.all([
      getDocs(collection(db, 'users')),
      getDocs(collection(db, 'results')),
      getDocs(collection(db, 'downloads')).catch(() => ({ docs: [] })),
    ]);

    const users = usersSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const results = resultsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    const downloads = downloadsSnap.docs.map((d) => ({ id: d.id, ...d.data() }));

    return computeMetrics({ users, results, downloads });
  }

  // Local preview fallback
  return computeMetrics({
    users: [
      { id: 'preview-public-1', name: 'Aarav', email: 'aarav@mrbrain.app', createdAt: Date.now() - 86400000 * 2 },
      { id: 'preview-admin-1', name: 'Admin', email: 'admin@mrbrain.app', createdAt: Date.now() - 86400000 * 5 },
    ],
    results: [
      { id: 'r1', userId: 'preview-public-1', category: 'Alphabets', score: 9, total: 10, createdAt: Date.now() - 3600000 },
      { id: 'r2', userId: 'preview-public-1', category: 'Numbers', score: 8, total: 10, createdAt: Date.now() - 86400000 },
    ],
    downloads: [
      { platform: 'android' },
      { platform: 'android' },
      { platform: 'ios' },
      { platform: 'web' },
    ],
  });
}

const INSTALL_ID_KEY = 'mrbrain_install_id';
const LOCAL_INSTALLS_KEY = 'mrbrain_local_installs';

function detectPlatform() {
  try {
    const capPlatform = window?.Capacitor?.getPlatform?.();
    if (capPlatform === 'android' || capPlatform === 'ios') return capPlatform;
  } catch {
    // Ignore Capacitor detection errors
  }
  return 'web';
}

/**
 * On first launch on a device, record one anonymous install document
 * (`installId`, `platform`, `createdAt`) with no personal data.
 */
export async function trackFirstLaunchInstall() {
  if (localStorage.getItem(INSTALL_ID_KEY)) return;

  const installId =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `inst-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  const platform = detectPlatform();
  const createdAt = new Date().toISOString();

  localStorage.setItem(INSTALL_ID_KEY, installId);

  try {
    if (isFirebaseConfigured) {
      const { addDoc, serverTimestamp } = await import('firebase/firestore');
      await addDoc(collection(db, 'installs'), {
        installId,
        platform,
        createdAt: serverTimestamp(),
      });
      return;
    }
  } catch {
    // Fall through to local record
  }

  try {
    const raw = localStorage.getItem(LOCAL_INSTALLS_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.push({ installId, platform, createdAt });
    localStorage.setItem(LOCAL_INSTALLS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors
  }
}

function startOfDayMs(ms) {
  const d = new Date(ms);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function getWeekKey(ms) {
  const d = new Date(ms);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  const monday = new Date(d.setDate(diff));
  return formatDayKey(monday.getTime());
}

function getMonthKey(ms) {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Fetch install records and compute Total Downloads page metrics.
 */
export async function getDownloadsAnalytics() {
  let installs = [];

  if (isFirebaseConfigured) {
    try {
      const snap = await getDocs(collection(db, 'installs'));
      installs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    } catch {
      installs = [];
    }
  } else {
    try {
      const raw = localStorage.getItem(LOCAL_INSTALLS_KEY);
      installs = raw ? JSON.parse(raw) : [];
    } catch {
      installs = [];
    }
    if (installs.length === 0) {
      const now = Date.now();
      const day = 86400000;
      installs = [
        { platform: 'android', createdAt: now },
        { platform: 'android', createdAt: now - day },
        { platform: 'ios', createdAt: now - day },
        { platform: 'web', createdAt: now - day * 2 },
        { platform: 'android', createdAt: now - day * 4 },
        { platform: 'ios', createdAt: now - day * 8 },
        { platform: 'web', createdAt: now - day * 15 },
      ];
    }
  }

  const now = new Date();
  const todayStart = startOfDayMs(now.getTime());
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).getTime();

  let thisMonth = 0;
  let today = 0;
  const byPlatform = { android: 0, ios: 0, web: 0 };
  const dailyMap = new Map();
  const weeklyMap = new Map();
  const monthlyMap = new Map();

  installs.forEach((item) => {
    const ms = toEpochMs(item.createdAt || item.created_at) || Date.now();
    const p = String(item.platform || 'web').toLowerCase();
    const platform = p === 'android' || p === 'ios' ? p : 'web';

    byPlatform[platform] += 1;
    if (ms >= monthStart) thisMonth += 1;
    if (ms >= todayStart) today += 1;

    const dKey = formatDayKey(ms);
    if (!dailyMap.has(dKey)) {
      dailyMap.set(dKey, { date: dKey, android: 0, ios: 0, web: 0, total: 0 });
    }
    const dRow = dailyMap.get(dKey);
    dRow[platform] += 1;
    dRow.total += 1;

    const wKey = getWeekKey(ms);
    weeklyMap.set(wKey, (weeklyMap.get(wKey) || 0) + 1);

    const mKey = getMonthKey(ms);
    monthlyMap.set(mKey, (monthlyMap.get(mKey) || 0) + 1);
  });

  const dailyRows = Array.from(dailyMap.values()).sort((a, b) => b.date.localeCompare(a.date));

  const dailySeries = [...dailyRows]
    .reverse()
    .map((r) => ({ label: r.date, count: r.total }));

  const weeklySeries = Array.from(weeklyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([label, count]) => ({ label: `Wk ${label.slice(5)}`, count }));

  const monthlySeries = Array.from(monthlyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([label, count]) => ({ label, count }));

  return {
    total: installs.length,
    thisMonth,
    today,
    byPlatform,
    dailyRows,
    series: {
      daily: dailySeries,
      weekly: weeklySeries,
      monthly: monthlySeries,
    },
  };
}
