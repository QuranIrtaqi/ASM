/**
 * State Management & User Progress Persistence
 * Handles LocalStorage, streaks, spaced repetition intervals, metrics calculations
 */

const STORAGE_KEY = "quran_hifz_tracker_state_v5";
const REVIEW_DAYS = 14;

function triggerHaptic(type = 'light') {
  if (typeof navigator !== 'undefined' && navigator.vibrate) {
    try {
      if (type === 'light') navigator.vibrate(12);
      else if (type === 'medium') navigator.vibrate(28);
      else if (type === 'success') navigator.vibrate([15, 60, 25]);
      else if (type === 'error') navigator.vibrate([40, 40, 40]);
    } catch (e) { }
  }
}

let state = {
  memorizedPages: {},
  memorizedSurahs: {},
  surahSnapshots: {},
  reviews: {},
  log: {},
  goal: 0,
  studyDays: 7,
  reviewDays: [],
  reviewLog: {},
  surahIntervals: {},
  userName: '',
  ayahs: {},
  lastCount: null,
  autoSync: true,
  currentFilter: 'all',
  searchQuery: '',
  activeView: 'surah',
  weekOffset: 0,
  recoveryDays: 1,
  recoveredDates: {},
  recoveryMode: 'auto',
  lastAwardedMilestone: 0,
  reminderSettings: { enabled: false, time: '20:00', lastNotifiedDate: '' },
  mistakesNotebook: [],
  dailyWardCompleted: {},
  hifzPlan: {
    enabled: false,
    startPage: 1,
    pagesPerDay: 1,
    startDate: '',
    partialProgress: {},
    dailyCompletions: {},
    reviewCheckpoints: {}
  }
};

function normAr(str) {
  return String(str)
    .replace(/[\u0660-\u0669]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625\u0671]/g, '\u0627')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0649/g, '\u064A')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function formatStdNum(num) {
  return Number(num).toLocaleString('en-US');
}

function loadState() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      state.memorizedPages = parsed.memorizedPages || {};
      state.memorizedSurahs = parsed.memorizedSurahs || {};
      state.surahSnapshots = parsed.surahSnapshots || {};
      state.reviews = parsed.reviews || {};
      state.log = parsed.log || {};
      state.goal = Math.min(604, Math.max(0, Math.round((parseFloat(parsed.goal) || 0) * 100) / 100));
      state.studyDays = Math.min(7, Math.max(1, parseInt(parsed.studyDays) || 7));
      state.ayahs = parsed.ayahs || {};
      state.reviewDays = Array.isArray(parsed.reviewDays) ? parsed.reviewDays.filter(n => Number.isInteger(n) && n >= 0 && n <= 6) : (Number.isInteger(parsed.reviewDay) && parsed.reviewDay >= 0 ? [parsed.reviewDay] : []);
      state.reviewLog = parsed.reviewLog || {};
      state.surahIntervals = parsed.surahIntervals || {};
      state.userName = parsed.userName || '';
      state.recoveryDays = typeof parsed.recoveryDays === 'number' ? parsed.recoveryDays : 1;
      state.recoveredDates = parsed.recoveredDates || {};
      state.recoveryMode = parsed.recoveryMode === 'manual' ? 'manual' : 'auto';
      state.lastAwardedMilestone = typeof parsed.lastAwardedMilestone === 'number' ? parsed.lastAwardedMilestone : 0;
      state.reminderSettings = parsed.reminderSettings || { enabled: false, time: '20:00', lastNotifiedDate: '' };
      state.mistakesNotebook = Array.isArray(parsed.mistakesNotebook) ? parsed.mistakesNotebook : [];
      state.dailyWardCompleted = parsed.dailyWardCompleted || {};
      state.hifzPlan = normalizeHifzPlan(parsed.hifzPlan);
      state.autoSync = true;
    }
  } catch (err) {
    console.error("خطأ في قراءة البيانات:", err);
  }
}

function todayStr() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function daysBetween(a, b) {
  return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
}

function addDays(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return d;
}

function dayKey(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function syncCount() {
  state.lastCount = Object.keys(state.memorizedPages).length;
}

function saveState() {
  const count = Object.keys(state.memorizedPages).length;
  if (state.lastCount !== null && count !== state.lastCount) {
    const t = todayStr();
    state.log[t] = Math.max(0, (state.log[t] || 0) + (count - state.lastCount));
    if (!state.log[t]) delete state.log[t];
  }
  state.lastCount = count;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      memorizedPages: state.memorizedPages,
      memorizedSurahs: state.memorizedSurahs,
      surahSnapshots: state.surahSnapshots || {},
      reviews: state.reviews,
      log: state.log,
      goal: state.goal,
      studyDays: state.studyDays,
      ayahs: state.ayahs,
      reviewDays: state.reviewDays,
      reviewLog: state.reviewLog,
      surahIntervals: state.surahIntervals,
      userName: state.userName,
      recoveryDays: state.recoveryDays || 0,
      recoveredDates: state.recoveredDates || {},
      recoveryMode: state.recoveryMode || 'auto',
      lastAwardedMilestone: state.lastAwardedMilestone || 0,
      reminderSettings: state.reminderSettings || { enabled: false, time: '20:00', lastNotifiedDate: '' },
      mistakesNotebook: state.mistakesNotebook || [],
      dailyWardCompleted: state.dailyWardCompleted || {},
      hifzPlan: state.hifzPlan || normalizeHifzPlan(null),
      autoSync: state.autoSync
    }));
  } catch (err) {
    console.error("خطأ في حفظ البيانات:", err);
  }
}

function getDueReviewSurahs() {
  const t = todayStr();
  const memorized = SURAHS.filter(s => !!state.memorizedSurahs[s.id]);
  const due = [];
  const reviewedToday = [];

  memorized.forEach(s => {
    const last = state.reviews[s.id];
    const interval = (state.surahIntervals && state.surahIntervals[s.id]) || REVIEW_DAYS;

    if (last === t) {
      reviewedToday.push({ ...s, interval, lastReview: last, isReviewedToday: true });
    } else {
      const daysSince = last ? daysBetween(last, t) : 999;
      if (daysSince >= interval) {
        due.push({
          ...s,
          interval,
          lastReview: last,
          daysSince: daysSince === 999 ? 'غير مراجعة' : daysSince,
          overdueDays: daysSince === 999 ? 999 : (daysSince - interval),
          urgency: interval <= 4 ? 1 : (interval <= 14 ? 2 : 3)
        });
      }
    }
  });

  // Sort by urgency: shortest interval first (red 4d first), then most overdue
  due.sort((a, b) => {
    if (a.urgency !== b.urgency) return a.urgency - b.urgency;
    return (b.overdueDays || 0) - (a.overdueDays || 0);
  });

  return {
    due,
    reviewedToday,
    totalDueCount: due.length,
    reviewedTodayCount: reviewedToday.length,
    isAllDone: due.length === 0 && (reviewedToday.length > 0 || memorized.length === 0)
  };
}

