import template from './quiz.html?raw';
import { CATEGORY_THEME_MAP, renderCategoryGrid } from '../components/cards.js';
import {
  clearUnfinishedQuiz,
  getCategories,
  getRandomQuestionsForCategory,
  getUnfinishedQuiz,
  saveUnfinishedQuiz,
} from '../services/quiz.js';
import { saveQuizResult } from '../services/history.js';
import { getAppSettings } from '../services/settings.js';
import { playCorrectSound, playWrongSound } from '../services/sound.js';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const LETTER_CLASSES = [
  'mr-option-letter-a',
  'mr-option-letter-b',
  'mr-option-letter-c',
  'mr-option-letter-d',
];

function resolveQuestionAssetUrl(imageUrl) {
  if (!imageUrl) return '';
  return String(imageUrl).replace(/^\/+/, '');
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function render(container, { session, query, navigate }) {
  container.innerHTML = template;

  const pickerView = container.querySelector('#quiz-picker-view');
  const pickerTopicsCount = container.querySelector('#quiz-picker-topics-count');
  const pickerContinueWrap = container.querySelector('#quiz-picker-continue-wrap');
  const pickerContinueLink = container.querySelector('#quiz-picker-continue-link');
  const pickerContinueCount = container.querySelector('#quiz-picker-continue-count');
  const pickerContinueFill = container.querySelector('#quiz-picker-continue-fill');
  const pickerGrid = container.querySelector('#quiz-picker-grid');

  const runnerView = container.querySelector('#quiz-runner-view');
  const closeBtn = container.querySelector('#quiz-close-btn');
  const categoryBadge = container.querySelector('#quiz-category-badge');
  const categoryIcon = container.querySelector('#quiz-category-icon');
  const categoryNameEl = container.querySelector('#quiz-category-name');
  const timerPill = container.querySelector('#quiz-timer-pill');
  const timerLabel = container.querySelector('#quiz-timer-label');
  const scoreLabel = container.querySelector('#quiz-score-label');
  const loadingState = container.querySelector('#quiz-loading-state');
  const stageEl = container.querySelector('#quiz-stage');
  const progressLabel = container.querySelector('#quiz-progress-label');
  const progressPct = container.querySelector('#quiz-progress-pct');
  const progressBarHost = container.querySelector('#quiz-progressbar');
  const progressFill = container.querySelector('#quiz-progress-fill');
  const questionImg = container.querySelector('#quiz-question-img');
  const questionText = container.querySelector('#quiz-question-text');
  const optionsList = container.querySelector('#quiz-options-list');
  const feedbackAlert = container.querySelector('#quiz-answer-feedback');
  const feedbackIcon = container.querySelector('#quiz-feedback-icon');
  const feedbackText = container.querySelector('#quiz-feedback-text');
  const nextBtn = container.querySelector('#quiz-next-btn');
  const nextLabel = container.querySelector('#quiz-next-label');

  let timerId = null;
  let disposed = false;

  const stopTimer = () => {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };

  const categoryId = query?.get('category') || '';
  const shouldResume = query?.get('resume') === '1';

  // =========================================================================
  // Case 1: No category chosen -> show Category Grid Picker first
  // =========================================================================
  if (!categoryId) {
    pickerView?.classList.remove('d-none');

    const unfinished = getUnfinishedQuiz(session?.uid);
    if (unfinished && pickerContinueWrap) {
      const pct = Math.round((unfinished.answeredCount / unfinished.totalQuestions) * 100);
      pickerContinueWrap.classList.remove('d-none');
      if (pickerContinueCount) {
        pickerContinueCount.textContent = `${unfinished.answeredCount}/${unfinished.totalQuestions}`;
      }
      if (pickerContinueFill) {
        pickerContinueFill.style.width = `${pct}%`;
      }
      const resumeHref = `#quiz?category=${encodeURIComponent(unfinished.categoryId)}&resume=1`;
      if (pickerContinueLink) {
        pickerContinueLink.setAttribute('href', resumeHref);
        pickerContinueLink.addEventListener('click', (event) => {
          event.preventDefault();
          navigate(resumeHref);
        });
      }
    }

    const categories = await getCategories().catch(() => []);
    if (disposed) return;

    if (pickerTopicsCount) {
      pickerTopicsCount.textContent = `${categories.length} ${categories.length === 1 ? 'Topic' : 'Topics'}`;
    }
    renderCategoryGrid(pickerGrid, categories, (selectedCatId) => {
      navigate(`#quiz?category=${encodeURIComponent(selectedCatId)}`);
    });

    return () => {
      disposed = true;
      stopTimer();
    };
  }

  // =========================================================================
  // Case 2: Category selected -> Load App Settings + Questions (or Resume)
  // =========================================================================
  runnerView?.classList.remove('d-none');

  closeBtn?.addEventListener('click', () => {
    stopTimer();
    navigate('#home');
  });

  const [appSettings, categories] = await Promise.all([
    getAppSettings().catch(() => ({
      questionsPerQuiz: 10,
      secondsPerQuestion: 30,
      showCorrectAnswer: true,
      soundEffects: true,
    })),
    getCategories().catch(() => []),
  ]);

  if (disposed) return;

  const category = categories.find((c) => c.id === categoryId) || {
    id: categoryId,
    name: categoryId,
    icon: 'quiz',
    theme: 'purple',
  };

  if (categoryNameEl) categoryNameEl.textContent = category.name;
  if (categoryIcon) categoryIcon.textContent = category.icon || 'quiz';
  if (categoryBadge) {
    const theme = CATEGORY_THEME_MAP[category.theme] || CATEGORY_THEME_MAP.purple;
    categoryBadge.className = `badge rounded-pill border ${theme.badgeClass} d-inline-flex align-items-center gap-1 px-3 py-2 fw-semibold text-truncate`;
  }

  const savedUnfinished = shouldResume ? getUnfinishedQuiz(session?.uid) : null;
  const canResumeSaved = Boolean(
    savedUnfinished
      && savedUnfinished.categoryId === categoryId
      && Array.isArray(savedUnfinished.questions)
      && savedUnfinished.questions.length > 0
      && savedUnfinished.currentIndex < savedUnfinished.questions.length,
  );

  const questions = canResumeSaved
    ? savedUnfinished.questions
    : await getRandomQuestionsForCategory(categoryId, appSettings.questionsPerQuiz);

  if (disposed) return;

  if (!questions.length) {
    if (loadingState) {
      loadingState.innerHTML = `
        <div class="fw-semibold mb-2">No questions found for ${category.name}.</div>
        <a href="#quiz" class="btn btn-primary rounded-control mr-touch-target">Choose another topic</a>
      `;
    }
    return () => {
      disposed = true;
      stopTimer();
    };
  }

  loadingState?.classList.add('d-none');
  stageEl?.classList.remove('d-none');

  const state = {
    categoryId: category.id,
    categoryName: category.name,
    questions,
    currentIndex: canResumeSaved ? savedUnfinished.currentIndex : 0,
    answers: canResumeSaved ? [...savedUnfinished.answers] : [],
    secondsPerQuestion: canResumeSaved
      ? savedUnfinished.secondsPerQuestion
      : appSettings.secondsPerQuestion,
    elapsedSeconds: canResumeSaved ? savedUnfinished.elapsedSeconds : 0,
    startedAt: canResumeSaved ? savedUnfinished.startedAt : Date.now(),
    remainingSeconds: appSettings.secondsPerQuestion,
    answeredCurrent: false,
  };

  const getCorrectCount = () => state.answers.filter((a) => a.isCorrect).length;

  const updateScorePill = () => {
    if (scoreLabel) {
      scoreLabel.textContent = String(getCorrectCount() * 10);
    }
  };

  const updateTimerUI = () => {
    if (timerLabel) {
      timerLabel.textContent = `${state.remainingSeconds}s`;
    }
    if (timerPill) {
      timerPill.classList.toggle('mr-quiz-timer-urgent', state.remainingSeconds <= 5);
    }
  };

  const persistProgress = (nextIndex) => {
    saveUnfinishedQuiz(session?.uid, {
      categoryId: state.categoryId,
      categoryName: state.categoryName,
      questions: state.questions,
      currentIndex: nextIndex,
      answeredCount: state.answers.length,
      totalQuestions: state.questions.length,
      answers: state.answers,
      secondsPerQuestion: state.secondsPerQuestion,
      elapsedSeconds: state.elapsedSeconds,
      startedAt: state.startedAt,
    });
  };

  const showFeedbackBanner = ({ isCorrect, timedOut, correctOption }) => {
    if (!feedbackAlert || !feedbackIcon || !feedbackText) return;
    feedbackAlert.classList.remove('d-none', 'alert-success', 'alert-danger', 'bg-success-container', 'bg-error-container', 'border-success', 'border-danger');
    feedbackAlert.classList.add('d-flex');

    if (isCorrect) {
      feedbackAlert.classList.add('alert-success', 'bg-success-container', 'border-success');
      feedbackIcon.textContent = 'check_circle';
      feedbackIcon.className = 'material-symbols-outlined filled text-success flex-shrink-0';
      feedbackText.textContent = 'Awesome! That is correct!';
    } else {
      feedbackAlert.classList.add('alert-danger', 'bg-error-container', 'border-danger');
      feedbackIcon.textContent = 'cancel';
      feedbackIcon.className = 'material-symbols-outlined filled text-danger flex-shrink-0';
      if (appSettings.showCorrectAnswer) {
        feedbackText.textContent = timedOut
          ? `Time's up! Correct answer: ${correctOption}`
          : `Oops! Correct answer: ${correctOption}`;
      } else {
        feedbackText.textContent = timedOut
          ? "Time's up! Tap Next to continue."
          : 'Not quite! Tap Next to continue.';
      }
    }
  };

  const finalizeAnswer = (selectedOption, { timedOut = false } = {}) => {
    if (state.answeredCurrent) return;
    state.answeredCurrent = true;
    stopTimer();

    const currentQ = state.questions[state.currentIndex];
    const isCorrect = !timedOut && selectedOption === currentQ.correctOption;
    const spent = Math.max(0, state.secondsPerQuestion - state.remainingSeconds);
    state.elapsedSeconds += spent;

    state.answers.push({
      questionId: currentQ.id,
      questionText: currentQ.text,
      selectedOption,
      correctOption: currentQ.correctOption,
      isCorrect,
      timedOut,
    });

    const buttons = optionsList?.querySelectorAll('.quiz-option') || [];
    buttons.forEach((btn) => {
      btn.disabled = true;
      const optIdx = Number(btn.getAttribute('data-option-index'));
      const opt = currentQ.options?.[optIdx];
      const statusEl = btn.querySelector('.option-status');

      if (!timedOut && opt === selectedOption) {
        btn.classList.add(isCorrect ? 'is-correct' : 'is-wrong');
        if (statusEl) {
          statusEl.classList.remove('d-none');
          statusEl.textContent = isCorrect ? 'check_circle' : 'cancel';
          statusEl.classList.add(isCorrect ? 'text-success' : 'text-danger');
        }
      } else if (!isCorrect && appSettings.showCorrectAnswer && opt === currentQ.correctOption) {
        btn.classList.add('is-correct');
        if (statusEl) {
          statusEl.classList.remove('d-none');
          statusEl.textContent = 'check_circle';
          statusEl.classList.add('text-success');
        }
      }
    });

    if (isCorrect) {
      playCorrectSound(appSettings.soundEffects);
    } else {
      playWrongSound(appSettings.soundEffects);
    }

    updateScorePill();
    showFeedbackBanner({
      isCorrect,
      timedOut,
      correctOption: currentQ.correctOption,
    });

    const nextIdx = Math.min(state.currentIndex + 1, state.questions.length);
    if (state.answers.length < state.questions.length) {
      persistProgress(nextIdx);
    }

    if (nextBtn) {
      nextBtn.disabled = false;
    }
  };

  const renderCurrentQuestion = () => {
    stopTimer();
    state.answeredCurrent = false;
    state.remainingSeconds = state.secondsPerQuestion;
    updateScorePill();
    updateTimerUI();

    const total = state.questions.length;
    const idx = state.currentIndex;
    const currentQ = state.questions[idx];
    const displayNum = idx + 1;
    const pct = Math.round((displayNum / total) * 100);

    if (progressLabel) progressLabel.textContent = `Question ${displayNum} of ${total}`;
    if (progressPct) progressPct.textContent = `${pct}%`;
    if (progressBarHost) progressBarHost.setAttribute('aria-valuenow', String(pct));
    if (progressFill) progressFill.style.width = `${pct}%`;

    if (questionImg) {
      const assetPath = resolveQuestionAssetUrl(currentQ.imageUrl);
      if (assetPath) {
        questionImg.src = assetPath;
        questionImg.alt = currentQ.imageAlt || currentQ.text;
        questionImg.classList.remove('d-none');
      } else {
        questionImg.src = '';
        questionImg.alt = '';
        questionImg.classList.add('d-none');
      }
    }

    if (questionText) {
      questionText.textContent = currentQ.text;
    }

    if (feedbackAlert) {
      feedbackAlert.classList.add('d-none');
      feedbackAlert.classList.remove('d-flex');
    }

    if (nextBtn) {
      nextBtn.disabled = true;
    }
    if (nextLabel) {
      nextLabel.textContent = idx === total - 1 ? 'Finish Quiz' : 'Next';
    }

    if (optionsList) {
      optionsList.innerHTML = (currentQ.options || [])
        .slice(0, 4)
        .map((opt, optIdx) => {
          const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);
          const letterCls = LETTER_CLASSES[optIdx] || 'mr-option-letter-a';
          return `
            <button
              type="button"
              data-option-index="${optIdx}"
              class="btn quiz-option mr-quiz-option w-100 px-3 py-2 shadow-sm d-flex align-items-center justify-content-between gap-3"
            >
              <span class="d-flex align-items-center gap-3 min-w-0">
                <span class="mr-option-letter ${letterCls} d-inline-flex align-items-center justify-content-center">${letter}</span>
                <span class="fw-semibold text-start">${escapeHtml(opt)}</span>
              </span>
              <span class="option-status material-symbols-outlined filled d-none flex-shrink-0" style="font-size: 22px;" aria-hidden="true"></span>
            </button>
          `;
        })
        .join('');

      optionsList.querySelectorAll('.quiz-option').forEach((btn) => {
        btn.addEventListener('click', () => {
          const optIdx = Number(btn.getAttribute('data-option-index'));
          const chosen = currentQ.options?.[optIdx];
          finalizeAnswer(chosen, { timedOut: false });
        });
      });
    }

    timerId = window.setInterval(() => {
      if (disposed || state.answeredCurrent) {
        stopTimer();
        return;
      }
      state.remainingSeconds = Math.max(0, state.remainingSeconds - 1);
      updateTimerUI();
      if (state.remainingSeconds <= 0) {
        finalizeAnswer(null, { timedOut: true });
      }
    }, 1000);
  };

  nextBtn?.addEventListener('click', async () => {
    if (!state.answeredCurrent) return;

    if (state.currentIndex < state.questions.length - 1) {
      state.currentIndex += 1;
      renderCurrentQuestion();
      return;
    }

    // Quiz complete -> clear unfinished state, save result, and navigate to Quiz Result
    stopTimer();
    nextBtn.disabled = true;
    clearUnfinishedQuiz(session?.uid);

    const saved = await saveQuizResult(session?.uid, {
      categoryId: state.categoryId,
      categoryName: state.categoryName,
      score: getCorrectCount(),
      total: state.questions.length,
      elapsedSeconds: state.elapsedSeconds,
      answers: state.answers,
    }).catch(() => ({
      id: `local-${Date.now()}`,
      categoryId: state.categoryId,
      categoryName: state.categoryName,
      score: getCorrectCount(),
      total: state.questions.length,
      elapsedSeconds: state.elapsedSeconds,
      answers: state.answers,
    }));

    try {
      sessionStorage.setItem('mrbrain_last_result', JSON.stringify(saved));
    } catch {
      // Ignore storage quota errors
    }

    navigate(`#quiz-result?category=${encodeURIComponent(state.categoryId)}`);
  });

  renderCurrentQuestion();

  return () => {
    disposed = true;
    stopTimer();
  };
}
