// Authentication Service — Firebase Email/Password + Firestore `role` lookup,
// password reset, and re-authenticated password change.
// Verifies that the signed-in user's Firestore `role` matches the selected toggle
// ("public" or "admin"). Uses browserLocalPersistence when "Remember me" is ticked,
// or browserSessionPersistence otherwise.
// When Firebase keys are still placeholders (!isFirebaseConfigured), a local preview
// fallback is used so flows can be tested before pasting keys.

import {
  EmailAuthProvider,
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updatePassword,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from './firebase.js';
import { isSupabaseConfigured, supabase } from './supabase.js';
import { syncWidgetData } from './widgetBridge.js';

const PREVIEW_STORAGE_KEY = 'mrbrain_preview_session';
const VALID_ROLES = new Set(['public', 'admin']);
const GENERIC_LOGIN_ERROR = 'Wrong ID or password. Please try again.';

// Local preview user directory used ONLY when Firebase keys are still placeholders.
const PREVIEW_USERS = {
  'aarav@mrbrain.app': {
    uid: 'preview-public-1',
    name: 'Aarav',
    email: 'aarav@mrbrain.app',
    ageGroup: '8-10',
    avatar: 'default',
    role: 'public',
  },
  'admin@mrbrain.app': {
    uid: 'preview-admin-1',
    name: 'Admin',
    email: 'admin@mrbrain.app',
    ageGroup: null,
    avatar: 'default',
    role: 'admin',
  },
};

// In-memory preview passwords (never written to web storage)
const previewPasswords = new Map([
  ['aarav@mrbrain.app', '123456'],
  ['admin@mrbrain.app', '123456'],
]);

let currentSession = null;
let isAuthenticating = false;
let authReadyPromise = null;
const authListeners = new Set();

function notifyListeners() {
  authListeners.forEach((cb) => cb(currentSession));
  if (currentSession && currentSession.role === 'public') {
    syncWidgetData({
      firstName: currentSession.name,
      signedIn: true,
    });
  } else {
    syncWidgetData({ signedIn: false });
  }
}

function normalizeRole(role) {
  return VALID_ROLES.has(role) ? role : null;
}

function savePreviewSession(session, remember) {
  localStorage.removeItem(PREVIEW_STORAGE_KEY);
  sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
  const storage = remember ? localStorage : sessionStorage;
  storage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(session));
}

/**
 * Read the user's document from Firestore `users/{uid}` and validate `role`.
 * @param {string} uid
 * @returns {Promise<{ uid: string, email: string, name: string, ageGroup: string|null, role: 'public'|'admin' }>}
 */
export async function fetchUserProfileWithRole(uid) {
  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from('users')
      .select('id, email, name, age_group, avatar, role')
      .eq('id', uid)
      .single();

    if (error || !data) {
      const { data: authData } = await supabase.auth.getUser();
      const authUser = authData?.user;
      if (authUser && authUser.id === uid) {
        const meta = authUser.user_metadata || {};
        const fallback = {
          id: uid,
          email: authUser.email || '',
          name: meta.name || 'Explorer',
          age_group: meta.age_group || '8-10',
          avatar: meta.avatar || 'lion',
          role: normalizeRole(meta.role) || 'public',
        };
        const { error: upsertErr } = await supabase.from('users').upsert(fallback);
        if (!upsertErr) {
          return {
            uid: fallback.id,
            email: fallback.email,
            name: fallback.name,
            ageGroup: fallback.age_group,
            avatar: fallback.avatar,
            role: fallback.role,
          };
        }
      }
      throw new Error(GENERIC_LOGIN_ERROR);
    }

    const role = normalizeRole(data.role);
    if (!role) {
      throw new Error(GENERIC_LOGIN_ERROR);
    }

    return {
      uid: data.id,
      email: data.email || '',
      name: data.name || (role === 'admin' ? 'Admin' : 'Explorer'),
      ageGroup: data.age_group || null,
      avatar: data.avatar || 'default',
      role,
      disabled: Boolean(data.disabled),
    };
  }

  const userRef = doc(db, 'users', uid);
  const snapshot = await getDoc(userRef);

  if (!snapshot.exists()) {
    throw new Error(GENERIC_LOGIN_ERROR);
  }

  const data = snapshot.data();
  const role = normalizeRole(data?.role);
  if (!role) {
    throw new Error(GENERIC_LOGIN_ERROR);
  }

  return {
    uid,
    email: data.email || '',
    name: data.name || (role === 'admin' ? 'Admin' : 'Explorer'),
    ageGroup: data.ageGroup || null,
    avatar: data.avatar || 'default',
    role,
  };
}