function addMistakeToNotebook(q, chosenText) {
  if (!q || !q.ayahNum || !q.verse) return;
  if (!state.mistakesNotebook) state.mistakesNotebook = [];

  const existingIdx = state.mistakesNotebook.findIndex(m => m.surahId === q.surahId && m.ayahNum === q.ayahNum);
  const mistakeObj = {
    id: 'mstk_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4),
    surahId: q.surahId,
    surahName: q.surahName || (SURAHS.find(s => s.id === q.surahId)?.name) || '',
    ayahNum: q.ayahNum,
    verse: q.verse,
    correct: q.correct,
    wrongChoice: chosenText,
    mode: q.mode || 'next_ayah',
    date: todayStr(),
    count: 1
  };

  if (existingIdx >= 0) {
    state.mistakesNotebook[existingIdx].count = (state.mistakesNotebook[existingIdx].count || 1) + 1;
    state.mistakesNotebook[existingIdx].date = todayStr();
    state.mistakesNotebook[existingIdx].wrongChoice = chosenText;
  } else {
    state.mistakesNotebook.unshift(mistakeObj);
  }

  saveState();
  if (typeof updateMistakesBadge === 'function') updateMistakesBadge();
}

function tr(key, arg) {
  if (typeof window !== 'undefined' && typeof window.t === 'function') return window.t(key, arg);
  if (typeof t === 'function') return t(key, arg);
  return typeof arg === 'string' ? arg : key;
}

function removeMistakeFromNotebook(id) {
  if (!state.mistakesNotebook) return;
  state.mistakesNotebook = state.mistakesNotebook.filter(m => m.id !== id);
  saveState();
  if (typeof updateMistakesBadge === 'function') updateMistakesBadge();
  if (typeof renderMistakesNotebook === 'function') renderMistakesNotebook();
  showToast(tr('toast_mistake_mastered', 'تم تثبيت وإتقان الآية وحذفها من سجل الأخطاء بنجاح ✨'));
}

function clearMistakesNotebook() {
  state.mistakesNotebook = [];
  saveState();
  if (typeof updateMistakesBadge === 'function') updateMistakesBadge();
  if (typeof renderMistakesNotebook === 'function') renderMistakesNotebook();
  showToast(tr('toast_mistakes_cleared', 'تم تفريغ دفتر التثبيت والأخطاء'));
}

let toastTimer = null;
let toastActionHandler = null;

function showToast(msg, options = null) {
  const toast = document.getElementById('toastNotification');
  const text = document.getElementById('toastMessage');
  const actionBtn = document.getElementById('toastActionBtn');
  if (!toast || !text) return;

  text.textContent = msg;

  if (options && options.actionText && typeof options.onAction === 'function') {
    toastActionHandler = options.onAction;
    if (actionBtn) {
      actionBtn.textContent = options.actionText;
      actionBtn.onclick = (e) => {
        if (e) e.stopPropagation();
        if (typeof toastActionHandler === 'function') {
          const fn = toastActionHandler;
          toastActionHandler = null;
          fn();
        }
        hideToast();
      };
      actionBtn.classList.remove('hidden');
    }
    toast.classList.remove('pointer-events-none');
    toast.classList.add('pointer-events-auto');
  } else {
    toastActionHandler = null;
    if (actionBtn) actionBtn.classList.add('hidden');
    toast.classList.remove('pointer-events-auto');
    toast.classList.add('pointer-events-none');
  }

  toast.classList.remove('translate-y-24', 'opacity-0');
  toast.classList.add('translate-y-0', 'opacity-100');

  clearTimeout(toastTimer);
  const duration = (options && options.duration) ? options.duration : 2800;
  toastTimer = setTimeout(() => {
    hideToast();
  }, duration);
}

function hideToast() {
  const toast = document.getElementById('toastNotification');
  if (!toast) return;
  toast.classList.remove('translate-y-0', 'opacity-100');
  toast.classList.add('translate-y-24', 'opacity-0');
  toast.classList.remove('pointer-events-auto');
  toast.classList.add('pointer-events-none');
}

function launchConfetti() {
  let canvas = document.getElementById('confettiCanvas');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.id = 'confettiCanvas';
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.width = '100vw';
    canvas.style.height = '100vh';
    canvas.style.pointerEvents = 'none';
    canvas.style.zIndex = '9999';
    document.body.appendChild(canvas);
  }
  const ctx = canvas.getContext('2d');
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ['#10B981', '#059669', '#F59E0B', '#D97706', '#3B82F6', '#8B5CF6', '#EC4899', '#FBBF24'];
  const particles = [];
  for (let i = 0; i < 90; i++) {
    particles.push({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height * 0.4 - 50,
      w: Math.random() * 8 + 5,
      h: Math.random() * 12 + 6,
      color: colors[Math.floor(Math.random() * colors.length)],
      vx: (Math.random() - 0.5) * 4,
      vy: Math.random() * 4 + 3,
      rot: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 8,
      opacity: 1
    });
  }

  let animId;
  const startTime = Date.now();
  function update() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const elapsed = Date.now() - startTime;
    let active = 0;

    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.rotSpeed;
      if (elapsed > 2000) p.opacity -= 0.02;

      if (p.opacity > 0 && p.y < canvas.height + 50) {
        active++;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
    }

    if (active > 0 && elapsed < 4000) {
      animId = requestAnimationFrame(update);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      cancelAnimationFrame(animId);
    }
  }
  animId = requestAnimationFrame(update);
}

