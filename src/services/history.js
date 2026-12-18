// History Service — Quiz attempts & latest score lookup (Firestore + local preview fallback).

import { addDoc, collection, getDocs, query, serverTimestamp, where } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase.js';
import { isSupabaseConfigured, supabase } from './supabase.js';
import { syncWidgetData } from './widgetBridge.js';

const PREVIEW_RESULTS_PREFIX = 'mrbrain_preview_results_';

function previewResultsKey(uid) {
  return `${PREVIEW_RESULTS_PREFIX}${uid || 'guest'}`;
}

function toEpochMs(value) {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value?.toMillis === 'function') return value.toMillis();
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * 1 star from 3, 2 stars from 6, 3 stars from 8 correct answers.
 * @param {number} score
 * @returns {number}
 */
export function computeStars(score) {
  const correct = Number(score) || 0;
  if (correct >= 8) return 3;
  if (correct >= 6) return 2;
  if (correct >= 3) return 1;
  return 0;
}

export function getScoreEncouragement(score, total) {
  if (!total) return 'Ready to play!';
  const stars = computeStars(score);
  if (stars === 3) return 'Great job!';
  if (stars === 2) return 'Nice try!';
  return 'Keep going!';
}

export function formatDurationMMSS(totalSeconds) {
  const secs = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

/**
 * Fetch all quiz results for a user, sorted most recent first.
 * @param {string} uid
 * @returns {Promise<Array<object>>}
 */
export async function getUserHistory(uid) {
  if (!uid) return [];

  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('results')
        .select('id, user_id, category, score, total, time_taken, answers, created_at')
        .eq('user_id', uid)
        .order('created_at', { ascending: false });
      if (error || !Array.isArray(data)) return [];
      return data.map((row) => ({
        id: row.id,
        userId: row.user_id,
        category: row.category,
        categoryId: row.category,
        categoryName: row.category,
        score: row.score,
        total: row.total,
        stars: computeStars(row.score),
        timeTaken: row.time_taken,
        answers: Array.isArray(row.answers) ? row.answers : [],
        createdAt: row.created_at,
      }));
    } catch {
      return [];
    }
  }

  if (!isFirebaseConfigured) {
    try {
      const raw = localStorage.getItem(previewResultsKey(uid));
      if (!raw) return [];
      const list = JSON.parse(raw);
      return Array.isArray(list)
        ? list.sort((a, b) => toEpochMs(b.createdAt || b.completedAt) - toEpochMs(a.createdAt || a.completedAt))
        : [];
    } catch {
      return [];
    }
  }

  const qRef = query(collection(db, 'results'), where('userId', '==', uid));
  const snapshot = await getDocs(qRef);
  const items = snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
  }));

  return items.sort(
    (a, b) => toEpochMs(b.createdAt || b.completedAt) - toEpochMs(a.createdAt || a.completedAt),
  );
}

/**
 * Get the user's most recent completed quiz result, or null if none yet.
 * @param {string} uid
 */
export async function getLatestResult(uid) {
  const results = await getUserHistory(uid);
  return results[0] || null;
}

/**
 * Fetch a single quiz result by ID for the signed-in user.
 * @param {string} uid
 * @param {string} resultId
 */
export async function getResultById(uid, resultId) {
  if (!uid || !resultId) return null;
  const results = await getUserHistory(uid);
  return results.find((r) => r.id === resultId) || null;
}

/**
 * Save one completed quiz document to the Firestore `results` collection
 * with: userId, category, score, total, timeTaken, answers (questionId, chosenOption, correctOption), createdAt.
 *
 * @param {string} uid
 * @param {object} result
 */
export async function saveQuizResult(uid, result) {
  if (!uid || !result) return null;

  const score = Number(result.score) || 0;
  const total = Number(result.total) || 10;
  const timeTaken = Number(result.timeTaken ?? result.elapsedSeconds) || 0;
  const category = result.category || result.categoryId || 'general-knowledge';
  const normalizedAnswers = Array.isArray(result.answers)
    ? result.answers.map((a) => ({
      questionId: a.questionId || '',
      questionText: a.questionText || '',
      chosenOption: a.chosenOption ?? a.selectedOption ?? null,
      correctOption: a.correctOption || '',
      isCorrect: Boolean(a.isCorrect),
    }))
    : [];

  const payload = {
    userId: uid,
    category,
    categoryId: category,
    categoryName: result.categoryName || category,
    score,
    total,
    stars: computeStars(score),
    timeTaken,
    answers: normalizedAnswers,
  };

  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('results')
      .insert({
        user_id: uid,
        category,
        score,
        total,
        time_taken: timeTaken,
        answers: normalizedAnswers,
      })
      .select('id, created_at')
      .single();
    if (error) {
      throw error;
    }
    syncWidgetData({
      firstName: 'Explorer',
      latestScore: score,
      total,
      category,
      stars: payload.stars,
      signedIn: true,
    });
    return {
      id: data?.id || `sb-${Date.now()}`,
      ...payload,
      createdAt: data?.created_at || new Date().toISOString(),
    };
  }

  if (!isFirebaseConfigured) {
    const existing = await getUserHistory(uid);
    const localRecord = {
      id: `local-${Date.now()}`,
      ...payload,
      createdAt: Date.now(),
    };
    localStorage.setItem(
      previewResultsKey(uid),
      JSON.stringify([localRecord, ...existing]),
    );
    return localRecord;
  }

  const docRef = await addDoc(collection(db, 'results'), {
    ...payload,
    createdAt: serverTimestamp(),
  });
  return {
    id: docRef.id,
    ...payload,
    createdAt: Date.now(),
  };
}
