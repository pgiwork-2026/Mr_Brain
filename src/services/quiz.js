// Quiz Service — Categories, Questions (Firestore + local seed fallback),
// shuffling, and local unfinished quiz progress tracking.

import { collection, getDocs, query, where } from 'firebase/firestore';
import { db, isFirebaseConfigured } from './firebase.js';
import { isSupabaseConfigured, supabase } from './supabase.js';
import { SEED_CATEGORIES, SEED_QUESTIONS } from '../data/seedData.js';

const UNFINISHED_KEY_PREFIX = 'mrbrain_unfinished_quiz_';

function unfinishedKey(uid) {
  return `${UNFINISHED_KEY_PREFIX}${uid || 'guest'}`;
}

/**
 * Fisher-Yates shuffle returning a new array.
 * @template T
 * @param {T[]} items
 * @returns {T[]}
 */
export function shuffleItems(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Load all quiz categories from the Firestore `categories` collection.
 * Falls back to local SEED_CATEGORIES when Firebase keys are still placeholders.
 */
export async function getCategories() {
  if (isSupabaseConfigured) {
    try {
      const { data, error } = await supabase
        .from('categories')
        .select('id, name, slug, icon, color, sort_order')
        .order('sort_order', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        return data.map((c) => ({
          id: c.slug || c.id,
          dbId: c.id,
          name: c.name,
          order: typeof c.sort_order === 'number' ? c.sort_order : 99,
          icon: c.icon || 'quiz',
          theme: c.color || 'purple',
          questionCount: 10,
          quizCountLabel: '10 questions',
        }));
      }
    } catch {
      // Fall back to seed categories if table is empty or unreachable
    }
    return [...SEED_CATEGORIES].sort((a, b) => a.order - b.order);
  }

  if (!isFirebaseConfigured) {
    return [...SEED_CATEGORIES].sort((a, b) => a.order - b.order);
  }

  const snapshot = await getDocs(collection(db, 'categories'));
  const items = snapshot.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      name: data.name || docSnap.id,
      order: typeof data.order === 'number' ? data.order : 99,
      icon: data.icon || 'quiz',
      theme: data.theme || 'purple',
      questionCount: typeof data.questionCount === 'number' ? data.questionCount : 10,
      quizCountLabel: data.quizCountLabel || `${data.questionCount || 10} questions`,
    };
  });

  return items.sort((a, b) => a.order - b.order);
}

/**
 * Load questions for a category from the Firestore `questions` collection.
 * Falls back to local SEED_QUESTIONS when Firebase keys are still placeholders.
 */
export async function getQuestionsByCategory(categoryId) {
  if (!categoryId) return [];

  if (isSupabaseConfigured) {
    try {
      const { data: cat } = await supabase
        .from('categories')
        .select('id')
        .or(`slug.eq.${categoryId},id.eq.${categoryId}`)
        .maybeSingle();

      if (cat?.id) {
        const { data, error } = await supabase
          .from('questions')
          .select('id, category_id, question_text, image_url, options, correct_option')
          .eq('category_id', cat.id);
        if (!error && Array.isArray(data) && data.length > 0) {
          return data.map((q, idx) => ({
            id: q.id,
            categoryId,
            questionText: q.question_text,
            imageUrl: q.image_url || null,
            options: Array.isArray(q.options) ? q.options : [],
            correctOption: q.correct_option,
            order: idx + 1,
          }));
        }
      }
    } catch {
      // Fall back to seed questions if table is empty or unreachable
    }
    return SEED_QUESTIONS
      .filter((q) => q.categoryId === categoryId)
      .sort((a, b) => a.order - b.order);
  }

  if (!isFirebaseConfigured) {
    return SEED_QUESTIONS
      .filter((q) => q.categoryId === categoryId)
      .sort((a, b) => a.order - b.order);
  }

  const qRef = query(collection(db, 'questions'), where('categoryId', '==', categoryId));
  const snapshot = await getDocs(qRef);
  const items = snapshot.docs.map((docSnap) => ({
    id: docSnap.id,
    ...docSnap.data(),
  }));

  return items.sort((a, b) => (a.order || 0) - (b.order || 0));
}