function toggleSurah(surahId, options = {}) {
  const s = SURAHS.find(x => x.id === surahId);
  if (!s) return;
  const isNowDone = !state.memorizedSurahs[surahId];
  triggerHaptic(isNowDone ? 'medium' : 'light');

  if (isNowDone) {
    // 1. Snapshot existing progress (memorized pages & ayahs) before completing
    const priorPages = [];
    for (let p = s.startPage; p <= s.endPage; p++) {
      if (state.memorizedPages[p]) {
        priorPages.push(p);
      }
    }
    const priorAyahs = state.ayahs[surahId] || 0;
    if (!state.surahSnapshots) state.surahSnapshots = {};
    state.surahSnapshots[surahId] = {
      pages: priorPages,
      ayahs: priorAyahs,
      timestamp: Date.now()
    };

    delete state.ayahs[surahId];
    state.memorizedSurahs[surahId] = true;
    state.reviews[surahId] = todayStr();
    launchConfetti();

    if (state.autoSync) {
      for (let p = s.startPage; p <= s.endPage; p++) {
        const surahsOnPage = SURAHS.filter(x => p >= x.startPage && p <= x.endPage);
        const allDone = surahsOnPage.every(x => (x.id === surahId ? true : state.memorizedSurahs[x.id]));
        if (allDone) {
          state.memorizedPages[p] = true;
        }
      }
    }

    showToast(tr('toast_surah_completed', { name: s.name }), {
      actionText: tr('toast_undo', 'تراجع ↩️'),
      onAction: () => toggleSurah(surahId, { isUndo: true }),
      duration: 5000
    });
  } else {
    // 2. Unmarking the surah:
    delete state.memorizedSurahs[surahId];

    if (state.autoSync) {
      const snapshot = state.surahSnapshots && state.surahSnapshots[surahId];
      if (snapshot) {
        // We have a prior snapshot: RESTORE previous pages and ayahs!
        const prevPagesSet = new Set(snapshot.pages || []);
        for (let p = s.startPage; p <= s.endPage; p++) {
          if (prevPagesSet.has(p)) {
            // Keep previously memorized page intact
            state.memorizedPages[p] = true;
          } else {
            // Check if another completed surah is on this page
            const otherSurahsOnPage = SURAHS.filter(x => x.id !== surahId && p >= x.startPage && p <= x.endPage);
            const otherDone = otherSurahsOnPage.length > 0 && otherSurahsOnPage.every(x => state.memorizedSurahs[x.id]);
            if (!otherDone) {
              delete state.memorizedPages[p];
            }
          }
        }
        if (snapshot.ayahs && snapshot.ayahs > 0) {
          state.ayahs[surahId] = snapshot.ayahs;
        }
        const restoredCount = (snapshot.pages || []).length;
        delete state.surahSnapshots[surahId];

        showToast(
          restoredCount > 0
            ? tr('toast_surah_unmarked_restored', { name: s.name, count: formatStdNum(restoredCount) })
            : tr('toast_surah_unmarked', { name: s.name })
        );
      } else {
        // No snapshot recorded (e.g. legacy completion):
        const totalPages = (s.endPage - s.startPage + 1);
        const finalizeLegacyUnmark = (shouldClearPages) => {
          if (shouldClearPages) {
            for (let p = s.startPage; p <= s.endPage; p++) {
              const otherSurahsOnPage = SURAHS.filter(x => x.id !== surahId && p >= x.startPage && p <= x.endPage);
              const otherDone = otherSurahsOnPage.length > 0 && otherSurahsOnPage.every(x => state.memorizedSurahs[x.id]);
              if (!otherDone) {
                delete state.memorizedPages[p];
              }
            }
          }
          saveState();
          if (typeof renderAll === 'function') renderAll();
          showToast(tr('toast_surah_unmarked', { name: s.name }));
        };

        if (totalPages > 1 && !options.silent && !options.isUndo && typeof showConfirmModal === 'function') {
          showConfirmModal({
            title: `إلغاء إتمام سورة ${s.name}`,
            message: `هل ترغب في إلغاء حفظ صفحات سورة ${s.name} (${formatStdNum(s.startPage)} - ${formatStdNum(s.endPage)}) أيضاً؟`,
            confirmText: 'حذف الصفحات',
            cancelText: 'إبقاء الصفحات',
            onConfirm: () => finalizeLegacyUnmark(true),
            onCancel: () => finalizeLegacyUnmark(false)
          });
          return;
        }
        finalizeLegacyUnmark(true);
        return;
      }
    } else {
      showToast(tr('toast_surah_unmarked', { name: s.name }));
    }
  }

  saveState();
  if (typeof renderAll === 'function') renderAll();
}

function setAyahs(surahId, v) {
  const s = SURAHS.find(x => x.id === surahId);
  if (!s) return;
  const n = Math.min(s.ayahs, Math.max(0, parseInt(v) || 0));
  if (v === '' || n === 0) delete state.ayahs[surahId];
  else state.ayahs[surahId] = n;
  saveState();
  if (typeof renderAll === 'function') renderAll();
}

function togglePage(pageNum) {
  const isNowDone = !state.memorizedPages[pageNum];
  triggerHaptic(isNowDone ? 'medium' : 'light');
  if (isNowDone) {
    state.memorizedPages[pageNum] = true;
  } else {
    delete state.memorizedPages[pageNum];
  }

  if (state.surahSnapshots) {
    SURAHS.forEach(s => {
      if (pageNum >= s.startPage && pageNum <= s.endPage && state.surahSnapshots[s.id]) {
        delete state.surahSnapshots[s.id];
      }
    });
  }

  if (state.autoSync) {
    SURAHS.forEach(s => {
      if (pageNum >= s.startPage && pageNum <= s.endPage) {
        if (isNowDone) {
          let allPagesDone = true;
          for (let p = s.startPage; p <= s.endPage; p++) {
            if (!state.memorizedPages[p]) {
              allPagesDone = false;
              break;
            }
          }
          if (allPagesDone) {
            if (!state.memorizedSurahs[s.id]) state.reviews[s.id] = todayStr();
            state.memorizedSurahs[s.id] = true;
          }
        } else {
          delete state.memorizedSurahs[s.id];
        }
      }
    });
  }

  saveState();
  if (typeof renderAll === 'function') renderAll();
}