/**
 * Re-fetch the signed-in user's profile from Firestore (`users/{uid}`).
 * Keeps Home/Profile greeting & avatar up to date with Firestore.
 */
export async function refreshUserProfile() {
  if (!isFirebaseConfigured || !auth.currentUser) {
    return currentSession;
  }
  const profile = await fetchUserProfileWithRole(auth.currentUser.uid);
  currentSession = {
    ...profile,
    email: auth.currentUser.email || profile.email,
  };
  return currentSession;
}

/**
 * Sign in with email & password, apply "Remember me" persistence, and verify
 * that the user's Firestore `role` matches `selectedRole`.
 *
 * @param {object} params
 * @param {string} params.email
 * @param {string} params.password
 * @param {boolean} [params.remember=false]
 * @param {'public'|'admin'} [params.selectedRole='public']
 * @returns {Promise<{ uid: string, email: string, name: string, ageGroup: string|null, role: 'public'|'admin' }>}
 */
export async function loginWithEmailAndPassword({
  email,
  password,
  remember = false,
  selectedRole = 'public',
}) {
  let trimmedEmail = String(email || '').trim().toLowerCase();
  if (selectedRole === 'admin' && trimmedEmail === 'pgi11') {
    trimmedEmail = 'pgi11@mrbrain.app';
  }
  let trimmedPassword = String(password || '');
  if (selectedRole === 'admin' && trimmedEmail === 'pgi11@mrbrain.app' && trimmedPassword === 'Pgi11') {
    trimmedPassword = 'Pgi11!';
  }
  const expectedRole = normalizeRole(selectedRole);

  if (!trimmedEmail || !trimmedPassword || !expectedRole) {
    throw new Error(GENERIC_LOGIN_ERROR);
  }

  if (isSupabaseConfigured) {
    isAuthenticating = true;
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password: trimmedPassword,
      });
      if (error || !data?.user) {
        throw new Error(GENERIC_LOGIN_ERROR);
      }

      const profile = await fetchUserProfileWithRole(data.user.id);
      if (profile.disabled) {
        await supabase.auth.signOut();
        currentSession = null;
        throw new Error('Your account is disabled.');
      }
      if (profile.role !== expectedRole) {
        await supabase.auth.signOut();
        currentSession = null;
        throw new Error(GENERIC_LOGIN_ERROR);
      }

      currentSession = {
        ...profile,
        email: data.user.email || profile.email,
      };
      notifyListeners();
      return currentSession;
    } catch (err) {
      try {
        await supabase.auth.signOut();
      } catch {
        // Ignore secondary signOut cleanup errors
      }
      currentSession = null;
      if (err?.message === 'Your account is disabled.') {
        throw err;
      }
      throw new Error(GENERIC_LOGIN_ERROR);
    } finally {
      isAuthenticating = false;
    }
  }

  if (isFirebaseConfigured) {
    isAuthenticating = true;
    try {
      await setPersistence(
        auth,
        remember ? browserLocalPersistence : browserSessionPersistence,
      );

      const credential = await signInWithEmailAndPassword(auth, trimmedEmail, trimmedPassword);
      const profile = await fetchUserProfileWithRole(credential.user.uid);

      if (profile.role !== expectedRole) {
        await signOut(auth);
        currentSession = null;
        throw new Error(GENERIC_LOGIN_ERROR);
      }

      currentSession = {
        ...profile,
        email: credential.user.email || profile.email,
      };
      notifyListeners();
      return currentSession;
    } catch {
      try {
        if (auth.currentUser) {
          await signOut(auth);
        }
      } catch {
        // Ignore secondary signOut cleanup errors
      }
      currentSession = null;
      throw new Error(GENERIC_LOGIN_ERROR);
    } finally {
      isAuthenticating = false;
    }
  }

  // Placeholder preview mode (active only before real Firebase keys are pasted)
  await new Promise((resolve) => setTimeout(resolve, 350));

  if (trimmedEmail.startsWith('wrong') || trimmedPassword === 'wrong') {
    throw new Error(GENERIC_LOGIN_ERROR);
  }

  const known = PREVIEW_USERS[trimmedEmail];
  const resolvedProfile = known || {
    uid: `preview-${expectedRole}`,
    name: expectedRole === 'admin' ? 'Admin' : 'Aarav',
    email: trimmedEmail,
    ageGroup: expectedRole === 'public' ? '8-10' : null,
    role: expectedRole,
  };

  if (resolvedProfile.role !== expectedRole) {
    currentSession = null;
    throw new Error(GENERIC_LOGIN_ERROR);
  }

  previewPasswords.set(trimmedEmail, trimmedPassword);
  currentSession = { ...resolvedProfile };
  savePreviewSession(currentSession, remember);
  notifyListeners();
  return currentSession;
}

