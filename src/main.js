// Mr.Brain — Application Entry Point
// Loads bundled fonts, Material Symbols, Bootstrap 5 SCSS theme, auth state, and client router.

import '@fontsource/baloo-2/700.css';
import '@fontsource/baloo-2/800.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/600.css';
import '@fontsource/source-code-pro/500.css';
import 'material-symbols/outlined.css';
import './styles/main.scss';

import * as bootstrap from 'bootstrap';
import { initAuth, subscribeAuth } from './services/auth.js';
import { trackFirstLaunchInstall } from './services/downloads.js';
import { createRouter, parseHash } from './router.js';

trackFirstLaunchInstall();

// Handle native deep links: mrbrain://quiz, mrbrain://history, mrbrain://home
window?.Capacitor?.Plugins?.App?.addListener?.('appUrlOpen', ({ url }) => {
  if (!url) return;
  if (url.startsWith('mrbrain://quiz')) window.location.hash = '#quiz';
  else if (url.startsWith('mrbrain://history')) window.location.hash = '#history';
  else if (url.startsWith('mrbrain://home')) window.location.hash = '#home';
});

import * as splashPage from './pages/splash.js';
import * as loginPage from './pages/login.js';
import * as registerPage from './pages/register.js';
import * as forgotPasswordPage from './pages/forgot-password.js';
import * as changePasswordPage from './pages/change-password.js';
import * as homePage from './pages/home.js';
import * as quizPage from './pages/quiz.js';
import * as quizResultPage from './pages/quiz-result.js';
import * as historyPage from './pages/history.js';
import * as historyDetailPage from './pages/history-detail.js';
import * as profilePage from './pages/profile.js';
import * as editProfilePage from './pages/edit-profile.js';
import * as adminDashboardPage from './pages/admin-dashboard.js';
import * as adminDownloadsPage from './pages/admin-downloads.js';
import * as adminUsersPage from './pages/admin-users.js';
import * as adminUserDetailPage from './pages/admin-user-detail.js';
import * as adminSettingsPage from './pages/admin-settings.js';

window.bootstrap = bootstrap;

const pages = {
  splash: splashPage,
  login: loginPage,
  register: registerPage,
  'forgot-password': forgotPasswordPage,
  'change-password': changePasswordPage,
  home: homePage,
  quiz: quizPage,
  'quiz-result': quizResultPage,
  history: historyPage,
  'history-detail': historyDetailPage,
  profile: profilePage,
  'edit-profile': editProfilePage,
  'admin/dashboard': adminDashboardPage,
  'admin/downloads': adminDownloadsPage,
  'admin/users': adminUsersPage,
  'admin/user-detail': adminUserDetailPage,
  'admin/settings': adminSettingsPage,
};

async function bootstrapApp() {
  const rootEl = document.getElementById('app');
  if (!rootEl) return;

  const initialHash = parseHash();
  const authReady = initAuth();

  // Show Splash immediately on root/#splash while auth settles in parallel;
  // for deep links (#home, #admin/dashboard, etc.), await auth before routing.
  if (initialHash !== '' && initialHash !== 'splash') {
    await authReady;
  }

  const router = createRouter({ rootEl, pages });
  await router.start();

  subscribeAuth(() => {
    const current = parseHash();
    if (current && current !== 'splash') {
      router.refresh();
    }
  });
}

bootstrapApp();