/**
 * Load `count` randomized questions for a category.
 */
export async function getRandomQuestionsForCategory(categoryId, count = 10) {
  const all = await getQuestionsByCategory(categoryId);
  const shuffled = shuffleItems(all);
  const limit = Math.max(1, Number(count) || 10);
  return shuffled.slice(0, Math.min(limit, shuffled.length));
}

/**
 * Read a locally saved unfinished quiz for a user, or null if none exists.
 */
export function getUnfinishedQuiz(uid) {
  if (!uid) return null;
  try {
    const raw = localStorage.getItem(unfinishedKey(uid));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const total = Number(parsed?.totalQuestions) || 0;
    const answered = Number(parsed?.answeredCount) || 0;
    if (!parsed?.categoryId || total <= 0 || answered <= 0 || answered >= total) {
      return null;
    }
    return {
      categoryId: parsed.categoryId,
      categoryName: parsed.categoryName || parsed.categoryId,
      answeredCount: answered,
      totalQuestions: total,
      currentIndex: Number(parsed.currentIndex) || answered,
      answers: Array.isArray(parsed.answers) ? parsed.answers : [],
      questions: Array.isArray(parsed.questions) ? parsed.questions : null,
      secondsPerQuestion: Number(parsed.secondsPerQuestion) || 30,
      elapsedSeconds: Number(parsed.elapsedSeconds) || 0,
      startedAt: parsed.startedAt || Date.now(),
    };
  } catch {
    return null;
  }
}

/**
 * Persist unfinished quiz progress locally so Home can offer "Continue your last quiz".
 */
export function saveUnfinishedQuiz(uid, state) {
  if (!uid || !state?.categoryId) return;
  localStorage.setItem(unfinishedKey(uid), JSON.stringify(state));
}

/**
 * Remove locally saved unfinished quiz progress once finished or reset.
 */
export function clearUnfinishedQuiz(uid) {
  if (!uid) return;
  localStorage.removeItem(unfinishedKey(uid));
}

/**
 * Create a new quiz category in Supabase or Firestore.
 */
export async function createCategory({ name, icon = 'quiz', color = 'purple' }) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Category name is required.');
  const slug = cleanName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('categories')
      .insert({ name: cleanName, slug, icon, color })
      .select('id, name, slug, icon, color')
      .single();
    if (error) throw error;
    return data;
  }

  if (isFirebaseConfigured) {
    const { addDoc } = await import('firebase/firestore');
    const ref = await addDoc(collection(db, 'categories'), { name: cleanName, icon, theme: color, order: 99 });
    return { id: ref.id, name: cleanName, slug, icon, color };
  }

  return { id: slug, name: cleanName, slug, icon, color };
}

/**
 * Create a new quiz question in Supabase or Firestore.
 */
export async function createQuestion({ categoryId, questionText, options, correctOption }) {
  const cleanText = String(questionText || '').trim();
  if (!categoryId || !cleanText || !Array.isArray(options) || options.length < 2 || !correctOption) {
    throw new Error('Please fill in category, question, options, and correct answer.');
  }

  if (isSupabaseConfigured) {
    let dbCategoryId = categoryId;
    const { data: cat } = await supabase
      .from('categories')
      .select('id')
      .or(`slug.eq.${categoryId},id.eq.${categoryId}`)
      .maybeSingle();
    if (cat?.id) dbCategoryId = cat.id;

    const { data, error } = await supabase
      .from('questions')
      .insert({
        category_id: dbCategoryId,
        question_text: cleanText,
        options,
        correct_option: correctOption,
      })
      .select('id')
      .single();
    if (error) throw error;
    return data;
  }

  if (isFirebaseConfigured) {
    const { addDoc } = await import('firebase/firestore');
    const ref = await addDoc(collection(db, 'questions'), {
      categoryId,
      questionText: cleanText,
      options,
      correctOption,
      order: 99,
    });
    return { id: ref.id };
  }

  return { id: `local-q-${Date.now()}` };
}
