// App Settings Service — Reads and updates quiz configuration from Firestore (`settings/app`).
// Defaults to 10 questions, 30 seconds each, showCorrectAnswer = true, soundEffects = true.

import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase.js';
import { isSupabaseConfigured, supabase } from './supabase.js';

const LOCAL_SETTINGS_KEY = 'mrbrain_app_settings';

export const DEFAULT_APP_SETTINGS = {
  questionsPerQuiz: 10,
  secondsPerQuestion: 30,
  showCorrectAnswer: true,
  soundEffects: true,
};

function normalizeSettings(raw = {}) {
  const qCount = Number(raw.questionsPerQuiz ?? raw.questionCount);
  const secs = Number(raw.secondsPerQuestion ?? raw.timePerQuestion ?? raw.timeLimitSeconds);

  return {
    questionsPerQuiz: Number.isFinite(qCount) && qCount >= 1 ? Math.round(qCount) : DEFAULT_APP_SETTINGS.questionsPerQuiz,
    secondsPerQuestion: Number.isFinite(secs) && secs >= 5 ? Math.round(secs) : DEFAULT_APP_SETTINGS.secondsPerQuestion,
    showCorrectAnswer:
      typeof raw.showCorrectAnswer === 'boolean'
        ? raw.showCorrectAnswer
        : DEFAULT_APP_SETTINGS.showCorrectAnswer,
    soundEffects:
      typeof raw.soundEffects === 'boolean'
        ? raw.soundEffects
        : DEFAULT_APP_SETTINGS.soundEffects,
  };
}

/**
 * Load App Settings from Firestore `settings/app` (or local fallback when Firebase is unconfigured).
 * @returns {Promise<{ questionsPerQuiz: number, secondsPerQuestion: number, showCorrectAnswer: boolean, soundEffects: boolean }>}
 */
export async function getAppSettings() {
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('question_count, time_per_question, show_correct_answer, sound_effects')
        .eq('id', 1)
        .single();
      if (error || !data) {
        return { ...DEFAULT_APP_SETTINGS };
      }
      return normalizeSettings({
        questionsPerQuiz: data.question_count,
        secondsPerQuestion: data.time_per_question,
        showCorrectAnswer: data.show_correct_answer,
        soundEffects: data.sound_effects,
      });
    } catch {
      return { ...DEFAULT_APP_SETTINGS };
    }
  }

  if (!isFirebaseConfigured) {
    try {
      const raw = localStorage.getItem(LOCAL_SETTINGS_KEY);
      if (raw) {
        return normalizeSettings(JSON.parse(raw));
      }
    } catch {
      // Ignore malformed local storage
    }
    return { ...DEFAULT_APP_SETTINGS };
  }

  try {
    const snap = await getDoc(doc(db, 'settings', 'app'));
    if (!snap.exists()) {
      return { ...DEFAULT_APP_SETTINGS };
    }
    return normalizeSettings(snap.data());
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

/**
 * Save App Settings to Firestore `settings/app` (and local fallback in preview mode).
 * @param {Partial<typeof DEFAULT_APP_SETTINGS>} nextSettings
 */
export async function updateAppSettings(nextSettings) {
  const normalized = normalizeSettings(nextSettings);

  if (isSupabaseConfigured) {
    const { error } = await supabase
      .from('app_settings')
      .update({
        question_count: normalized.questionsPerQuiz,
        time_per_question: normalized.secondsPerQuestion,
        show_correct_answer: normalized.showCorrectAnswer,
        sound_effects: normalized.soundEffects,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
    if (error) {
      throw error;
    }
    return normalized;
  }

  if (!isFirebaseConfigured) {
    localStorage.setItem(LOCAL_SETTINGS_KEY, JSON.stringify(normalized));
    return normalized;
  }

  await setDoc(
    doc(db, 'settings', 'app'),
    {
      ...normalized,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  return normalized;
}