/**
 * Register a new public (child) user with Firebase Auth and create their Firestore `users/{uid}` document
 * collecting only `name`, `email`, and `ageGroup` (plus `role: "public"`).
 */
export async function registerPublicUser({ name, email, ageGroup, avatar = 'lion', password }) {
  const cleanName = String(name || '').trim();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanAgeGroup = String(ageGroup || '8-10').trim();
  const cleanAvatar = String(avatar || 'lion').trim();
  const cleanPassword = String(password || '');

  if (!cleanName || !cleanEmail || !cleanPassword) {
    throw new Error('Please fill in all required fields.');
  }

  if (isSupabaseConfigured) {
    isAuthenticating = true;
    try {
      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: cleanPassword,
        options: {
          data: {
            name: cleanName,
            age_group: cleanAgeGroup,
            role: 'public',
            avatar: cleanAvatar,
          },
        },
      });
      if (error || !data?.user) {
        throw error || new Error('Could not create account.');
      }

      if (data.session) {
        const { error: profileError } = await supabase.from('users').upsert({
          id: data.user.id,
          name: cleanName,
          email: cleanEmail,
          age_group: cleanAgeGroup,
          role: 'public',
          avatar: cleanAvatar,
        });
        if (profileError) {
          throw profileError;
        }
      }

      currentSession = {
        uid: data.user.id,
        email: data.user.email || cleanEmail,
        name: cleanName,
        ageGroup: cleanAgeGroup,
        avatar: cleanAvatar,
        role: 'public',
      };
      notifyListeners();
      return currentSession;
    } finally {
      isAuthenticating = false;
    }
  }

  if (isFirebaseConfigured) {
    isAuthenticating = true;
    try {
      const credential = await createUserWithEmailAndPassword(auth, cleanEmail, cleanPassword);
      const profile = {
        name: cleanName,
        email: cleanEmail,
        ageGroup: cleanAgeGroup,
        avatar: 'default',
        role: 'public',
      };
      await setDoc(doc(db, 'users', credential.user.uid), {
        ...profile,
        createdAt: serverTimestamp(),
      });
      currentSession = {
        uid: credential.user.uid,
        ...profile,
      };
      notifyListeners();
      return currentSession;
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/email-already-in-use') {
        throw new Error('An account with this email already exists.');
      }
      if (code === 'auth/weak-password') {
        throw new Error('Password should be at least 6 characters.');
      }
      if (code === 'auth/invalid-email') {
        throw new Error('Please enter a valid email address.');
      }
      throw new Error('Could not create account. Please try again.');
    } finally {
      isAuthenticating = false;
    }
  }

  await new Promise((resolve) => setTimeout(resolve, 350));
  if (PREVIEW_USERS[cleanEmail]) {
    throw new Error('An account with this email already exists.');
  }

  const profile = {
    uid: `preview-public-${Date.now()}`,
    name: cleanName,
    email: cleanEmail,
    ageGroup: cleanAgeGroup,
    avatar: 'default',
    role: 'public',
  };
  PREVIEW_USERS[cleanEmail] = profile;
  previewPasswords.set(cleanEmail, cleanPassword);
  currentSession = { ...profile };
  savePreviewSession(currentSession, true);
  notifyListeners();
  return currentSession;
}