function updateCardDate() {
  const el = document.getElementById('cardDateDisplay');
  if (!el) return;
  const now = new Date();
  const lang = (typeof getAppLanguage === 'function') ? getAppLanguage() : 'ar';
  const localeMap = { ar: 'ar-EG-u-nu-latn', en: 'en-US', it: 'it-IT' };
  const loc = localeMap[lang] || 'ar-EG-u-nu-latn';
  const greg = now.toLocaleDateString(loc, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  let text = greg;
  try {
    const hijLoc = lang === 'ar' ? 'ar-SA-u-ca-islamic-umalqura-nu-latn' : `${loc}-u-ca-islamic-umalqura`;
    const hij = now.toLocaleDateString(hijLoc, { day: 'numeric', month: 'long', year: 'numeric' });
    if (hij) text += ' • ' + hij;
  } catch (e) { }
  el.textContent = text;
}

function updateStudentNameDisplay() {
  const container = document.getElementById('cardStudentNameContainer');
  const display = document.getElementById('cardStudentNameDisplay');
  if (!container || !display) return;
  if (state.userName && state.userName.trim()) {
    display.textContent = state.userName.trim();
    container.classList.remove('hidden');
  } else {
    container.classList.add('hidden');
  }
}

function updateMetrics() {
  updateCardDate();
  updateStudentNameDisplay();
  const memorizedPagesCount = Object.keys(state.memorizedPages).length;
  const memorizedSurahsCount = Object.keys(state.memorizedSurahs).length;

  let totalAyahs = 0;
  SURAHS.forEach(s => {
    if (state.memorizedSurahs[s.id]) {
      totalAyahs += s.ayahs;
    } else if (state.ayahs[s.id] > 0) {
      totalAyahs += Math.min(state.ayahs[s.id], s.ayahs);
    } else {
      const totalPages = (s.endPage - s.startPage + 1);
      if (totalPages > 1) {
        let donePages = 0;
        for (let p = s.startPage; p <= s.endPage; p++) {
          if (state.memorizedPages[p]) donePages++;
        }
        if (donePages > 0) {
          totalAyahs += Math.round((donePages / totalPages) * s.ayahs);
        }
      }
    }
  });
  totalAyahs = Math.min(totalAyahs, 6236);

  let completedAjzaCount = 0;
  AJZA.forEach(j => {
    let pagesCount = 0;
    const total = (j.end - j.start + 1);
    for (let p = j.start; p <= j.end; p++) {
      if (state.memorizedPages[p]) pagesCount++;
    }
    if (pagesCount === total) completedAjzaCount++;
  });

  const pagePercent = ((memorizedPagesCount / 604) * 100).toFixed(1);

  const elOverall = document.getElementById('statOverallPercent');
  if (elOverall) elOverall.textContent = `${pagePercent}%`;
  const elProgress = document.getElementById('statProgressBar');
  if (elProgress) elProgress.style.width = `${pagePercent}%`;

  const elPagesMem = document.getElementById('statPagesMemorized');
  if (elPagesMem) elPagesMem.textContent = formatStdNum(memorizedPagesCount);
  const elSurahsMem = document.getElementById('statSurahsMemorized');
  if (elSurahsMem) elSurahsMem.textContent = formatStdNum(memorizedSurahsCount);
  const elJuzComp = document.getElementById('statJuzCompleted');
  if (elJuzComp) elJuzComp.textContent = formatStdNum(completedAjzaCount);
  const elAyahsMem = document.getElementById('statAyahsMemorized');
  if (elAyahsMem) elAyahsMem.textContent = formatStdNum(totalAyahs);

  const pagesLeft = 604 - memorizedPagesCount;
  const numPagesLeft = (typeof formatStdNum === 'function') ? formatStdNum(pagesLeft) : pagesLeft;
  const elRemNotice = document.getElementById('statRemainingNotice');
  if (elRemNotice) {
    if (pagesLeft === 0) {
      elRemNotice.textContent = (typeof t === 'function') ? t('khatm_congrats') : "ما شاء الله! تبارك الرحمن أتممت حفظ القرآن كاملاً 🎉";
    } else {
      elRemNotice.textContent = (typeof t === 'function')
        ? t('pages_remaining_notice', { count: numPagesLeft })
        : `باقي ${numPagesLeft} صفحة`;
    }
  }

  const elCardPct = document.getElementById('cardPercentDisplay');
  if (elCardPct) elCardPct.textContent = `${pagePercent}%`;
  const cardProgressBar = document.getElementById('cardProgressBar');
  if (cardProgressBar) cardProgressBar.style.width = `${pagePercent}%`;
  const cardProgressLabel = document.getElementById('cardProgressLabel');
  if (cardProgressLabel) {
    const numCurr = (typeof formatStdNum === 'function') ? formatStdNum(memorizedPagesCount) : memorizedPagesCount;
    cardProgressLabel.textContent = (typeof t === 'function')
      ? t('card_progress_label', { current: numCurr, total: 604 })
      : `${numCurr} من 604 صفحة`;
  }
  const cardRemainingNotice = document.getElementById('cardRemainingNotice');
  if (cardRemainingNotice) {
    if (pagesLeft === 0) {
      cardRemainingNotice.textContent = (typeof t === 'function') ? t('khatm_completed_badge') : "تم الختم بحمد الله 🎉";
    } else {
      cardRemainingNotice.textContent = (typeof t === 'function')
        ? t('card_remaining_pages', { count: numPagesLeft })
        : `باقي ${numPagesLeft} صفحة`;
    }
  }
  const elCardAyahs = document.getElementById('cardAyahsDisplay');
  if (elCardAyahs) elCardAyahs.textContent = formatStdNum(totalAyahs);
  const elCardPages = document.getElementById('cardPagesDisplay');
  if (elCardPages) elCardPages.textContent = formatStdNum(memorizedPagesCount);
  const elCardSurahs = document.getElementById('cardSurahsDisplay');
  if (elCardSurahs) elCardSurahs.textContent = formatStdNum(memorizedSurahsCount);
  const elCardJuz = document.getElementById('cardJuzDisplay');
  if (elCardJuz) elCardJuz.textContent = formatStdNum(completedAjzaCount);
}

function setGoal(v) {
  const num = parseFloat(String(v).replace(',', '.')) || 0;
  state.goal = Math.min(604, Math.max(0, Math.round(num * 100) / 100));
  saveState();
  if (typeof renderPlanner === 'function') renderPlanner();
}

function setDailyGoal(v) {
  const num = parseFloat(String(v).replace(',', '.')) || 0;
  const daily = Math.min(100, Math.max(0, num));
  const days = state.studyDays || 7;
  state.goal = Math.min(604, Math.max(0, Math.round(daily * days * 100) / 100));
  saveState();
  if (typeof renderPlanner === 'function') renderPlanner();
}

function setStudyDays(v) {
  state.studyDays = Math.min(7, Math.max(1, parseInt(v) || 7));
  saveState();
  if (typeof renderPlanner === 'function') renderPlanner();
}

function getFirstActiveDate() {
  const activeDates = [];
  if (state.log) {
    for (const k in state.log) {
      if (state.log[k] > 0) activeDates.push(k);
    }
  }
  if (state.reviewLog) {
    for (const k in state.reviewLog) {
      if (state.reviewLog[k] > 0) activeDates.push(k);
    }
  }
  if (activeDates.length === 0) return null;
  activeDates.sort();
  return activeDates[0];
}

function setRecoveryMode(mode) {
  state.recoveryMode = mode === 'manual' ? 'manual' : 'auto';
  saveState();
  if (typeof renderAll === 'function') renderAll();
  else if (typeof renderPlanner === 'function') renderPlanner();
  showToast(state.recoveryMode === 'auto'
    ? tr('toast_recovery_auto_on', 'تم تفعيل الاستدراك التلقائي ⚡')
    : tr('toast_recovery_manual_on', 'تم تفعيل الاستدراك اليدوي 🖐️'));
}

function applyManualRecovery(dateKey) {
  const t = todayStr();
  const firstActive = getFirstActiveDate();

  if (!firstActive || dateKey < firstActive) {
    showToast(tr('toast_recovery_before_start', 'هذا اليوم يسبق تاريخ انطلاقتك في الحفظ؛ لا يتطلب استدراكاً ✨'));
    return;
  }
  if (dateKey >= t) {
    showToast(tr('toast_recovery_past_only', 'الاستدراك مخصص للأيام السابقة فقط؛ سجّل ورد اليوم مباشرة'));
    return;
  }
  if (state.recoveredDates && state.recoveredDates[dateKey]) {
    showToast(tr('toast_recovery_already_done', 'هذا اليوم مستدرك ومحمي بالفعل 🛡️'));
    return;
  }
  if ((state.recoveryDays || 0) <= 0) {
    showToast(tr('toast_recovery_zero_credit', 'رصيدك من أيام الاستدراك 0 يوم. التزم أسبوعاً لكسب يوم تعويض جديد 🛡️'));
    return;
  }

  if (!state.recoveredDates) state.recoveredDates = {};
  state.recoveredDates[dateKey] = true;
  state.recoveryDays = Math.max(0, state.recoveryDays - 1);
  saveState();
  if (typeof renderAll === 'function') renderAll();
  else if (typeof renderPlanner === 'function') renderPlanner();
  showToast(tr('toast_recovery_applied', { date: dateKey, left: state.recoveryDays }));
}

function cancelManualRecovery(dateKey) {
  if (!state.recoveredDates || !state.recoveredDates[dateKey]) return;
  delete state.recoveredDates[dateKey];
  state.recoveryDays = (state.recoveryDays || 0) + 1;
  saveState();
  if (typeof renderAll === 'function') renderAll();
  else if (typeof renderPlanner === 'function') renderPlanner();
  showToast(tr('toast_recovery_cancelled', { date: dateKey }));
}

function toggleReviewDay(key) {
  const t = todayStr();
  if (key > t) {
    showToast(tr('toast_review_future_blocked', 'لا يمكن تسجيل مراجعة لأيام قادمة'));
    return;
  }
  if (key < t) {
    const firstActive = getFirstActiveDate();
    if (!firstActive || key < firstActive) {
      showToast(tr('toast_recovery_before_start', 'هذا اليوم يسبق تاريخ انطلاقتك في الحفظ؛ لا يؤثر على سلسلتك ✨'));
      return;
    }
    if (state.recoveredDates && state.recoveredDates[key]) {
      cancelManualRecovery(key);
      return;
    }
    if ((state.log[key] || 0) > 0 || !!state.reviewLog[key]) {
      showToast(tr('toast_day_already_done', 'هذا اليوم منجز بالفعل ومسجل في سجلك ✓'));
      return;
    }
    applyManualRecovery(key);
    return;
  }
  if (state.reviewLog[key]) {
    delete state.reviewLog[key];
    if (state.hifzPlan && state.hifzPlan.reviewCheckpoints && state.hifzPlan.reviewCheckpoints[key]) {
      delete state.hifzPlan.reviewCheckpoints[key];
    }
    showToast(tr('toast_review_cancelled_today', 'تم إلغاء المراجعة لهذا اليوم'));
  } else {
    state.reviewLog[key] = 1;
    showToast(tr('toast_review_logged_today', 'تم تسجيل المراجعة لهذا اليوم'));
  }
  saveState();
  if (typeof renderPlanner === 'function') renderPlanner();
  if (typeof renderTodayHifzPlan === 'function') renderTodayHifzPlan();
  if (typeof renderTodaySummary === 'function') renderTodaySummary();
}

function toggleReviewDayOption(n) {
  const i = state.reviewDays.indexOf(n);
  if (i >= 0) state.reviewDays.splice(i, 1);
  else state.reviewDays.push(n);
  saveState();
  if (typeof renderPlanner === 'function') renderPlanner();
  if (typeof renderTodayHifzPlan === 'function') renderTodayHifzPlan();
  if (typeof renderTodaySummary === 'function') renderTodaySummary();
}

function markAllReviewed() {
  const t = todayStr();
  SURAHS.forEach(s => {
    if (!state.memorizedSurahs[s.id]) return;
    const last = state.reviews[s.id];
    const interval = (state.surahIntervals && state.surahIntervals[s.id]) || REVIEW_DAYS;
    if (!last || daysBetween(last, t) >= interval) state.reviews[s.id] = t;
  });
  state.reviewLog[t] = (state.reviewLog[t] || 0) + 1;
  saveState();
  if (typeof renderPlanner === 'function') renderPlanner();
  if (typeof renderDailyWard === 'function') renderDailyWard();
  showToast(tr('toast_all_overdue_reviewed', 'تم تسجيل مراجعة جميع السور المتأخرة'));
}

function bulkMarkAllDueReviewed() {
  const t = todayStr();
  const { due } = getDueReviewSurahs();
  if (!due || due.length === 0) {
    showToast(tr('toast_no_due_surahs', 'لا توجد سور مستحقة للمراجعة حالياً'));
    return;
  }
  due.forEach(s => {
    state.reviews[s.id] = t;
  });
  state.reviewLog[t] = (state.reviewLog[t] || 0) + 1;
  saveState();
  if (typeof renderAll === 'function') renderAll();
  else {
    if (typeof renderPlanner === 'function') renderPlanner();
    if (typeof renderDailyWard === 'function') renderDailyWard();
  }
  if (typeof launchConfetti === 'function') launchConfetti();
  showToast(tr('toast_bulk_due_reviewed', { count: due.length }));
}

function markReviewed(id) {
  rateSurahReview(id, (state.surahIntervals && state.surahIntervals[id]) || REVIEW_DAYS, 'متوسط');
}

function rateSurahReview(id, intervalDays, ratingLabel) {
  if (!state.surahIntervals) state.surahIntervals = {};
  state.surahIntervals[id] = intervalDays;
  state.reviews[id] = todayStr();
  state.reviewLog[todayStr()] = (state.reviewLog[todayStr()] || 0) + 1;
  saveState();
  if (typeof renderPlanner === 'function') renderPlanner();
  if (typeof renderDailyWard === 'function') renderDailyWard();
  const s = SURAHS.find(x => x.id === id);
  showToast(tr('toast_surah_reviewed_next', { name: s ? s.name : '', days: intervalDays }));
}

function getStreak() {
  const t = todayStr();
  if (!state.recoveredDates) state.recoveredDates = {};
  if (typeof state.recoveryDays !== 'number') state.recoveryDays = 1;
  if (typeof state.lastAwardedMilestone !== 'number') state.lastAwardedMilestone = 0;
  if (!state.recoveryMode) state.recoveryMode = 'auto';

  const firstActive = getFirstActiveDate();
  if (!firstActive) return 0;

  const isActive = k => (state.log[k] > 0 || !!state.reviewLog[k] || !!state.recoveredDates[k]);

  // Start from today if active; otherwise check yesterday
  let cur = isActive(t) ? new Date(t + 'T00:00:00') : addDays(t, -1);
  let streak = 0;
  let safety = 0;

  while (safety < 1000) {
    const k = dayKey(cur);

    // CRITICAL: Stop if day is earlier than the first active date of the user!
    if (k < firstActive) break;

    if (isActive(k)) {
      streak++;
      cur.setDate(cur.getDate() - 1);
    } else {
      // k is a missed day that occurred strictly AFTER firstActive
      if (state.recoveryMode === 'auto' && k > firstActive && state.recoveryDays > 0 && !state.recoveredDates[k]) {
        state.recoveredDates[k] = true;
        state.recoveryDays = Math.max(0, state.recoveryDays - 1);
        streak++;
        cur.setDate(cur.getDate() - 1);
        try { saveState(); } catch (e) { }
      } else {
        // In manual mode, or out of recovery days: the streak breaks here!
        break;
      }
    }
    safety++;
  }

  // Award 1 recovery day for every completed perfect 7-day streak milestone:
  const completedWeeks = Math.floor(streak / 7);
  if (completedWeeks > state.lastAwardedMilestone) {
    const newlyEarned = completedWeeks - state.lastAwardedMilestone;
    state.recoveryDays += newlyEarned;
    state.lastAwardedMilestone = completedWeeks;
    try { saveState(); } catch (e) { }
  }

  return streak;
}

function getStreakMotivator(streak) {
  const tiers = [
    { min: 0, max: 2, titleKey: 'tier_0_title', quoteKey: 'tier_0_quote', encouragementKey: 'tier_0_encouragement', title: "بداية مباركة", icon: "🌱", next: 3, quote: "«أَحَبُّ الأَعْمَالِ إِلَى اللهِ أَدْوَمُهَا وَإِنْ قَلَّ»", encouragement: "بداية الغيث قطرة.. ثباتك اليوم يشعل شعلة الحفظ المستمر!" },
    { min: 3, max: 6, titleKey: 'tier_1_title', quoteKey: 'tier_1_quote', encouragementKey: 'tier_1_encouragement', title: "شعلة العزيمة", icon: "🔥", next: 7, quote: "«مَنْ سَلَكَ طَرِيقًا يَلْتَمِسُ فِيهِ عِلْمًا سَهَّلَ اللهُ لَهُ بِهِ طَرِيقًا إِلَى الجَنَّةِ»", encouragement: "أوقدتَ شعلة الهمة! بضع خطوات تفصلك عن أسبوع الثبات الأول!" },
    { min: 7, max: 13, titleKey: 'tier_2_title', quoteKey: 'tier_2_quote', encouragementKey: 'tier_2_encouragement', title: "أسبوع الثبات", icon: "🌿", next: 14, quote: "«يُقَالُ لِصَاحِبِ الْقُرْآنِ: اقْرَأْ وَارْتَقِ وَرَتِّلْ»", encouragement: "ما شاء الله! أسبوع كامل في رحاب كتاب الله.. واصل لأسبوعين!" },
    { min: 14, max: 20, titleKey: 'tier_3_title', quoteKey: 'tier_3_quote', encouragementKey: 'tier_3_encouragement', title: "نور المداومة", icon: "✨", next: 21, quote: "«الْمَاهِرُ بِالْقُرْآنِ مَعَ السَّفَرَةِ الْكِرَامِ الْبَرَرَةِ»", encouragement: "أسبوعان متتاليان! النور يزداد والبركة تتنزل، واصل لترسيخ العادة!" },
    { min: 21, max: 29, titleKey: 'tier_4_title', quoteKey: 'tier_4_quote', encouragementKey: 'tier_4_encouragement', title: "عادة راسخة", icon: "💎", next: 30, quote: "«إِنَّ الَّذِينَ يَتْلُونَ كِتَابَ اللَّهِ... يَرْجُونَ تِجَارَةً لَّن تَبُورَ»", encouragement: "21 يوماً من الثبات! صنعت عادة قرآنية متأصلة، شهر النور قريب!" },
    { min: 30, max: 59, titleKey: 'tier_5_title', quoteKey: 'tier_5_quote', encouragementKey: 'tier_5_encouragement', title: "شهر النور", icon: "🌙", next: 60, quote: "«خَيْرُكُمْ مَنْ تَعَلَّمَ القُرْآنَ وَعَلَّمَهُ»", encouragement: "مبارك إتمام شهر كامل من صحبة القرآن! همتك تعانق السحاب!" },
    { min: 60, max: 99, titleKey: 'tier_6_title', quoteKey: 'tier_6_quote', encouragementKey: 'tier_6_encouragement', title: "همة الصالحين", icon: "🏆", next: 100, quote: "«اقْرَءُوا الْقُرْآنَ فَإِنَّهُ يَأْتِي يَوْمَ الْقِيَامَةِ شَفِيعًا لِأَصْحَابِهِ»", encouragement: "همة عالية تبلغ الجبال! خطوات يسيرة تفصلك عن نادي المئة وتاج الوقار!" },
    { min: 100, max: Infinity, titleKey: 'tier_7_title', quoteKey: 'tier_7_quote', encouragementKey: 'tier_7_encouragement', title: "تاج الوقار", icon: "👑", next: null, quote: "«يُوضَعُ عَلَى رَأْسِهِ تَاجُ الْوَقَارِ»", encouragement: "أكثر من 100 يوم! هنيئاً لك هذه الصحبة المباركة لكتاب الله عز وجل." }
  ];

  const rawCurrent = tiers.find(t => streak >= t.min && streak <= t.max) || tiers[0];
  const current = {
    ...rawCurrent,
    title: (typeof t === 'function' && rawCurrent.titleKey) ? t(rawCurrent.titleKey, rawCurrent.title) : rawCurrent.title,
    quote: (typeof t === 'function' && rawCurrent.quoteKey) ? t(rawCurrent.quoteKey, rawCurrent.quote) : rawCurrent.quote,
    encouragement: (typeof t === 'function' && rawCurrent.encouragementKey) ? t(rawCurrent.encouragementKey, rawCurrent.encouragement) : rawCurrent.encouragement
  };

  let progressToNext = 100;
  let daysRemaining = 0;
  let nextTier = null;

  if (rawCurrent.next !== null) {
    const rawNext = tiers.find(t => t.min === rawCurrent.next);
    if (rawNext) {
      nextTier = {
        ...rawNext,
        title: (typeof t === 'function' && rawNext.titleKey) ? t(rawNext.titleKey, rawNext.title) : rawNext.title,
        quote: (typeof t === 'function' && rawNext.quoteKey) ? t(rawNext.quoteKey, rawNext.quote) : rawNext.quote,
        encouragement: (typeof t === 'function' && rawNext.encouragementKey) ? t(rawNext.encouragementKey, rawNext.encouragement) : rawNext.encouragement
      };
    }
    const span = rawCurrent.next - rawCurrent.min;
    const progress = streak - rawCurrent.min;
    progressToNext = Math.min(100, Math.max(0, Math.round((progress / span) * 100)));
    daysRemaining = Math.max(1, rawCurrent.next - streak);
  }

  return {
    streak,
    current,
    nextTier,
    progressToNext,
    daysRemaining
  };
}

function normalizeHifzPlan(raw) {
  const p = raw && typeof raw === 'object' ? raw : {};
  return {
    enabled: Boolean(p.enabled),
    startPage: Math.min(604, Math.max(1, parseInt(p.startPage) || 1)),
    pagesPerDay: Math.min(20, Math.max(0.25, Math.round((parseFloat(p.pagesPerDay) || 1) * 100) / 100)),
    startDate: typeof p.startDate === 'string' ? p.startDate : '',
    partialProgress: (p.partialProgress && typeof p.partialProgress === 'object') ? p.partialProgress : {},
    dailyCompletions: (p.dailyCompletions && typeof p.dailyCompletions === 'object') ? p.dailyCompletions : {},
    reviewCheckpoints: (p.reviewCheckpoints && typeof p.reviewCheckpoints === 'object') ? p.reviewCheckpoints : {}
  };
}

function saveHifzPlan(config) {
  const cur = normalizeHifzPlan(state.hifzPlan);
  const next = normalizeHifzPlan({
    ...cur,
    ...config,
    startDate: (config && config.startDate) ? config.startDate : (cur.startDate || todayStr())
  });
  state.hifzPlan = next;
  if (next.enabled && next.pagesPerDay > 0) {
    const days = state.studyDays || 7;
    state.goal = Math.min(604, Math.max(0, Math.round(next.pagesPerDay * days * 100) / 100));
  }
  saveState();
  if (typeof renderAll === 'function') renderAll();
}

function disableHifzPlan() {
  state.hifzPlan = normalizeHifzPlan({ ...state.hifzPlan, enabled: false });
  saveState();
  if (typeof renderAll === 'function') renderAll();
}

function getTodayHifzAssignment() {
  const plan = normalizeHifzPlan(state.hifzPlan);
  if (!plan.enabled) return { enabled: false };

  const t = todayStr();
  const todayDow = new Date().getDay();
  const isReviewDay = Array.isArray(state.reviewDays) && state.reviewDays.includes(todayDow);

  if (isReviewDay) {
    const checkpoints = plan.reviewCheckpoints || {};
    const prevDates = Object.keys(checkpoints).filter(d => d < t).sort();
    const prevReviewDate = prevDates.length ? prevDates[prevDates.length - 1] : '';

    const priorReviewedSet = new Set();
    prevDates.forEach(d => {
      const cp = checkpoints[d];
      if (cp && Array.isArray(cp.pages)) {
        cp.pages.forEach(p => priorReviewedSet.add(Number(p)));
      }
    });

    const reviewSet = new Set();
    Object.keys(plan.dailyCompletions || {}).forEach(d => {
      if (d > prevReviewDate && d <= t) {
        (plan.dailyCompletions[d] || []).forEach(p => {
          const num = typeof p === 'object' ? Number(p.page) : Number(p);
          if (num >= plan.startPage && num <= 604) reviewSet.add(num);
        });
      }
    });

    // Also include any pages memorized in the plan range since startPage not yet covered by a prior checkpoint
    for (let p = plan.startPage; p <= 604; p++) {
      if (state.memorizedPages[p] && !priorReviewedSet.has(p)) {
        reviewSet.add(p);
      }
    }

    const reviewPages = Array.from(reviewSet).sort((a, b) => a - b);
    const isReviewDoneToday = Boolean(checkpoints[t]) || Boolean((state.reviewLog || {})[t] > 0);

    return {
      enabled: true,
      isReviewDay: true,
      isReviewDoneToday,
      prevReviewDate,
      reviewPages,
      plan
    };
  }

  // Memorization Day: progress-based queue from startPage
  const todayDone = (plan.dailyCompletions && plan.dailyCompletions[t]) || [];
  if (todayDone.length > 0) {
    return {
      enabled: true,
      isReviewDay: false,
      isDoneToday: true,
      completedToday: todayDone,
      pages: [],
      plan
    };
  }

  const pace = plan.pagesPerDay || 1;
  if (pace < 1) {
    let targetPage = null;
    for (let p = plan.startPage; p <= 604; p++) {
      if (!state.memorizedPages[p]) {
        targetPage = p;
        break;
      }
    }
    if (!targetPage) {
      return { enabled: true, isReviewDay: false, isPlanFinished: true, pages: [], plan };
    }
    const doneFrac = Number((plan.partialProgress && plan.partialProgress[targetPage]) || 0);
    const totalParts = Math.max(2, Math.round(1 / pace));
    const partIndex = Math.min(totalParts, Math.floor(doneFrac / pace + 0.001) + 1);
    return {
      enabled: true,
      isReviewDay: false,
      isDoneToday: false,
      isFractional: true,
      partIndex,
      totalParts,
      pages: [targetPage],
      plan
    };
  }

  const countNeeded = Math.max(1, Math.round(pace));
  const pages = [];
  for (let p = plan.startPage; p <= 604 && pages.length < countNeeded; p++) {
    if (!state.memorizedPages[p]) {
      pages.push(p);
    }
  }

  if (pages.length === 0) {
    return { enabled: true, isReviewDay: false, isPlanFinished: true, pages: [], plan };
  }

  return {
    enabled: true,
    isReviewDay: false,
    isDoneToday: false,
    isFractional: false,
    pages,
    plan
  };
}

function markPageMemorizedWithSync(pageNum) {
  state.memorizedPages[pageNum] = true;
  if (state.autoSync) {
    SURAHS.forEach(s => {
      if (pageNum >= s.startPage && pageNum <= s.endPage) {
        let allPagesDone = true;
        for (let p = s.startPage; p <= s.endPage; p++) {
          if (!state.memorizedPages[p]) {
            allPagesDone = false;
            break;
          }
        }
        if (allPagesDone) {
          if (!state.memorizedSurahs[s.id]) state.reviews[s.id] = todayStr();
          state.memorizedSurahs[s.id] = true;
        }
      }
    });
  }
}

function completeTodayHifzAssignment() {
  const assignment = getTodayHifzAssignment();
  if (!assignment.enabled || assignment.isReviewDay || assignment.isDoneToday || assignment.isPlanFinished) return;
  const todayKey = todayStr();
  if (!state.hifzPlan.dailyCompletions) state.hifzPlan.dailyCompletions = {};
  if (!state.hifzPlan.partialProgress) state.hifzPlan.partialProgress = {};

  if (assignment.isFractional && assignment.pages.length === 1) {
    const p = assignment.pages[0];
    const pace = assignment.plan.pagesPerDay;
    const prevFrac = Number(state.hifzPlan.partialProgress[p] || 0);
    const nextFrac = Math.round((prevFrac + pace) * 100) / 100;

    if (nextFrac >= 0.99) {
      delete state.hifzPlan.partialProgress[p];
      markPageMemorizedWithSync(p);
      if (typeof launchConfetti === 'function') launchConfetti();
    } else {
      state.hifzPlan.partialProgress[p] = nextFrac;
    }
    state.hifzPlan.dailyCompletions[todayKey] = [{ page: p, part: assignment.partIndex, totalParts: assignment.totalParts }];
  } else {
    assignment.pages.forEach(p => markPageMemorizedWithSync(p));
    state.hifzPlan.dailyCompletions[todayKey] = assignment.pages.slice();
    if (typeof launchConfetti === 'function') launchConfetti();
  }

  if (typeof triggerHaptic === 'function') triggerHaptic('success');
  saveState();
  if (typeof renderAll === 'function') renderAll();
  if (typeof showToast === 'function') {
    showToast(typeof t === 'function' ? t('plan_today_completed_toast', 'ما شاء الله! تم تسجيل إنجاز ورد الحفظ اليومي ✨') : 'ما شاء الله! تم تسجيل إنجاز ورد الحفظ اليومي ✨');
  }
}

function completeTodayPlanReview() {
  const assignment = getTodayHifzAssignment();
  if (!assignment.enabled || !assignment.isReviewDay) return;
  const todayKey = todayStr();
  if (!state.hifzPlan.reviewCheckpoints) state.hifzPlan.reviewCheckpoints = {};
  state.hifzPlan.reviewCheckpoints[todayKey] = {
    pages: assignment.reviewPages.slice(),
    completedAt: Date.now()
  };
  state.reviewLog[todayKey] = (state.reviewLog[todayKey] || 0) + 1;
  if (typeof triggerHaptic === 'function') triggerHaptic('success');
  if (typeof launchConfetti === 'function') launchConfetti();
  saveState();
  if (typeof renderAll === 'function') renderAll();
  if (typeof showToast === 'function') {
    showToast(typeof t === 'function' ? t('plan_review_completed_toast', 'تم تسجيل مراجعة اليوم بنجاح! بارك الله في حفظك ✨') : 'تم تسجيل مراجعة اليوم بنجاح! بارك الله في حفظك ✨');
  }
}

if (typeof window !== 'undefined') {
  window.updateMetrics = updateMetrics;
  window.updateCardDate = updateCardDate;
  window.updateStudentNameDisplay = updateStudentNameDisplay;
  window.saveHifzPlan = saveHifzPlan;
  window.disableHifzPlan = disableHifzPlan;
  window.getTodayHifzAssignment = getTodayHifzAssignment;
  window.completeTodayHifzAssignment = completeTodayHifzAssignment;
  window.completeTodayPlanReview = completeTodayPlanReview;
}