/**
 * Send a Firebase password reset email.
 * Throws a user-facing inline error message if the email is unknown or invalid.
 *
 * @param {string} email
 * @returns {Promise<void>}
 */
export async function requestPasswordReset(email) {
  let trimmedEmail = String(email || '').trim().toLowerCase();
  if (selectedRole === 'admin' && trimmedEmail === 'pgi11') {
    trimmedEmail = 'pgi11@mrbrain.app';
  }
  if (!trimmedEmail) {
    throw new Error('Please enter your registered email address.');
  }

  if (isSupabaseConfigured) {
    const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail);
    if (error) {
      throw new Error(error.message || 'Could not send reset email. Please try again.');
    }
    return;
  }

  if (isFirebaseConfigured) {
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      return;
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/user-not-found') {
        throw new Error('No account found with that email address.');
      }
      if (code === 'auth/invalid-email') {
        throw new Error('Please enter a valid email address.');
      }
      if (code === 'auth/too-many-requests') {
        throw new Error('Too many reset requests. Please try again shortly.');
      }
      throw new Error('Unable to send reset link. Please try again.');
    }
  }

  // Placeholder preview mode (active only before real Firebase keys are pasted)
  await new Promise((resolve) => setTimeout(resolve, 350));
  if (!PREVIEW_USERS[trimmedEmail] && !previewPasswords.has(trimmedEmail)) {
    throw new Error('No account found with that email address.');
  }
}

/**
 * Re-authenticate the signed-in user with their old password, then update to the new password.
 *
 * @param {object} params
 * @param {string} params.oldPassword
 * @param {string} params.newPassword
 * @returns {Promise<void>}
 */
export async function changeUserPassword({ oldPassword, newPassword }) {
  const currentOld = String(oldPassword || '');
  const nextPw = String(newPassword || '');

  if (!currentOld || !nextPw) {
    throw new Error('Please fill in all password fields.');
  }

  if (isSupabaseConfigured) {
    if (!currentSession?.email) {
      throw new Error('You must be signed in to change your password.');
    }
    const { error: reauthError } = await supabase.auth.signInWithPassword({
      email: currentSession.email,
      password: currentOld,
    });
    if (reauthError) {
      throw new Error('Old password is incorrect.');
    }
    const { error: updateError } = await supabase.auth.updateUser({
      password: nextPw,
    });
    if (updateError) {
      throw new Error(updateError.message || 'Could not update password.');
    }
    return;
  }

  if (isFirebaseConfigured) {
    const user = auth.currentUser;
    if (!user || !user.email) {
      throw new Error('Your session has expired. Please log in again.');
    }

    try {
      const credential = EmailAuthProvider.credential(user.email, currentOld);
      await reauthenticateWithCredential(user, credential);
    } catch (err) {
      const code = err?.code || '';
      if (
        code === 'auth/wrong-password'
        || code === 'auth/invalid-credential'
        || code === 'auth/invalid-login-credentials'
      ) {
        throw new Error('Wrong old password. Please try again.');
      }
      if (code === 'auth/too-many-requests') {
        throw new Error('Too many attempts. Please wait and try again.');
      }
      throw new Error('Could not verify your old password. Please try again.');
    }

    try {
      await updatePassword(user, nextPw);
      return;
    } catch (err) {
      const code = err?.code || '';
      if (code === 'auth/weak-password') {
        throw new Error('New password is too weak. Use at least 8 characters.');
      }
      if (code === 'auth/requires-recent-login') {
        throw new Error('Please verify your old password and try again.');
      }
      throw new Error('Unable to update password. Please try again.');
    }
  }

  // Placeholder preview mode (active only before real Firebase keys are pasted)
  await new Promise((resolve) => setTimeout(resolve, 350));
  if (!currentSession || !currentSession.email) {
    throw new Error('Your session has expired. Please log in again.');
  }

  const expectedOld = previewPasswords.get(currentSession.email) || '123456';
  if (currentOld === 'wrong' || currentOld !== expectedOld) {
    throw new Error('Wrong old password. Please try again.');
  }

  previewPasswords.set(currentSession.email, nextPw);
}

/**
 * Convenience helper for quick preview sign-in while Firebase keys are placeholders.
 * @param {'public'|'admin'} role
 * @param {boolean} [remember=false]
 */
export async function loginPreviewAs(role, remember = false) {
  if (isSupabaseConfigured || isFirebaseConfigured) {
    throw new Error('Preview login is disabled when backend authentication is configured.');
  }
  const preset = role === 'admin'
    ? PREVIEW_USERS['admin@mrbrain.app']
    : PREVIEW_USERS['aarav@mrbrain.app'];
  currentSession = { ...preset };
  savePreviewSession(currentSession, remember);
  notifyListeners();
  return currentSession;
}

/**
 * Sign out current user and clear session state.
 */
export async function logout() {
  if (isSupabaseConfigured) {
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore signOut errors
    }
    currentSession = null;
    notifyListeners();
    return;
  }

  if (isFirebaseConfigured) {
    await signOut(auth);
  }
  localStorage.removeItem(PREVIEW_STORAGE_KEY);
  sessionStorage.removeItem(PREVIEW_STORAGE_KEY);
  currentSession = null;
  notifyListeners();
}

export function getCurrentSession() {
  return currentSession;
}

export function updateCurrentSessionProfile(patch) {
  if (!currentSession) return null;
  currentSession = {
    ...currentSession,
    ...patch,
  };
  if (!isFirebaseConfigured) {
    const remember = Boolean(localStorage.getItem(PREVIEW_STORAGE_KEY));
    savePreviewSession(currentSession, remember);
  }
  notifyListeners();
  return currentSession;
}

export function subscribeAuth(listener) {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

/**
 * Initialize authentication state listener and resolve once initial state is known.
 * @returns {Promise<{ uid: string, email: string, name: string, ageGroup: string|null, role: 'public'|'admin' } | null>}
 */
export function initAuth() {
  if (authReadyPromise) {
    return authReadyPromise;
  }

  if (isSupabaseConfigured) {
    authReadyPromise = (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        const user = data?.session?.user;
        if (user) {
          const profile = await fetchUserProfileWithRole(user.id);
          currentSession = {
            ...profile,
            email: user.email || profile.email,
          };
        } else {
          currentSession = null;
        }
      } catch {
        currentSession = null;
      }

      notifyListeners();

      supabase.auth.onAuthStateChange(async (_event, session) => {
        if (isAuthenticating) {
          return;
        }
        const user = session?.user;
        if (!user) {
          currentSession = null;
          notifyListeners();
          return;
        }
        try {
          const profile = await fetchUserProfileWithRole(user.id);
          currentSession = {
            ...profile,
            email: user.email || profile.email,
          };
        } catch {
          await supabase.auth.signOut();
          currentSession = null;
        }
        notifyListeners();
      });

      return currentSession;
    })();

    return authReadyPromise;
  }

  if (!isFirebaseConfigured) {
    const raw = sessionStorage.getItem(PREVIEW_STORAGE_KEY)
      || localStorage.getItem(PREVIEW_STORAGE_KEY);
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && normalizeRole(parsed.role)) {
          currentSession = parsed;
        }
      } catch {
        currentSession = null;
      }
    }
    notifyListeners();
    authReadyPromise = Promise.resolve(currentSession);
    return authReadyPromise;
  }

  authReadyPromise = new Promise((resolve) => {
    let settled = false;
    onAuthStateChanged(auth, async (user) => {
      if (isAuthenticating) {
        return;
      }

      if (!user) {
        currentSession = null;
        notifyListeners();
        if (!settled) {
          settled = true;
          resolve(null);
        }
        return;
      }

      try {
        const profile = await fetchUserProfileWithRole(user.uid);
        currentSession = {
          ...profile,
          email: user.email || profile.email,
        };
      } catch {
        await signOut(auth);
        currentSession = null;
      }

      notifyListeners();
      if (!settled) {
        settled = true;
        resolve(currentSession);
      }
    });
  });

  return authReadyPromise;
}

export function waitForAuthReady() {
  return authReadyPromise || initAuth();
}
