/**
 * Application Main Controller
 * UI Renderers, View Switchers, Event Listeners, Modals, PWA Lifecycle
 */

// ==========================================
// PWA & SERVICE WORKER SETUP
// ==========================================
let deferredPrompt = null;

(function setupPWA() {
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(err => {
      console.warn("SW registration note:", err);
    });
  }
})();

function isAppInstalled() {
  if (deferredPrompt) return false;
  const isStandalone = window.matchMedia('(display-mode: standalone)').matches
    || window.navigator.standalone === true
    || (document.referrer && document.referrer.includes('android-app://'));
  return isStandalone;
}

function updateInstallUI() {
  const isInstalled = isAppInstalled();
  const installBtn = document.getElementById('btnInstallApp');
  const installBtnText = document.getElementById('installBtnText');
  const banner = document.getElementById('installReminderBanner');

  if (installBtn) {
    if (isInstalled) {
      // Installed state: remove this button completely instead of making it smaller!
      installBtn.classList.remove('animate-pulse');
      installBtn.classList.add('hidden');
    } else {
      // Browser state (not installed): shows phone icon on mobile, plus text on larger screens
      installBtn.classList.remove('hidden');
      installBtn.className = "p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm shadow-emerald-900/30 transition active:scale-95 flex items-center gap-1 shrink-0 animate-pulse";
      installBtn.title = "تثبيت التطبيق على الشاشة الرئيسية";
      if (installBtnText) installBtnText.className = "hidden min-[480px]:inline";
    }
  }

  if (banner) {
    const isDismissed = sessionStorage.getItem('dismiss_install_banner') === 'true';
    if (isInstalled || isDismissed) {
      banner.classList.add('hidden');
    } else {
      banner.classList.remove('hidden');
    }
  }
}

// ==========================================
// COACH MARKS / SPOTLIGHT & POPOVERS TOUR
// ==========================================
const COACH_MARKS_STEPS = [
  {
    targetSelector: 'header',
    fallbackSelector: '#btnHeaderScrollTop',
    titleKey: 'tour_step_1_title',
    textKey: 'tour_step_1_text',
    badge: 'الخطوة 1 من 10',
    icon: 'compass',
    title: 'الشريط العلوي وأدوات التحكم والوصول السريع',
    text: 'الترويسة العلوية تمنحك وصولاً فورياً لاختبارات تمكين، تثبيت التطبيق، تصدير بطاقة الإنجاز، دفتر التثبيت، دليل التطبيق، تبديل النمط، وتبديل لغة الواجهة (عربي/EN/IT). كما يمكنك النقر على العنوان في أي وقت للصعود الفوري لأعلى الصفحة.',
    switchView: 'surah'
  },
  {
    targetSelector: '.lg\\:col-span-8',
    fallbackSelector: '#statProgressBar',
    titleKey: 'tour_step_2_title',
    textKey: 'tour_step_2_text',
    badge: 'الخطوة 2 من 10',
    icon: 'percent',
    title: 'لوحة إنجاز الحفظ ومسار الختم',
    text: 'تتابع هنا إجمالي تقدمك في حفظ القرآن الكريم (604 صفحة) بالنسبة المئوية الحية، مع شريط تقدم المسار المتبقي نحو الختم، وإحصائيات السور والأجزاء المكتملة وعدد الآيات المحفوظة.',
    switchView: 'surah'
  },
  {
    targetSelector: '#plannerCard',
    fallbackSelector: '#statRemainingNotice',
    titleKey: 'tour_step_3_title',
    textKey: 'tour_step_3_text',
    badge: 'الخطوة 3 من 10',
    icon: 'flame',
    title: 'شعلة الالتزام ورصيد أيام التعويض (Streak)',
    text: 'تابع التزامك اليومي وترقّ عبر 8 أوسمة نبوية متدرجة حتى تتوج بـ «👑 تاج الوقار». يحمي نظام التعويض سلسلتك من الانقطاع برصيد أيام تعويض (تلقائياً أو يدوياً) يزداد مع استمرارك كل 7 أسابيع.',
    switchView: 'today'
  },
  {
    targetSelector: '#dailyWardContainer',
    fallbackSelector: '#dailyWardCard',
    titleKey: 'tour_step_4_title',
    textKey: 'tour_step_4_text',
    badge: 'الخطوة 4 من 10',
    icon: 'calendar-check',
    title: 'الورد اليومي الذكي للمراجعة والحفظ',
    text: 'بطاقة ذكية تقترح عليك يومياً السور والصفحات المستحقة للمراجعة بناءً على خوارزمية التكرار المتباعد لمنع تفلت الحفظ، مع إمكانية تسجيل إنجاز مراجعة السورة بنقرة واحدة.',
    switchView: 'today'
  },
  {
    targetSelector: '#tabModeSurah',
    fallbackSelector: '.tab-btn',
    titleKey: 'tour_step_5_title',
    textKey: 'tour_step_5_text',
    badge: 'الخطوة 5 من 10',
    icon: 'layers',
    title: 'خيارات العرض والبحث الفوري والتصفية',
    text: 'تنقل بمرونة فائقة بين عرض السور (114)، شبكة الصفحات (604)، الأجزاء (30)، ومحرك تمكين بدون أي تمرير جانبي، مع شريط بحث فوري بالاسم أو الرقم أو الصفحة وفلاتر المحفوظ.',
    switchView: 'surah'
  },
  {
    targetSelector: '#surahGridContainer',
    fallbackSelector: '#viewSurahs',
    titleKey: 'tour_step_6_title',
    textKey: 'tour_step_6_text',
    badge: 'الخطوة 6 من 10',
    icon: 'check-circle-2',
    title: 'تسجيل الحفظ وجدولة المراجعة (SRS)',
    text: 'انقر على أي سورة لتحديد تمام حفظها، وقيّم جودة مراجعتك بثلاثة مستويات: (🟢 ممتاز 28 يوماً | 🟡 متوسط 14 يوماً | 🔴 يحتاج تثبيت 4 أيام) ليتولى النظام جدولة مراجعتها بدقة.',
    switchView: 'surah'
  },
  {
    targetSelector: '#viewPages',
    fallbackSelector: '#tabModePage',
    titleKey: 'tour_step_7_title',
    textKey: 'tour_step_7_text',
    badge: 'الخطوة 7 من 10',
    icon: 'layout-grid',
    title: 'شبكة الصفحات والتصفية وتحديد النطاق',
    text: 'استعرض صفحات المصحف الـ 604، وحدد حفظ أي صفحة بنقرة بحرية تامة، واستخدم أزرار التصفية السريعة (الكل، المحفوظ، غير المحفوظ)، أو أداة «نطاق الصفحات»، مع إمكانية الاختبار الفوري لكل صفحة بنقرة زر (🧠).',
    switchView: 'page'
  },
  {
    targetSelector: '#tabModePage',
    fallbackSelector: '#pageGridContainer',
    titleKey: 'tour_step_8_title',
    textKey: 'tour_step_8_text',
    badge: 'الخطوة 8 من 10',
    icon: 'volume-2',
    title: 'معاينة المصحف الشريف والتلاوة الصوتية',
    text: 'اضغط على زر العين (👁️) في أي صفحة لعرض مصحف المدينة عالي الدقة، مع مشغل صوتي لـ 9 قراء (الشيخ الحصري افتراضياً)، ومتابعة رقم الآية الدقيق في السورة وموقعها، وتقليب الصفحات بالسحب (Swipe) أو الأسهم.',
    switchView: 'page'
  },
  {
    targetSelector: '#viewTamkeen',
    fallbackSelector: '#tabModeTamkeen',
    titleKey: 'tour_step_9_title',
    textKey: 'tour_step_9_text',
    badge: 'الخطوة 9 من 10',
    icon: 'brain',
    title: 'منظومة «تَمْكِين» لاختبار وتثبيت الحفظ',
    text: 'محرك اختبارات تفاعلي لا نهائي للآيات بالرسم العثماني؛ يدعم اختبارات الآية التالية وتحديد السورة مع حصر الاختبار بدقة في الصفحة أو الجزء المختار أو الصفحات المحفوظة، وميزة حجب الخيارات للتسميع غيباً أولاً.',
    switchView: 'tamkeen'
  },
  {
    targetSelector: '#btnBackupCard',
    fallbackSelector: '#btnResetConfirm',
    titleKey: 'tour_step_10_title',
    textKey: 'tour_step_10_text',
    badge: 'الخطوة 10 من 10',
    icon: 'database',
    title: 'دفتر التثبيت والنسخ الاحتياطي وتصفير السجل',
    text: 'سجل أخطائك في تمكين يُحفظ تلقائياً في «دفتر التثبيت» للتركيز عليه. كما يمكنك حفظ نسخة احتياطية (JSON) واستعادتها في أي وقت، أو تصفير السجل بالكامل للبدء من جديد كأول استخدام.',
    switchView: 'surah'
  }
];

let currentCoachStep = 0;
let coachMarksActive = false;

function startCoachMarksTour(stepIndex = 0) {
  coachMarksActive = true;
  currentCoachStep = Math.max(0, Math.min(stepIndex, COACH_MARKS_STEPS.length - 1));
  const overlay = document.getElementById('coachMarksOverlay');
  if (!overlay) return;
  overlay.classList.remove('hidden');
  renderCoachStep();
}

function stopCoachMarksTour(markSeen = true) {
  coachMarksActive = false;
  const overlay = document.getElementById('coachMarksOverlay');
  if (overlay) overlay.classList.add('hidden');
  if (markSeen) {
    localStorage.setItem('itqan_tutorial_seen', 'true');
    const reminder = document.getElementById('newUserTutorialReminder');
    if (reminder) reminder.classList.add('hidden');
  }
}

function getVisibleTarget(step) {
  let el = document.querySelector(step.targetSelector);
  if (!el || el.offsetParent === null) {
    if (step.fallbackSelector) el = document.querySelector(step.fallbackSelector);
  }
  return el;
}

function renderCoachStep() {
  if (!coachMarksActive) return;
  const step = COACH_MARKS_STEPS[currentCoachStep];
  if (step.switchView && typeof switchMode === 'function') {
    switchMode(step.switchView, false);
  }
  const target = getVisibleTarget(step);
  const spotlight = document.getElementById('coachMarksSpotlight');
  const popover = document.getElementById('coachMarksPopover');
  const titleEl = document.getElementById('coachMarksTitle');
  const textEl = document.getElementById('coachMarksText');
  const badgeEl = document.getElementById('coachMarksBadge');
  const btnPrev = document.getElementById('btnCoachMarksPrev');
  const btnNext = document.getElementById('btnCoachMarksNext');
  const btnSkip = document.getElementById('btnCoachMarksSkip');
  const dotsContainer = document.getElementById('coachMarksDots');

  const lang = (typeof getAppLanguage === 'function') ? getAppLanguage() : 'ar';
  const isRTL = (lang === 'ar');

  const stepWord = (typeof t === 'function') ? t('step', 'الخطوة') : 'الخطوة';
  const ofWord = (typeof t === 'function') ? t('of_total', 'من') : 'من';
  if (badgeEl) {
    badgeEl.textContent = `${stepWord} ${currentCoachStep + 1} ${ofWord} ${COACH_MARKS_STEPS.length}`;
  }

  if (btnSkip) {
    btnSkip.textContent = (typeof t === 'function') ? t('skip_tour_btn', 'تخطي الجولة ✕') : 'تخطي الجولة ✕';
  }

  const stepTitle = (typeof t === 'function' && step.titleKey) ? t(step.titleKey, step.title) : step.title;
  const stepText = (typeof t === 'function' && step.textKey) ? t(step.textKey, step.text) : step.text;

  if (titleEl) {
    titleEl.innerHTML = `<i data-lucide="${step.icon}" class="w-4 h-4 text-gold-500 shrink-0"></i><span>${stepTitle}</span>`;
  }
  if (textEl) textEl.textContent = stepText;

  if (dotsContainer) {
    dotsContainer.innerHTML = COACH_MARKS_STEPS.map((_, i) => `
      <button type="button" onclick="startCoachMarksTour(${i})" class="h-2 rounded-full transition-all ${i === currentCoachStep ? 'w-5 bg-gold-500' : 'w-2 bg-slate-300 dark:bg-slate-700 hover:bg-slate-400'
      }" title="${stepWord} ${i + 1}"></button>
    `).join('');
  }

  const nextChevron = isRTL ? 'chevron-left' : 'chevron-right';
  const prevChevron = isRTL ? 'chevron-right' : 'chevron-left';

  if (btnPrev) {
    btnPrev.style.display = currentCoachStep === 0 ? 'none' : 'inline-flex';
    btnPrev.innerHTML = `<i data-lucide="${prevChevron}" class="w-3.5 h-3.5"></i><span>${t('prev', 'السابق')}</span>`;
  }

  if (btnNext) {
    if (currentCoachStep === COACH_MARKS_STEPS.length - 1) {
      btnNext.innerHTML = `<span>${t('finish_tour', 'إنهاء الجولة ✨')}</span>`;
      btnNext.className = "px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-gold-500 to-amber-500 hover:from-gold-600 hover:to-amber-600 text-slate-950 font-bold text-xs shadow-md transition active:scale-95 flex items-center gap-1";
    } else {
      btnNext.innerHTML = `<span>${t('next', 'التالي')}</span><i data-lucide="${nextChevron}" class="w-3.5 h-3.5"></i>`;
      btnNext.className = "px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-md transition active:scale-95 flex items-center gap-1";
    }
  }

  if (window.lucide) lucide.createIcons();

  if (target) {
    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      positionSpotlightAndPopover(target, spotlight, popover);
    }, 180);
  } else {
    centerSpotlightAndPopover(spotlight, popover);
  }
}

function positionSpotlightAndPopover(target, spotlight, popover) {
  if (!spotlight || !popover || !target) return;
  const r = target.getBoundingClientRect();
  const pad = 8;
  const spotTop = Math.max(0, r.top - pad);
  const spotLeft = Math.max(0, r.left - pad);
  const spotWidth = Math.min(window.innerWidth, r.width + pad * 2);
  const spotHeight = r.height + pad * 2;

  spotlight.style.top = `${spotTop}px`;
  spotlight.style.left = `${spotLeft}px`;
  spotlight.style.width = `${spotWidth}px`;
  spotlight.style.height = `${spotHeight}px`;

  const popWidth = Math.min(popover.offsetWidth || 360, window.innerWidth - 24);
  const popHeight = popover.offsetHeight || 190;

  let top;
  if (spotTop + spotHeight + popHeight + 20 < window.innerHeight) {
    top = spotTop + spotHeight + 12;
  } else if (spotTop - popHeight - 16 > 0) {
    top = spotTop - popHeight - 12;
  } else {
    top = Math.max(12, (window.innerHeight - popHeight) / 2);
  }

  let left = spotLeft + (spotWidth - popWidth) / 2;
  left = Math.max(12, Math.min(left, window.innerWidth - popWidth - 12));

  popover.style.top = `${top}px`;
  popover.style.left = `${left}px`;
}

function centerSpotlightAndPopover(spotlight, popover) {
  if (spotlight) {
    spotlight.style.top = '40%';
    spotlight.style.left = '50%';
    spotlight.style.width = '0px';
    spotlight.style.height = '0px';
  }
  if (popover) {
    const popWidth = Math.min(360, window.innerWidth - 24);
    const popHeight = 190;
    popover.style.top = `${(window.innerHeight - popHeight) / 2}px`;
    popover.style.left = `${(window.innerWidth - popWidth) / 2}px`;
  }
}

window.addEventListener('resize', () => {
  if (coachMarksActive) renderCoachStep();
});
window.addEventListener('scroll', () => {
  if (coachMarksActive) {
    const step = COACH_MARKS_STEPS[currentCoachStep];
    const target = getVisibleTarget(step);
    const spotlight = document.getElementById('coachMarksSpotlight');
    const popover = document.getElementById('coachMarksPopover');
    if (target && spotlight && popover) {
      positionSpotlightAndPopover(target, spotlight, popover);
    }
  }
}, { passive: true });

function checkNewUserTutorial() {
  const seen = localStorage.getItem('itqan_tutorial_seen') === 'true';
  const dismissedInSession = sessionStorage.getItem('dismiss_tutorial_prompt') === 'true';
  const reminder = document.getElementById('newUserTutorialReminder');
  if (reminder) {
    if (!seen && !dismissedInSession) {
      reminder.classList.remove('hidden');
    } else {
      reminder.classList.add('hidden');
    }
  }
}
window.startCoachMarksTour = startCoachMarksTour;
window.stopCoachMarksTour = stopCoachMarksTour;
window.openTutorial = startCoachMarksTour;
window.closeTutorial = stopCoachMarksTour;

async function triggerInstallFlow() {
  if (deferredPrompt) {
    try {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        updateInstallUI();
        showToast(t('toast_install_requested', 'تم طلب تثبيت التطبيق بنجاح!'));
      }
      deferredPrompt = null;
    } catch (e) {
      const installModal = document.getElementById('installAppModal');
      if (installModal) installModal.classList.remove('hidden');
    }
  } else {
    const installModal = document.getElementById('installAppModal');
    if (installModal) installModal.classList.remove('hidden');
  }
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  try { localStorage.removeItem('quran_app_installed'); } catch (e) { }
  updateInstallUI();
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  updateInstallUI();
  showToast(t('toast_install_completed', 'تم تثبيت التطبيق بنجاح على شاشتك الرئيسية!'));
});

// ==========================================
// UI RENDERERS: SURAHS, PAGES, JUZ
// ==========================================
function renderSurahs() {
  const container = document.getElementById('surahGridContainer');
  if (!container) return;
  const query = normAr(state.searchQuery);
  const filter = state.currentFilter;

  let list = SURAHS.filter(s => {
    const matchesQuery = !query || normAr(s.name).includes(query) ||
      s.id.toString() === query ||
      normAr(`جزء ${s.juz}`).includes(query) ||
      normAr(`صفحة ${s.startPage}`).includes(query);
    const isDone = !!state.memorizedSurahs[s.id];
    let matchesFilter = true;
    if (filter === 'memorized') matchesFilter = isDone;
    if (filter === 'unmemorized') matchesFilter = !isDone;
    return matchesQuery && matchesFilter;
  });

  const elCount = document.getElementById('filteredSurahCount');
  if (elCount) elCount.textContent = formatStdNum(list.length);

  if (list.length === 0) {
    container.innerHTML = `
      <div class="col-span-full py-10 text-center text-slate-400 font-sans">
        <i data-lucide="book-x" class="w-10 h-10 mx-auto mb-2 opacity-40"></i>
        <p class="text-xs sm:text-sm font-semibold">${t('no_results_found')}</p>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  container.innerHTML = list.map(s => {
    const isDone = !!state.memorizedSurahs[s.id];
    const totalPages = (s.endPage - s.startPage + 1);

    let pct = 0;
    let progressLabel = '';
    let pagesCount = 0;
    const pUnit = t('p_short');
    const ayahsDone = Math.min(s.ayahs, Math.max(0, (state.ayahs && state.ayahs[s.id]) || 0));

    for (let p = s.startPage; p <= s.endPage; p++) {
      if (state.memorizedPages[p]) pagesCount++;
    }

    if (isDone) {
      pct = 100;
      progressLabel = `100% (${formatStdNum(totalPages)}/${formatStdNum(totalPages)} ${pUnit})`;
    } else {
      const pagePct = totalPages > 1 ? Math.round((pagesCount / totalPages) * 100) : 0;
      const ayahPct = ayahsDone > 0 ? Math.round((ayahsDone / s.ayahs) * 100) : 0;

      if (ayahsDone > 0 && ayahPct >= pagePct) {
        pct = ayahPct;
        progressLabel = `${formatStdNum(pct)}% (${formatStdNum(ayahsDone)}/${formatStdNum(s.ayahs)} ${t('ayah')})`;
      } else {
        pct = pagePct;
        progressLabel = `${formatStdNum(pct)}% (${formatStdNum(pagesCount)}/${formatStdNum(totalPages)} ${pUnit})`;
      }
    }

    const hasStarted = !isDone && (pagesCount > 0 || ayahsDone > 0);

    const typeLabel = s.type === 'مكية' ? t('meccan') : t('medinan');
    let cardBgClass = "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-800 shadow-sm";
    let badgeStateHtml = `<span class="text-[10px] px-2 py-0.5 rounded-full ${s.type === 'مكية' ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300' : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'} font-semibold font-sans">${typeLabel}</span>`;
    let progressBarClass = "bg-emerald-600";

    if (isDone) {
      cardBgClass = "bg-emerald-50/80 dark:bg-emerald-950/40 border-emerald-400/80 dark:border-emerald-700 shadow-sm shadow-emerald-700/10";
      badgeStateHtml = `<span class="text-[10px] px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-bold border border-emerald-300/80 dark:border-emerald-800 flex items-center gap-1"><span>✓</span><span>${t('completed')}</span></span>`;
    } else if (hasStarted) {
      cardBgClass = "surah-card-in-progress shadow-sm shadow-amber-900/10";
      badgeStateHtml = `<span class="text-[10px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-bold border border-amber-300/80 dark:border-amber-800 flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse"></span><span>${t('in_progress')} (${formatStdNum(pct)}%)</span></span>`;
      progressBarClass = "bg-gradient-to-l from-amber-500 to-amber-600";
    }

    return `
      <div onclick="openPagePreview(${s.startPage})" class="cursor-pointer group relative p-3.5 rounded-2xl border transition-all duration-200 select-none active:scale-[0.99] touch-manipulation ${cardBgClass}" title="${t('browse_surah_title')}">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs font-sans shrink-0 ${isDone
        ? 'bg-emerald-700 text-white shadow-md shadow-emerald-700/30'
        : (hasStarted ? 'bg-amber-500 text-white shadow-md shadow-amber-600/30' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-950 group-hover:text-emerald-800 transition')
      }">
              ${formatStdNum(s.id)}
            </div>
            <div class="min-w-0">
              <div class="flex items-center gap-2 flex-wrap">
                <h4 class="font-bold text-slate-900 dark:text-white text-base group-hover:text-emerald-700 dark:group-hover:text-emerald-300 font-quran transition">
                  سُورَةُ ${s.name}
                </h4>
                ${badgeStateHtml}
              </div>
              <p class="text-xs text-slate-400 dark:text-slate-500 mt-0.5 font-sans">
                ${formatStdNum(s.ayahs)} ${t('ayahs')} • ${t('p_short')} ${formatStdNum(s.startPage)} - ${formatStdNum(s.endPage)} • ${t('juz')} ${formatStdNum(s.juz)}
              </p>
            </div>
          </div>

          <button type="button"
            onclick="event.stopPropagation(); toggleSurah(${s.id})"
            class="w-9 h-9 rounded-xl flex items-center justify-center transition-all duration-200 shrink-0 ${isDone
        ? 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-md shadow-emerald-700/30 active:scale-90 ring-2 ring-emerald-500/30'
        : 'border-2 border-slate-300 dark:border-slate-700 hover:border-emerald-600 dark:hover:border-emerald-400 text-slate-300 dark:text-slate-600 hover:text-emerald-700 dark:hover:text-emerald-400 bg-white/70 dark:bg-slate-800/70 active:scale-90'
      }"
            title="${isDone ? t('toggle_surah_undone') : t('toggle_surah_done')}"
            aria-label="${isDone ? t('toggle_surah_undone') : t('toggle_surah_done')}">
            <i data-lucide="check" class="w-4 h-4 stroke-[3] ${isDone ? '' : 'opacity-0 group-hover:opacity-40 transition-opacity'}"></i>
          </button>
        </div>

        <div class="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between font-sans gap-2 flex-wrap">
          <div class="flex items-center gap-2 flex-1 min-w-[120px]">
            <div class="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
              <div class="h-full ${progressBarClass} rounded-full transition-all duration-300" style="width: ${pct}%"></div>
            </div>
            <span class="text-[10px] text-slate-500 font-medium whitespace-nowrap">${progressLabel}</span>
          </div>

          <div class="flex items-center gap-1.5 shrink-0">
            <button type="button" onclick="event.stopPropagation(); triggerHaptic('light'); openPagePreview(${s.startPage})" title="${t('browse_surah_title')}" class="min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-emerald-50 dark:bg-slate-800 dark:hover:bg-emerald-950/50 text-slate-700 hover:text-emerald-800 dark:text-slate-300 dark:hover:text-emerald-300 border border-slate-200 dark:border-slate-700 transition active:scale-95 flex items-center gap-1.5">
              <i data-lucide="book-open" class="w-3.5 h-3.5 text-emerald-600"></i>
              <span>${t('mushaf')}</span>
            </button>
            <button type="button" onclick="event.stopPropagation(); triggerHaptic('light'); startTamkeenForSurah(${s.id})" title="${t('test_me')}" class="min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-800 dark:text-amber-300 border border-amber-300/80 dark:border-amber-800 transition active:scale-95 flex items-center gap-1.5">
              <i data-lucide="brain" class="w-3.5 h-3.5 text-amber-600"></i>
              <span>${t('test_me')}</span>
            </button>
          </div>
        </div>
        ${isDone ? '' : `
        <div onclick="event.stopPropagation()" class="mt-2.5 flex items-center gap-2 text-xs text-slate-500 font-sans">
          <span>${t('precise_ayahs')}</span>
          <input type="number" min="0" max="${s.ayahs}" inputmode="numeric" value="${state.ayahs[s.id] || ''}" placeholder="0" onchange="setAyahs(${s.id}, this.value)" class="w-16 min-h-[38px] px-2 py-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center text-sm font-bold text-slate-800 dark:text-white">
          <span>/ ${formatStdNum(s.ayahs)}</span>
        </div>
        `}
      </div>
    `;
  }).join('');
  lucide.createIcons();
}

function startTamkeenForSurah(surahId) {
  triggerHaptic('light');
  switchMode('tamkeen', true);
  if (typeof startTamkeenSpecificSurah === 'function') {
    startTamkeenSpecificSurah(surahId);
  }
}

function startTamkeenForPage(pageNum) {
  triggerHaptic('light');
  if (typeof closePagePreview === 'function') closePagePreview();
  switchMode('tamkeen', true);
  if (typeof startTamkeenSpecificPage === 'function') {
    startTamkeenSpecificPage(pageNum);
  }
}

function startTamkeenForJuz(juzNum) {
  triggerHaptic('light');
  switchMode('tamkeen', true);
  if (typeof startTamkeenSpecificJuz === 'function') {
    startTamkeenSpecificJuz(juzNum);
  }
}

function startTamkeenForCurrentPageRange() {
  const startInput = document.getElementById('rangeStartPage');
  const endInput = document.getElementById('rangeEndPage');
  if (!startInput || !endInput) return;
  const start = Math.max(1, Math.min(604, parseInt(startInput.value) || 1));
  const end = Math.max(1, Math.min(604, parseInt(endInput.value) || 604));
  const p1 = Math.min(start, end);
  const p2 = Math.max(start, end);
  triggerHaptic('light');
  switchMode('tamkeen', true);
  if (typeof tamkeenState !== 'undefined') {
    tamkeenState.singleSurahId = null;
    tamkeenState.singlePageNum = null;
    tamkeenState.singleJuzNum = null;
    tamkeenState.scope = 'page_range';
    tamkeenState.scopePageStart = p1;
    tamkeenState.scopePageEnd = p2;
    const pStart = document.getElementById('tamkeenPageStart');
    const pEnd = document.getElementById('tamkeenPageEnd');
    if (pStart) pStart.value = p1;
    if (pEnd) pEnd.value = p2;
    const scopeSelect = document.getElementById('tamkeenScopeSelect');
    if (scopeSelect) scopeSelect.value = 'page_range';
    if (typeof updateTamkeenScopeInputsVisibility === 'function') updateTamkeenScopeInputsVisibility();
    if (typeof nextTamkeenQuestion === 'function') nextTamkeenQuestion();
  }
}

function setPagesFilter(filter) {
  if (typeof triggerHaptic === 'function') triggerHaptic('light');
  state.currentFilter = filter;
  const select = document.getElementById('filterStatusSelect');
  if (select) select.value = filter;
  renderPages();
}

function updatePagesFilterUI() {
  const memorizedCount = Object.keys(state.memorizedPages || {}).length;
  const unmemorizedCount = 604 - memorizedCount;

  const countAll = document.getElementById('pagesCountAll');
  const countMem = document.getElementById('pagesCountMemorized');
  const countUnmem = document.getElementById('pagesCountUnmemorized');
  if (countAll) countAll.textContent = `(604)`;
  if (countMem) countMem.textContent = `(${formatStdNum(memorizedCount)})`;
  if (countUnmem) countUnmem.textContent = `(${formatStdNum(unmemorizedCount)})`;

  const btnAll = document.getElementById('btnPagesFilterAll');
  const btnMem = document.getElementById('btnPagesFilterMemorized');
  const btnUnmem = document.getElementById('btnPagesFilterUnmemorized');

  const filter = state.currentFilter || 'all';

  if (btnAll) {
    if (filter === 'all') {
      btnAll.className = "px-2.5 py-1 rounded-xl text-xs font-bold transition active:scale-95 flex items-center gap-1.5 bg-slate-800 text-white dark:bg-white dark:text-slate-900 shadow-xs";
    } else {
      btnAll.className = "px-2.5 py-1 rounded-xl text-xs font-bold transition active:scale-95 flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700";
    }
  }

  if (btnMem) {
    if (filter === 'memorized') {
      btnMem.className = "px-2.5 py-1 rounded-xl text-xs font-bold transition active:scale-95 flex items-center gap-1.5 bg-emerald-700 text-white shadow-xs";
    } else {
      btnMem.className = "px-2.5 py-1 rounded-xl text-xs font-bold transition active:scale-95 flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 border border-slate-200 dark:border-slate-700";
    }
  }

  if (btnUnmem) {
    if (filter === 'unmemorized') {
      btnUnmem.className = "px-2.5 py-1 rounded-xl text-xs font-bold transition active:scale-95 flex items-center gap-1.5 bg-amber-600 text-white shadow-xs";
    } else {
      btnUnmem.className = "px-2.5 py-1 rounded-xl text-xs font-bold transition active:scale-95 flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700";
    }
  }
}

window.startTamkeenForPage = startTamkeenForPage;
window.startTamkeenForJuz = startTamkeenForJuz;
window.startTamkeenForCurrentPageRange = startTamkeenForCurrentPageRange;
window.setPagesFilter = setPagesFilter;
window.updatePagesFilterUI = updatePagesFilterUI;

function renderPages() {
  const container = document.getElementById('pageGridContainer');
  if (!container) return;
  const query = normAr(state.searchQuery);
  const filter = state.currentFilter;
  updatePagesFilterUI();

  let totalVisiblePages = 0;
  let html = '';

  AJZA.forEach(j => {
    let juzPagesHtml = '';
    let juzDoneCount = 0;
    let juzVisibleCount = 0;
    const totalInJuz = (j.end - j.start + 1);
    const midPointPage = Math.ceil((j.start + j.end) / 2);
    const hizb1Num = (j.juz * 2) - 1;
    const hizb2Num = j.juz * 2;

    for (let p = j.start; p <= j.end; p++) {
      const isDone = !!state.memorizedPages[p];
      if (isDone) juzDoneCount++;

      const surahNames = getSurahsForPage(p);
      const juz = j.juz;

      let matches = true;
      if (query) {
        const matchNum = p.toString() === query;
        const matchSurah = normAr(surahNames).includes(query);
        const matchJuz = normAr(`جزء ${juz}`).includes(query) || juz.toString() === query;
        matches = matchNum || matchSurah || matchJuz;
      }
      if (filter === 'memorized' && !isDone) matches = false;
      if (filter === 'unmemorized' && isDone) matches = false;

      // Filtered view strictly displays matching pages
      if (!matches) continue;

      juzVisibleCount++;
      totalVisiblePages++;

      // Add Hizb 2 separator divider before the second half of the Juz in full view
      if (filter === 'all' && !query && p === midPointPage) {
        juzPagesHtml += `
          <div class="col-span-full my-2.5 py-1 px-3 rounded-lg bg-emerald-500/10 dark:bg-emerald-500/15 border border-emerald-500/20 flex items-center justify-between text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
            <span class="flex items-center gap-1.5">
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block"></span>
              ${t('hizb')} ${formatStdNum(hizb2Num)} (${t('second_half')})
            </span>
            <span class="text-[10px] font-normal opacity-75">${t('p_short')} ${formatStdNum(midPointPage)} - ${formatStdNum(j.end)}</span>
          </div>
        `;
      }

      juzPagesHtml += `
        <div 
          id="page-cell-${p}"
          onclick="togglePage(${p})" 
          title="${t('page')} ${formatStdNum(p)} | ${t('juz')} ${formatStdNum(juz)} | ${surahNames} (${isDone ? t('completed') : t('in_progress')})"
          class="page-box cursor-pointer relative group h-14 rounded-xl text-xs sm:text-sm font-bold flex flex-col items-center justify-between py-1.5 px-1 transition-all shadow-sm active:scale-95 touch-manipulation select-none ${isDone
          ? 'bg-emerald-700 text-white shadow-emerald-800/30'
          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-100 hover:text-emerald-900 dark:hover:bg-emerald-950 dark:hover:text-emerald-200 border border-slate-200/90 dark:border-slate-700'
        }">
          <span class="leading-none pt-0.5">${formatStdNum(p)}</span>
          <div class="flex items-center justify-between w-full px-0.5">
            <button type="button" onclick="event.stopPropagation(); openPagePreview(${p})" title="${t('mushaf')}" class="w-6 h-6 flex items-center justify-center rounded-lg ${isDone ? 'text-emerald-100 hover:bg-emerald-600' : 'text-slate-400 dark:text-slate-500 hover:text-emerald-700 dark:hover:text-gold-300 hover:bg-white/70 dark:hover:bg-slate-700'} transition active:scale-90">
              <i data-lucide="eye" class="w-3.5 h-3.5"></i>
            </button>
            <button type="button" onclick="event.stopPropagation(); startTamkeenForPage(${p})" title="${t('test_me')}" class="w-6 h-6 flex items-center justify-center rounded-lg ${isDone ? 'text-gold-300 hover:bg-emerald-600' : 'text-amber-500 hover:text-amber-600 hover:bg-white/70 dark:hover:bg-slate-700'} transition active:scale-90">
              <i data-lucide="brain" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      `;
    }

    // Skip displaying this Juz if no matching pages exist
    if (juzVisibleCount === 0) return;

    const juzPct = Math.round((juzDoneCount / totalInJuz) * 100);
    const isJuzComplete = juzDoneCount === totalInJuz;

    html += `
      <section id="juz-block-${j.juz}" class="bg-white/95 dark:bg-slate-900/95 border ${isJuzComplete ? 'border-emerald-500/60 shadow-emerald-900/10' : 'border-slate-200/90 dark:border-slate-800'} rounded-2xl p-3.5 sm:p-5 shadow-sm space-y-3 transition scroll-mt-28">
        <!-- رأس الجزء -->
        <div class="flex items-center justify-between flex-wrap gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800/80">
          <div class="flex items-center gap-2.5">
            <span class="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold ${isJuzComplete ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'}">
              ${formatStdNum(j.juz)}
            </span>
            <div>
              <div class="flex items-center gap-2">
                <h4 class="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">${t('juz')} ${formatStdNum(j.juz)}</h4>
                <span class="text-[11px] text-emerald-700 dark:text-emerald-400 font-quran font-normal">(${j.name})</span>
              </div>
              <p class="text-[10px] text-slate-400 font-sans">
                ${t('hizb')} ${formatStdNum(hizb1Num)}, ${formatStdNum(hizb2Num)} • ${t('pages')} ${formatStdNum(j.start)} - ${formatStdNum(j.end)}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2">
            <span class="text-xs font-bold px-2 py-0.5 rounded-full ${isJuzComplete ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400'}">
              ${formatStdNum(juzDoneCount)}/${formatStdNum(totalInJuz)} (${juzPct}%)
            </span>
            <div class="flex items-center gap-1.5">
              <button onclick="startTamkeenForJuz(${j.juz})" title="${t('test_juz')}" class="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900 text-xs font-bold transition active:scale-95 flex items-center gap-1">
                <i data-lucide="brain" class="w-3.5 h-3.5 text-amber-600"></i>
                <span>${t('test_me')}</span>
              </button>
              <button onclick="markWholeJuz(${j.juz}, true)" title="${t('mark_all_juz')}" class="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 text-xs font-bold transition active:scale-95">
                ${t('save')}
              </button>
              <button onclick="markWholeJuz(${j.juz}, false)" title="${t('unmark_all_juz')}" class="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 text-xs font-bold transition active:scale-95">
                ${t('cancel')}
              </button>
            </div>
          </div>
        </div>

        <!-- شبكة صفحات الجزء مع فواصل الأحزاب -->
        <div class="grid grid-cols-4 min-[440px]:grid-cols-5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10 gap-2">
          ${juzPagesHtml}
        </div>
      </section>
    `;
  });

  if (!html) {
    html = `
      <div class="text-center py-12 bg-white/70 dark:bg-slate-900/70 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 p-6 space-y-3">
        <i data-lucide="search-x" class="w-10 h-10 text-slate-400 mx-auto"></i>
        <h4 class="text-sm font-bold text-slate-700 dark:text-slate-300">${t('no_results_found')}</h4>
        <button type="button" onclick="setPagesFilter('all')" class="mt-2 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-sm transition active:scale-95">
          ${t('filter_btn_all')} (604)
        </button>
      </div>
    `;
  }

  container.innerHTML = html;
  lucide.createIcons();
  initJuzScrollObserver();
}

let juzScrollObserver = null;
let isUserSwipingJuzBar = false;
function initJuzScrollObserver() {
  if (juzScrollObserver) {
    juzScrollObserver.disconnect();
    juzScrollObserver = null;
  }
  if (typeof IntersectionObserver === 'undefined') return;
  const blocks = document.querySelectorAll('#pageGridContainer section[id^="juz-block-"]');
  if (!blocks.length) return;

  const jumperContainer = document.getElementById('juzJumpersContainer');
  const scroller = jumperContainer ? jumperContainer.parentElement : null;
  if (scroller && !scroller.dataset.swipeBound) {
    scroller.dataset.swipeBound = 'true';
    scroller.addEventListener('touchstart', () => { isUserSwipingJuzBar = true; }, { passive: true });
    scroller.addEventListener('touchend', () => { setTimeout(() => { isUserSwipingJuzBar = false; }, 400); }, { passive: true });
  }

  juzScrollObserver = new IntersectionObserver((entries) => {
    const visible = entries
      .filter(e => e.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
    if (!visible.length) return;
    const juzNum = visible[0].target.id.replace('juz-block-', '');
    document.querySelectorAll('#juzJumpersContainer button').forEach(b => b.classList.remove('juz-jumper-active'));
    const btn = document.getElementById(`juz-btn-${juzNum}`);
    if (btn) {
      btn.classList.add('juz-jumper-active');
      if (scroller && !isUserSwipingJuzBar) {
        const targetLeft = btn.offsetLeft - (scroller.clientWidth / 2) + (btn.offsetWidth / 2);
        scroller.scrollTo({ left: targetLeft, behavior: 'smooth' });
      }
    }
  }, { rootMargin: '-120px 0px -65% 0px', threshold: 0.01 });

  blocks.forEach(b => juzScrollObserver.observe(b));
}

function openJuzInPages(juzNum, startPage) {
  switchMode('page', true);
  setTimeout(() => jumpToPage(startPage, juzNum), 80);
}

function renderJuz() {
  const container = document.getElementById('juzCardsContainer');
  if (!container) return;

  container.innerHTML = AJZA.map(j => {
    const totalPages = (j.end - j.start + 1);
    let donePages = 0;
    for (let p = j.start; p <= j.end; p++) {
      if (state.memorizedPages[p]) donePages++;
    }
    const pct = Math.round((donePages / totalPages) * 100);
    const isComplete = donePages === totalPages;

    return `
      <div onclick="openJuzInPages(${j.juz}, ${j.start})" class="cursor-pointer bg-white dark:bg-slate-900 border ${isComplete ? 'border-emerald-500 dark:border-emerald-600 bg-emerald-50/20' : 'border-slate-200 dark:border-slate-800 hover:border-emerald-400 dark:hover:border-emerald-700'
      } rounded-2xl p-4 shadow-sm space-y-3 font-sans transition active:scale-[0.99]">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2.5">
            <span class="w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold ${isComplete ? 'bg-emerald-700 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
      }">
              ${formatStdNum(j.juz)}
            </span>
            <div>
              <h4 class="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">${t('juz')} ${formatStdNum(j.juz)}</h4>
              <p class="text-[11px] text-slate-500 font-quran">${j.name}</p>
            </div>
          </div>
          <div class="text-left font-sans">
            <span class="text-sm font-black ${isComplete ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-700 dark:text-slate-300'}">${pct}%</span>
            <span class="text-[10px] text-slate-400 block">${formatStdNum(donePages)}/${formatStdNum(totalPages)} ${t('pages')}</span>
          </div>
        </div>

        <div class="w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
          <div class="h-full bg-gradient-to-l from-emerald-600 to-teal-400 rounded-full transition-all duration-300" style="width: ${pct}%"></div>
        </div>

        <div class="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span class="text-slate-400 text-[10px] font-sans">${t('pages')}: ${formatStdNum(j.start)} - ${formatStdNum(j.end)}</span>
          <div class="flex items-center gap-1.5">
            <button onclick="event.stopPropagation(); startTamkeenForJuz(${j.juz})" title="${t('test_juz')}" class="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950 text-amber-800 dark:text-amber-300 hover:bg-amber-100 font-bold transition text-xs flex items-center gap-1">
              <i data-lucide="brain" class="w-3.5 h-3.5 text-amber-600"></i>
              <span>${t('test_me')}</span>
            </button>
            <button onclick="event.stopPropagation(); markWholeJuz(${j.juz}, true)" class="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 font-bold transition text-xs">
              ${t('save')}
            </button>
            <button onclick="event.stopPropagation(); markWholeJuz(${j.juz}, false)" class="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-rose-600 font-bold transition text-xs">
              ${t('cancel')}
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');
  lucide.createIcons();
}

function renderJuzJumpers() {
  const container = document.getElementById('juzJumpersContainer');
  if (!container) return;
  container.innerHTML = AJZA.map(j => `
    <button id="juz-btn-${j.juz}" onclick="jumpToPage(${j.start}, ${j.juz})" class="min-h-[36px] px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-emerald-700 hover:text-white text-slate-700 dark:text-slate-300 transition text-xs whitespace-nowrap font-bold font-sans active:scale-95">
      ج${formatStdNum(j.juz)}
    </button>
  `).join('');
}

function jumpToPage(page, juzNum) {
  if (typeof triggerHaptic === 'function') triggerHaptic('light');
  if (juzNum) {
    document.querySelectorAll('#juzJumpersContainer button').forEach(b => b.classList.remove('juz-jumper-active'));
    const btn = document.getElementById(`juz-btn-${juzNum}`);
    if (btn) {
      btn.classList.add('juz-jumper-active');
      btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
  }

  // First try scrolling to the specific page cell
  const el = document.getElementById(`page-cell-${page}`);
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.add('ring-4', 'ring-gold-400');
    setTimeout(() => el.classList.remove('ring-4', 'ring-gold-400'), 1500);
    return;
  }

  // Fallback to scrolling to the juz section block
  if (juzNum) {
    const juzBlock = document.getElementById(`juz-block-${juzNum}`);
    if (juzBlock) {
      juzBlock.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }
}

function markWholeJuz(juzNumber, isMemorized) {
  const jObj = AJZA.find(j => j.juz === juzNumber);
  if (!jObj) return;

  for (let p = jObj.start; p <= jObj.end; p++) {
    if (isMemorized) state.memorizedPages[p] = true;
    else delete state.memorizedPages[p];
  }

  if (state.autoSync) {
    SURAHS.forEach(s => {
      if (s.startPage <= jObj.end && s.endPage >= jObj.start) {
        let allDone = true;
        for (let p = s.startPage; p <= s.endPage; p++) {
          if (!state.memorizedPages[p]) { allDone = false; break; }
        }
        if (allDone) {
          if (!state.memorizedSurahs[s.id]) state.reviews[s.id] = todayStr();
          state.memorizedSurahs[s.id] = true;
        } else {
          delete state.memorizedSurahs[s.id];
        }
      }
    });
  }

  saveState();
  renderAll();
  if (isMemorized) launchConfetti();
  showToast(isMemorized ? t('toast_juz_marked', { juz: formatStdNum(juzNumber) }) : t('toast_juz_unmarked', { juz: formatStdNum(juzNumber) }));
}

function applyPageRange(isMemorized) {
  const startInput = document.getElementById('rangeStartPage');
  const endInput = document.getElementById('rangeEndPage');
  if (!startInput || !endInput) return;
  const start = parseInt(startInput.value);
  const end = parseInt(endInput.value);

  if (isNaN(start) || isNaN(end) || start < 1 || end > 604 || start > end) {
    showToast(t('toast_invalid_page_range', 'يرجى إدخال نطاق صفحات صحيح بين 1 و 604'));
    return;
  }

  let changedCount = 0;
  for (let p = start; p <= end; p++) {
    if (isMemorized) {
      if (!state.memorizedPages[p]) changedCount++;
      state.memorizedPages[p] = true;
    } else {
      if (state.memorizedPages[p]) changedCount++;
      delete state.memorizedPages[p];
    }
  }

  if (state.autoSync) {
    SURAHS.forEach(s => {
      if (s.startPage <= end && s.endPage >= start) {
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
        } else {
          delete state.memorizedSurahs[s.id];
        }
      }
    });
  }

  saveState();
  renderAll();
  if (isMemorized && changedCount > 0) launchConfetti();
  showToast(isMemorized ? t('toast_range_marked', { start: formatStdNum(start), end: formatStdNum(end) }) : t('toast_range_unmarked', { start: formatStdNum(start), end: formatStdNum(end) }));
}

// ==========================================
// PAGE PREVIEW MODAL, AUDIO PLAYER & SWIPE GESTURES
// ==========================================
let currentPreviewPage = 1;

const PAGE_RECITERS = [
  { id: 'ar.husary', name: 'محمود خليل الحصري' },
  { id: 'ar.alafasy', name: 'مشاري راشد العفاسي' },
  { id: 'ar.minshawi', name: 'محمد صديق المنشاوي (مرتل)' },
  { id: 'ar.abdulbasitmurattal', name: 'عبد الباسط عبد الصمد (مرتل)' },
  { id: 'ar.mahermuaiqly', name: 'ماهر المعيقلي' },
  { id: 'ar.saoodshuraym', name: 'سعود الشريم' },
  { id: 'ar.hudhaify', name: 'علي عبد الرحمن الحذيفي' },
  { id: 'ar.ahmedajamy', name: 'أحمد بن علي العجمي' }
];

let selectedPageReciter = 'ar.husary';
try {
  const savedReciter = localStorage.getItem('quran_preview_reciter_v2') || localStorage.getItem('quran_preview_reciter');
  if (savedReciter && PAGE_RECITERS.some(r => r.id === savedReciter)) {
    selectedPageReciter = localStorage.getItem('quran_preview_reciter_v2') ? savedReciter : (savedReciter === 'ar.alafasy' ? 'ar.husary' : savedReciter);
  }
} catch (e) { }

let currentPreviewAudio = null;
let isPageAudioPlaying = false;
let isPageAudioLoading = false;
let currentPageAyahsData = null;
let currentPlayingAyahIndex = 0;
let pageAudioCache = {};

function initPageReciterSelect() {
  const select = document.getElementById('pageReciterSelect');
  if (!select) return;
  select.innerHTML = PAGE_RECITERS.map(r => `
    <option value="${r.id}" ${r.id === selectedPageReciter ? 'selected' : ''}>${r.name}</option>
  `).join('');
}

function updatePageAudioUIState(isPlaying, isLoading = false, ayahIndex = 0) {
  const icon = document.getElementById('pageAudioPlayIcon');
  const text = document.getElementById('pageAudioPlayText');
  const waves = document.getElementById('pageAudioWaves');
  const statusPill = document.getElementById('pageAudioAyahStatus');
  const ayahText = document.getElementById('pageAudioAyahText');
  const navControls = document.getElementById('pageAudioNavControls');

  if (isLoading) {
    if (text) text.textContent = 'جاري التحميل...';
    if (icon) icon.setAttribute('data-lucide', 'loader-2');
    if (waves) waves.classList.add('hidden');
    if (window.lucide) lucide.createIcons();
    return;
  }

  if (isPlaying) {
    if (icon) icon.setAttribute('data-lucide', 'pause');
    if (text) text.textContent = 'إيقاف مؤقت';
    if (waves) waves.classList.remove('hidden');
    if (statusPill) {
      statusPill.classList.remove('hidden');
      statusPill.classList.add('flex');
    }
    if (navControls) {
      navControls.classList.remove('hidden');
      navControls.classList.add('flex');
    }

    if (ayahText && currentPageAyahsData && currentPageAyahsData[ayahIndex]) {
      const curAyah = currentPageAyahsData[ayahIndex];
      const sName = curAyah.surah && curAyah.surah.name ? curAyah.surah.name.replace(/^سُورَةُ\s*/, '') : '';
      const ayahNumInSurah = curAyah.numberInSurah;
      const totalInPage = currentPageAyahsData.length;
      ayahText.textContent = `${sName ? sName + ' : ' : ''}الآية ${formatStdNum(ayahNumInSurah)} (${formatStdNum(ayahIndex + 1)} من ${formatStdNum(totalInPage)})`;
    }
  } else {
    if (currentPreviewAudio && currentPreviewAudio.paused && currentPageAyahsData) {
      if (icon) icon.setAttribute('data-lucide', 'play');
      if (text) text.textContent = 'استئناف التلاوة';
      if (waves) waves.classList.add('hidden');
      if (statusPill) {
        statusPill.classList.remove('hidden');
        statusPill.classList.add('flex');
      }
      if (navControls) {
        navControls.classList.remove('hidden');
        navControls.classList.add('flex');
      }
      if (ayahText && currentPageAyahsData[ayahIndex]) {
        const curAyah = currentPageAyahsData[ayahIndex];
        const sName = curAyah.surah && curAyah.surah.name ? curAyah.surah.name.replace(/^سُورَةُ\s*/, '') : '';
        const ayahNumInSurah = curAyah.numberInSurah;
        const totalInPage = currentPageAyahsData.length;
        ayahText.textContent = `${sName ? sName + ' : ' : ''}الآية ${formatStdNum(ayahNumInSurah)} (${formatStdNum(ayahIndex + 1)} من ${formatStdNum(totalInPage)})`;
      }
    } else {
      if (icon) icon.setAttribute('data-lucide', 'volume-2');
      if (text) text.textContent = 'استمع للتلاوة';
      if (waves) waves.classList.add('hidden');
      if (statusPill) {
        statusPill.classList.add('hidden');
        statusPill.classList.remove('flex');
      }
      if (navControls) {
        navControls.classList.add('hidden');
        navControls.classList.remove('flex');
      }
    }
  }
  if (window.lucide) lucide.createIcons();
}

async function getPageAyahsAudio(pageNum, reciterId) {
  const cacheKey = `quran_page_audio_${pageNum}_${reciterId}`;
  if (pageAudioCache[cacheKey]) return pageAudioCache[cacheKey];

  try {
    const local = localStorage.getItem(cacheKey);
    if (local) {
      const parsed = JSON.parse(local);
      if (parsed && Array.isArray(parsed.ayahs) && parsed.ayahs.length > 0) {
        pageAudioCache[cacheKey] = parsed.ayahs;
        return parsed.ayahs;
      }
    }
  } catch (e) { }

  const resp = await fetch(`https://api.alquran.cloud/v1/page/${pageNum}/${reciterId}`);
  if (!resp.ok) throw new Error("فشل جلب تلاوة الصفحة");
  const json = await resp.json();
  if (json && json.data && Array.isArray(json.data.ayahs)) {
    pageAudioCache[cacheKey] = json.data.ayahs;
    try {
      localStorage.setItem(cacheKey, JSON.stringify({ ayahs: json.data.ayahs }));
    } catch (e) { }
    return json.data.ayahs;
  }
  throw new Error("استجابة غير صالحة");
}

function playPageAyahAtIndex(index) {
  if (!currentPageAyahsData || index < 0 || index >= currentPageAyahsData.length) {
    stopPageAudio();
    return;
  }
  currentPlayingAyahIndex = index;
  const ayah = currentPageAyahsData[index];
  const audioUrl = ayah.audio || `https://cdn.islamic.network/quran/audio/128/${selectedPageReciter}/${ayah.number}.mp3`;

  if (currentPreviewAudio) {
    try { currentPreviewAudio.pause(); } catch (e) { }
  }

  currentPreviewAudio = new Audio(audioUrl);
  currentPreviewAudio.dataset.index = index;
  currentPreviewAudio.dataset.page = currentPreviewPage;

  currentPreviewAudio.onended = () => {
    if (currentPlayingAyahIndex + 1 < currentPageAyahsData.length) {
      playPageAyahAtIndex(currentPlayingAyahIndex + 1);
    } else {
      stopPageAudio();
      if (typeof showToast === 'function') {
        showToast(t('toast_page_audio_done', { page: formatStdNum(currentPreviewPage) }));
      }
    }
  };

  currentPreviewAudio.onerror = (e) => {
    console.warn("Audio playback note:", e);
    if (currentPlayingAyahIndex + 1 < currentPageAyahsData.length) {
      playPageAyahAtIndex(currentPlayingAyahIndex + 1);
    } else {
      stopPageAudio();
      if (typeof showToast === 'function') showToast(t('toast_audio_error', 'تعذر تشغيل الصوت، تأكد من الاتصال بالإنترنت.'));
    }
  };

  currentPreviewAudio.play().then(() => {
    isPageAudioPlaying = true;
    updatePageAudioUIState(true, false, index);
  }).catch(err => {
    console.warn("Audio playback note:", err);
    stopPageAudio();
  });
}

async function startPlayingCurrentPreviewPage(fromIndex = 0) {
  if (currentPreviewAudio) {
    try { currentPreviewAudio.pause(); } catch (e) { }
    currentPreviewAudio = null;
  }
  isPageAudioPlaying = false;
  isPageAudioLoading = true;
  updatePageAudioUIState(false, true, 0);

  try {
    const ayahs = await getPageAyahsAudio(currentPreviewPage, selectedPageReciter);
    currentPageAyahsData = ayahs;
    isPageAudioLoading = false;
    playPageAyahAtIndex(fromIndex);
  } catch (err) {
    console.error("Failed to load page audio:", err);
    isPageAudioLoading = false;
    stopPageAudio();
    if (typeof showToast === 'function') {
      showToast(t('toast_audio_error', 'تعذر تشغيل الصوت، تأكد من الاتصال بالإنترنت.'));
    }
  }
}

async function togglePageAudio() {
  if (isPageAudioLoading) return;

  if (isPageAudioPlaying && currentPreviewAudio) {
    try { currentPreviewAudio.pause(); } catch (e) { }
    isPageAudioPlaying = false;
    updatePageAudioUIState(false, false, currentPlayingAyahIndex);
    return;
  }

  if (!isPageAudioPlaying && currentPreviewAudio && currentPreviewAudio.paused && currentPageAyahsData && currentPreviewAudio.dataset.page == currentPreviewPage) {
    try {
      await currentPreviewAudio.play();
      isPageAudioPlaying = true;
      updatePageAudioUIState(true, false, currentPlayingAyahIndex);
      return;
    } catch (e) { }
  }

  await startPlayingCurrentPreviewPage(0);
}

function stopPageAudio() {
  if (currentPreviewAudio) {
    try { currentPreviewAudio.pause(); } catch (e) { }
    currentPreviewAudio = null;
  }
  isPageAudioPlaying = false;
  isPageAudioLoading = false;
  currentPageAyahsData = null;
  currentPlayingAyahIndex = 0;
  updatePageAudioUIState(false, false, 0);
}

function skipPageAyah(delta) {
  if (!currentPageAyahsData || !currentPageAyahsData.length) return;
  const newIndex = currentPlayingAyahIndex + delta;
  if (newIndex >= 0 && newIndex < currentPageAyahsData.length) {
    playPageAyahAtIndex(newIndex);
  }
}

function changePageReciter(reciterId) {
  selectedPageReciter = reciterId;
  try {
    localStorage.setItem('quran_preview_reciter', reciterId);
    localStorage.setItem('quran_preview_reciter_v2', reciterId);
  } catch (e) { }
  const reciter = PAGE_RECITERS.find(r => r.id === reciterId);
  if (typeof showToast === 'function') {
    showToast(t('toast_reciter_set', { name: reciter ? reciter.name : reciterId }));
  }
  if (isPageAudioPlaying) {
    startPlayingCurrentPreviewPage(currentPlayingAyahIndex);
  } else {
    stopPageAudio();
  }
}

let savedPagePreviewScrollY = null;
let isPreviewDistractionFree = false;
const preloadedPreviewPages = new Set();

function preloadPreviewPage(pageNum) {
  if (pageNum < 1 || pageNum > 604 || preloadedPreviewPages.has(pageNum)) return;
  preloadedPreviewPages.add(pageNum);
  const padded = String(pageNum).padStart(3, '0');
  const preImg = new Image();
  preImg.src = `https://cdn.jsdelivr.net/gh/GovarJabbar/Quran-PNG@master/${padded}.png`;
}

function togglePreviewDistractionFree(forceState = null) {
  isPreviewDistractionFree = (typeof forceState === 'boolean') ? forceState : !isPreviewDistractionFree;
  const headerBar = document.getElementById('previewHeaderBar');
  const audioBar = document.getElementById('pageAudioBar');
  const footerBar = document.getElementById('previewFooterBar');
  const exitPill = document.getElementById('btnPreviewExitDistractionFree');

  if (headerBar) headerBar.classList.toggle('hidden', isPreviewDistractionFree);
  if (audioBar) audioBar.classList.toggle('hidden', isPreviewDistractionFree);
  if (footerBar) footerBar.classList.toggle('hidden', isPreviewDistractionFree);
  if (exitPill) {
    exitPill.classList.toggle('hidden', !isPreviewDistractionFree);
    const lbl = document.getElementById('previewDistractionPageLabel');
    if (lbl) lbl.textContent = `${t('page', 'صفحة')} ${formatStdNum(currentPreviewPage)} / 604`;
  }
}

function openPagePreview(pageNum) {
  savedPagePreviewScrollY = window.scrollY || window.pageYOffset || (document.documentElement ? document.documentElement.scrollTop : 0) || 0;
  const targetPage = Math.min(604, Math.max(1, parseInt(pageNum) || 1));
  if (targetPage !== currentPreviewPage || !currentPageAyahsData) {
    stopPageAudio();
  }
  currentPreviewPage = targetPage;
  togglePreviewDistractionFree(false);
  const modal = document.getElementById('pagePreviewModal');
  if (!modal) return;
  initPageReciterSelect();
  updatePagePreviewUI();
  modal.classList.remove('hidden');
  const scrollContainer = document.getElementById('previewScrollContainer');
  if (scrollContainer) scrollContainer.scrollTop = 0;
}

function closePagePreview() {
  stopPageAudio();
  togglePreviewDistractionFree(false);
  const modal = document.getElementById('pagePreviewModal');
  if (modal) modal.classList.add('hidden');
  if (typeof savedPagePreviewScrollY === 'number') {
    const y = savedPagePreviewScrollY;
    window.scrollTo(0, y);
    requestAnimationFrame(() => {
      window.scrollTo(0, y);
    });
  }
}

function navigatePreviewPage(delta) {
  const newPage = currentPreviewPage + delta;
  if (newPage >= 1 && newPage <= 604) {
    const wasPlaying = isPageAudioPlaying;
    stopPageAudio();
    currentPreviewPage = newPage;
    updatePagePreviewUI();
    if (wasPlaying) {
      startPlayingCurrentPreviewPage(0);
    }
  }
}

function togglePreviewPageStatus() {
  togglePage(currentPreviewPage);
  updatePagePreviewStatusButton();
}

function updatePagePreviewStatusButton() {
  const btn = document.getElementById('btnPreviewToggleStatus');
  const text = document.getElementById('previewStatusText');
  if (!btn || !text) return;
  const isDone = !!state.memorizedPages[currentPreviewPage];
  if (isDone) {
    btn.className = "flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition shadow-sm bg-emerald-700 text-white hover:bg-emerald-800 active:scale-95 whitespace-nowrap";
    text.textContent = t('memorized', 'تم الحفظ');
  } else {
    btn.className = "flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold transition shadow-sm bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-emerald-100 hover:text-emerald-800 dark:hover:bg-emerald-950 active:scale-95 border border-slate-300 dark:border-slate-700 whitespace-nowrap";
    text.textContent = t('save', 'حفظ');
  }
}

function updatePagePreviewUI() {
  const p = currentPreviewPage;
  const surahs = getSurahsForPage(p);
  const juz = getJuzForPage(p);

  const elTitle = document.getElementById('previewPageTitle');
  if (elTitle) elTitle.textContent = `صفحة ${formatStdNum(p)}`;
  const elSubtitle = document.getElementById('previewPageSubtitle');
  if (elSubtitle) elSubtitle.textContent = `سورة ${surahs} • الجزء ${formatStdNum(juz)}`;
  const elCurNum = document.getElementById('previewCurPageNum');
  if (elCurNum) elCurNum.textContent = formatStdNum(p);

  const prevNumEl = document.getElementById('previewPrevPageNum');
  const nextNumEl = document.getElementById('previewNextPageNum');
  const btnPrev = document.getElementById('btnPrevPageNav');
  const btnNext = document.getElementById('btnNextPageNav');

  if (btnPrev && prevNumEl) {
    if (p > 1) {
      prevNumEl.textContent = formatStdNum(p - 1);
      btnPrev.disabled = false;
      btnPrev.classList.remove('opacity-40', 'cursor-not-allowed');
    } else {
      btnPrev.disabled = true;
      btnPrev.classList.add('opacity-40', 'cursor-not-allowed');
    }
  }

  if (btnNext && nextNumEl) {
    if (p < 604) {
      nextNumEl.textContent = formatStdNum(p + 1);
      btnNext.disabled = false;
      btnNext.classList.remove('opacity-40', 'cursor-not-allowed');
    } else {
      btnNext.disabled = true;
      btnNext.classList.add('opacity-40', 'cursor-not-allowed');
    }
  }

  updatePagePreviewStatusButton();
  const distLbl = document.getElementById('previewDistractionPageLabel');
  if (distLbl) distLbl.textContent = `${t('page', 'صفحة')} ${formatStdNum(p)} / 604`;

  const spinner = document.getElementById('previewLoadingSpinner');
  const img = document.getElementById('previewPageImage');
  const fallback = document.getElementById('previewOfflineFallback');

  if (spinner) spinner.classList.remove('hidden');
  if (fallback) fallback.classList.add('hidden');
  if (img) {
    img.classList.remove('hidden');
    const paddedPage = String(p).padStart(3, '0');
    img.dataset.page = paddedPage;
    img.dataset.tryBackup = "false";
    img.src = `https://cdn.jsdelivr.net/gh/GovarJabbar/Quran-PNG@master/${paddedPage}.png`;
  }
  preloadPreviewPage(p + 1);
  preloadPreviewPage(p - 1);
  const sc = document.getElementById('previewScrollContainer');
  if (sc) sc.scrollTop = 0;
}

function handlePreviewImageError(img) {
  if (img.dataset.tryBackup === "false" && img.dataset.page) {
    img.dataset.tryBackup = "true";
    img.src = `https://raw.githubusercontent.com/GovarJabbar/Quran-PNG/master/${img.dataset.page}.png`;
    return;
  }
  const spinner = document.getElementById('previewLoadingSpinner');
  if (spinner) spinner.classList.add('hidden');
  img.classList.add('hidden');
  const fallback = document.getElementById('previewOfflineFallback');
  if (fallback) fallback.classList.remove('hidden');
}

function changePlannerWeek(dir) {
  if (dir === 0) {
    state.weekOffset = 0;
  } else {
    state.weekOffset = Math.min(0, (state.weekOffset || 0) + dir);
  }
  renderPlanner();
}

let lastPreviewSwipeAt = 0;

function onPreviewImageTap(e) {
  if (Date.now() - lastPreviewSwipeAt < 350) {
    if (e) e.preventDefault();
    return;
  }
  togglePreviewDistractionFree();
}
window.onPreviewImageTap = onPreviewImageTap;

function attachPreviewSwipe() {
  const modal = document.getElementById('pagePreviewModal');
  if (!modal) return;

  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let tracking = false;

  const isInteractiveControl = (el) => {
    if (!el || !el.closest) return false;
    return Boolean(el.closest('button, select, input, a'));
  };

  const finishSwipe = (endX, endY) => {
    if (!tracking) return;
    tracking = false;
    const diffX = endX - startX;
    const diffY = endY - startY;
    if (Math.abs(diffX) > 35 && Math.abs(diffX) > Math.abs(diffY) * 1.15) {
      lastPreviewSwipeAt = Date.now();
      // RTL Quran: swipe right (diffX > 0) -> next page (1), swipe left -> previous page (-1)
      if (diffX > 0) {
        navigatePreviewPage(1);
      } else {
        navigatePreviewPage(-1);
      }
    }
  };

  modal.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1 && !isInteractiveControl(e.target)) {
      startX = lastX = e.touches[0].clientX;
      startY = lastY = e.touches[0].clientY;
      tracking = true;
    }
  }, { passive: true });

  modal.addEventListener('touchmove', (e) => {
    if (!tracking || e.touches.length !== 1) return;
    lastX = e.touches[0].clientX;
    lastY = e.touches[0].clientY;
    const dx = Math.abs(lastX - startX);
    const dy = Math.abs(lastY - startY);
    if (dx > 12 && dx > dy * 1.15 && e.cancelable) {
      e.preventDefault();
    }
  }, { passive: false });

  modal.addEventListener('touchend', (e) => {
    if (!tracking) return;
    const touch = (e.changedTouches && e.changedTouches[0]) ? e.changedTouches[0] : { clientX: lastX, clientY: lastY };
    finishSwipe(touch.clientX, touch.clientY);
  }, { passive: true });

  modal.addEventListener('touchcancel', () => {
    if (tracking && Math.abs(lastX - startX) > 45) {
      finishSwipe(lastX, lastY);
    } else {
      tracking = false;
    }
  }, { passive: true });

  // Also support mouse/pointer drag on desktop, trackpad, and DevTools device emulator
  modal.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return; // handled by touch events above
    if (e.button !== 0 || isInteractiveControl(e.target)) return;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    tracking = true;
  });

  modal.addEventListener('pointermove', (e) => {
    if (!tracking || e.pointerType === 'touch') return;
    lastX = e.clientX;
    lastY = e.clientY;
  });

  window.addEventListener('pointerup', (e) => {
    if (!tracking || e.pointerType === 'touch') return;
    finishSwipe(e.clientX, e.clientY);
  });

  window.addEventListener('keydown', (e) => {
    if (modal && !modal.classList.contains('hidden')) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        navigatePreviewPage(1);
      } else if (e.key === 'ArrowRight') {
        navigatePreviewPage(-1);
      } else if (e.key === 'Escape') {
        closePagePreview();
      }
    }
  });
}

// ==========================================
// SMART PLANNER & SPACED REPETITION (SRS)
// ==========================================
let isPlannerConfigExpanded = null;
function togglePlannerConfig() {
  const hasConfig = (state.goal > 0) || (state.reviewDays && state.reviewDays.length > 0);
  const current = (isPlannerConfigExpanded === null) ? !hasConfig : isPlannerConfigExpanded;
  isPlannerConfigExpanded = !current;
  renderPlanner();
}
window.togglePlannerConfig = togglePlannerConfig;

function renderPlanner() {
  const el = document.getElementById('plannerCard');
  if (!el) return;
  const curDate = todayStr();
  const count = Object.keys(state.memorizedPages).length;
  const left = 604 - count;
  const today = state.log[curDate] || 0;

  const due = SURAHS.filter(s => {
    if (!state.memorizedSurahs[s.id]) return false;
    const last = state.reviews[s.id];
    const interval = (state.surahIntervals && state.surahIntervals[s.id]) || REVIEW_DAYS;
    if (!last) return true;
    return daysBetween(last, curDate) >= interval;
  }).sort((a, b) => {
    const da = state.reviews[a.id] ? daysBetween(state.reviews[a.id], curDate) : 9999;
    const db = state.reviews[b.id] ? daysBetween(state.reviews[b.id], curDate) : 9999;
    return db - da;
  });

  const duePreview = due.slice(0, 5);
  const rows = duePreview.map(s => {
    const last = state.reviews[s.id];
    const daysAgo = last ? daysBetween(last, curDate) : null;
    const currentInterval = (state.surahIntervals && state.surahIntervals[s.id]) || REVIEW_DAYS;
    return `
      <div class="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 dark:border-slate-800 last:border-0 font-sans">
        <div class="flex items-center gap-2">
          <span class="font-bold text-slate-800 dark:text-slate-200">${t('surah_prefix', 'سورة ')}${s.name}</span>
          <span class="text-[10px] text-slate-400">(${formatStdNum(s.ayahs)} ${t('ayah', 'آية')})</span>
          <span class="text-[10px] text-amber-600 dark:text-amber-400">${daysAgo === null ? t('daily_ward_not_reviewed', 'لم تُراجع بعد') : t('daily_ward_overdue_prefix', 'قبل') + ' ' + formatStdNum(daysAgo) + ' ' + t('days_streak', 'يوم')}</span>
        </div>
        <div class="flex items-center gap-1.5">
          <button onclick="rateSurahReview(${s.id}, 28, 'ممتاز')" title="${t('rate_excellent_title', 'ممتاز - مراجعة بعد 28 يوماً')}" class="min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 dark:hover:bg-emerald-900 border border-emerald-300/80 dark:border-emerald-800 active:scale-95 transition">${t('rate_excellent', '🟢 ممتاز')}</button>
          <button onclick="rateSurahReview(${s.id}, 14, 'متوسط')" title="${t('rate_good_title', 'متوسط - مراجعة بعد 14 يوماً')}" class="min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 dark:hover:bg-amber-900 border border-amber-300/80 dark:border-amber-800 active:scale-95 transition">${t('rate_good', '🟡 متوسط')}</button>
          <button onclick="rateSurahReview(${s.id}, 4, 'ضعيف')" title="${t('rate_weak_title', 'ضعيف - مراجعة قريبة بعد 4 أيام')}" class="min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold bg-rose-50 hover:bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300 dark:hover:bg-rose-900 border border-rose-300/80 dark:border-rose-800 active:scale-95 transition">${t('rate_weak', '🔴 تثبيت')}</button>
        </div>
      </div>
    `;
  }).join('');

  const studyDays = state.studyDays || 7;
  const dailyTarget = (state.goal > 0 && studyDays > 0) ? Math.round((state.goal / studyDays) * 100) / 100 : 1;
  const chosenReviewDaysCount = (state.reviewDays && state.reviewDays.length > 0) ? state.reviewDays.length : 7;
  const currentLang = (typeof getAppLanguage === 'function') ? getAppLanguage() : 'ar';
  const dateLocale = (currentLang === 'en') ? 'en-US' : (currentLang === 'it' ? 'it-IT' : 'ar-EG-u-nu-latn');

  let goalLine = '';
  const heroGoalEl = document.getElementById('heroGoalNotice');
  if (state.goal > 0) {
    const weeklyRate = state.goal * (studyDays / 7);
    const daysNeeded = weeklyRate > 0 ? Math.ceil(left / (state.goal / 7)) : Infinity;
    const fin = isFinite(daysNeeded) ? addDays(curDate, daysNeeded).toLocaleDateString(dateLocale, { year: 'numeric', month: 'long', day: 'numeric' }) : t('unspecified', 'غير محدد');
    goalLine = `${t('weekly_goal_label', 'الهدف:')} <b class="text-slate-800 dark:text-white">${formatStdNum(state.goal)}</b> ${t('pages_per_week', 'صفحة/أسبوع')} (${t('rate_prefix', 'بمعدل')} <b class="text-emerald-700 dark:text-emerald-400">${formatStdNum(dailyTarget)}</b> ${t('pages_per_day', 'صفحة/يوم')}) • ${t('est_completion', 'الختم المتوقع:')} <b class="text-emerald-700 dark:text-emerald-400">${fin}</b>`;
    if (heroGoalEl) {
      heroGoalEl.classList.remove('hidden');
      heroGoalEl.innerHTML = `
        <span class="flex items-center gap-1.5">
          <i data-lucide="target" class="w-3.5 h-3.5 text-gold-400 shrink-0"></i>
          <span>${t('weekly_goal_label', 'الهدف الأسبوعي:')} <b class="text-gold-300 font-bold">${formatStdNum(state.goal)}</b> ${t('pages_per_week', 'صفحة/أسبوع')} (${formatStdNum(dailyTarget)} ${t('pages_per_day', 'صفحة/يوم')})</span>
        </span>
        <span class="flex items-center gap-1.5">
          <i data-lucide="calendar" class="w-3.5 h-3.5 text-emerald-300 shrink-0"></i>
          <span>${t('est_completion', 'الختم المتوقع:')} <b class="text-gold-300 font-bold">${fin}</b></span>
        </span>
      `;
    }
  } else {
    goalLine = t('goal_line_empty', 'حدد هدفك الأسبوعي لحساب موعد الختم المتوقع.');
    if (heroGoalEl) {
      heroGoalEl.classList.add('hidden');
      heroGoalEl.innerHTML = '';
    }
  }

  const offset = state.weekOffset || 0;
  const now = new Date();
  const dayOfWeek = (now.getDay() + 1) % 7;
  const weekStart = new Date(now);
  weekStart.setDate(now.getDate() - dayOfWeek + (offset * 7));

  const weekDays = [];
  const dayNamesAr = ['سبت', 'أحد', 'إثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة'];
  const dayNamesEn = ['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  const dayNamesIt = ['Sab', 'Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven'];
  const dayNames = (currentLang === 'en') ? dayNamesEn : (currentLang === 'it' ? dayNamesIt : dayNamesAr);
  let weekMemorizedTotal = 0;
  let weekReviewedTotal = 0;
  let weekActiveDaysCount = 0;

  for (let i = 0; i < 7; i++) {
    const dayDate = new Date(weekStart);
    dayDate.setDate(weekStart.getDate() + i);
    const key = dayKey(dayDate);
    const isToday = (key === curDate);
    const isFuture = (key > curDate);
    const dayOfWeekIdx = dayDate.getDay();
    const isDesignatedReviewDay = (state.reviewDays || []).includes(dayOfWeekIdx);
    const pagesLogged = state.log[key] || 0;
    const isReviewDone = !!state.reviewLog[key];
    const isRecovered = !!(state.recoveredDates && state.recoveredDates[key]);
    const isMemorizedGoalMet = (state.goal > 0) ? (pagesLogged >= dailyTarget) : (pagesLogged > 0);
    const isAnyActive = pagesLogged > 0 || isReviewDone || isRecovered;

    weekMemorizedTotal += pagesLogged;
    if (isReviewDone || isRecovered) weekReviewedTotal++;
    if (isAnyActive) weekActiveDaysCount++;

    weekDays.push({
      key,
      name: dayNames[i],
      dateNum: dayDate.getDate(),
      isToday,
      isFuture,
      isDesignatedReviewDay,
      pagesLogged,
      isReviewDone,
      isMemorizedGoalMet,
      isRecovered,
      isAnyActive
    });
  }

  const isCurrentWeek = (offset === 0);
  const monthName = weekStart.toLocaleDateString(dateLocale, { month: 'short' });
  const weekRangeLabel = (currentLang === 'en')
    ? `${monthName} ${formatStdNum(weekDays[0].dateNum)} - ${formatStdNum(weekDays[6].dateNum)}`
    : (currentLang === 'it'
      ? `${formatStdNum(weekDays[0].dateNum)} - ${formatStdNum(weekDays[6].dateNum)} ${monthName}`
      : `${formatStdNum(weekDays[0].dateNum)} - ${formatStdNum(weekDays[6].dateNum)} ${monthName}`);

  const weekGoalPct = state.goal > 0 ? Math.min(100, Math.round((weekMemorizedTotal / state.goal) * 100)) : Math.round((weekActiveDaysCount / 7) * 100);

  const chartHtml = `
    <div id="weeklyProgressCard" class="relative overflow-hidden bg-gradient-to-br from-white via-emerald-50/25 to-slate-50 dark:from-slate-900 dark:via-emerald-950/20 dark:to-slate-900/90 p-4 sm:p-5 rounded-3xl border border-emerald-200/70 dark:border-emerald-800/50 shadow-sm space-y-4">
      <!-- Top Header & Week Switcher -->
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5 min-w-0">
          <div class="w-9 h-9 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white flex items-center justify-center shadow-sm shadow-emerald-900/20 shrink-0">
            <i data-lucide="calendar" class="w-4 h-4"></i>
          </div>
          <div class="min-w-0">
            <h3 class="font-black text-slate-900 dark:text-white text-sm sm:text-base leading-tight truncate">${t('weekly_progress_title', 'سجل إنجاز الأسبوع')}</h3>
            <span class="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block mt-0.5">${weekRangeLabel}</span>
          </div>
        </div>

        <div class="inline-flex items-center p-0.5 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700 shrink-0">
          <button type="button" onclick="changePlannerWeek(-1)" title="${t('prev_week_title', 'الأسبوع السابق')}" class="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition active:scale-95">
            <i data-lucide="${currentLang === 'ar' ? 'chevron-right' : 'chevron-left'}" class="w-4 h-4"></i>
          </button>
          <button type="button" onclick="changePlannerWeek(0)" title="${t('current_week_title', 'الأسبوع الحالي')}" class="min-h-[34px] px-2.5 rounded-lg text-xs font-bold ${isCurrentWeek ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-300 shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'} transition active:scale-95">
            ${t('current_week_badge', 'الحالي')}
          </button>
          <button type="button" onclick="changePlannerWeek(1)" ${isCurrentWeek ? 'disabled' : ''} title="${t('next_week_title', 'الأسبوع التالي')}" class="min-h-[34px] min-w-[34px] flex items-center justify-center rounded-lg hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 transition active:scale-95 ${isCurrentWeek ? 'opacity-30 cursor-not-allowed' : ''}">
            <i data-lucide="${currentLang === 'ar' ? 'chevron-left' : 'chevron-right'}" class="w-4 h-4"></i>
          </button>
        </div>
      </div>

      <!-- Summary Chips + Weekly Goal Bar -->
      <div class="space-y-2.5">
        <div class="grid grid-cols-2 gap-2 text-xs">
          <div class="px-3 py-2 rounded-2xl bg-white/90 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2">
            <span class="text-slate-500 dark:text-slate-400 font-semibold text-[11px]">${t('weekly_memorized_total', 'حفظ الأسبوع')}</span>
            <span class="font-black text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm">${formatStdNum(weekMemorizedTotal)}${state.goal > 0 ? `<span class="text-[11px] font-semibold text-slate-400">/${formatStdNum(state.goal)}</span>` : ''} <span class="text-[10px] font-semibold">${t('p_short', 'ص')}</span></span>
          </div>
          <div class="px-3 py-2 rounded-2xl bg-white/90 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70 flex items-center justify-between gap-2">
            <span class="text-slate-500 dark:text-slate-400 font-semibold text-[11px]">${t('completed_review_days', 'المراجعة')}</span>
            <span class="font-black text-amber-600 dark:text-gold-400 text-xs sm:text-sm">${formatStdNum(weekReviewedTotal)}<span class="text-[11px] font-semibold text-slate-400">/${formatStdNum(chosenReviewDaysCount)}</span></span>
          </div>
        </div>

        ${state.goal > 0 ? `
          <div class="space-y-1">
            <div class="w-full h-2 bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
              <div class="h-full bg-gradient-to-l from-emerald-500 via-teal-500 to-gold-400 rounded-full transition-all duration-500" style="width: ${weekGoalPct}%"></div>
            </div>
          </div>
        ` : ''}
      </div>

      <!-- 7-Day Interactive Strip -->
      <div class="grid grid-cols-7 gap-1.5 sm:gap-2 text-center text-xs">
        ${weekDays.map(d => {
    const tooltip = d.isRecovered
      ? t('recovered_tooltip', 'يوم مستدرك تم إنقاذ سلسلته بواسطة رصيد الاستدراك 🛡️')
      : (d.isMemorizedGoalMet
        ? `${t('goal_met_tooltip_prefix', 'تم إنجاز هدف الحفظ')} (${formatStdNum(d.pagesLogged)} ${t('out_of', 'من')} ${formatStdNum(dailyTarget)} ${t('pages_unit', 'صفحة')})`
        : (d.isReviewDone ? t('review_done_today_tooltip', 'تمت المراجعة لهذا اليوم') : (d.isToday ? t('click_to_log_review', 'انقر لتسجيل مراجعة هذا اليوم') : t('reading_only_log', 'سجل قراءة فقط'))));

    let tileSurface = 'bg-white dark:bg-slate-900/90 border-slate-200/80 dark:border-slate-800 hover:border-emerald-300 dark:hover:border-emerald-700';
    if (d.isToday) {
      tileSurface = 'bg-gradient-to-b from-emerald-50 to-white dark:from-emerald-950/80 dark:to-slate-900 border-emerald-500 dark:border-emerald-500 ring-2 ring-emerald-500/25 shadow-sm';
    } else if (d.isMemorizedGoalMet || d.pagesLogged > 0) {
      tileSurface = 'bg-emerald-50/60 dark:bg-emerald-950/35 border-emerald-300/70 dark:border-emerald-800/70';
    } else if (d.isReviewDone) {
      tileSurface = 'bg-amber-50/70 dark:bg-amber-950/30 border-amber-300/70 dark:border-amber-800/70';
    } else if (d.isRecovered) {
      tileSurface = 'bg-teal-50/70 dark:bg-teal-950/35 border-teal-300/70 dark:border-teal-800/70';
    } else if (d.isFuture) {
      tileSurface = 'bg-slate-50/60 dark:bg-slate-900/40 border-slate-200/50 dark:border-slate-800/60 opacity-75';
    }

    let statusIndicatorHtml = '';
    if (d.isRecovered) {
      statusIndicatorHtml = `<span class="w-7 h-7 rounded-full bg-teal-600 text-white flex items-center justify-center shadow-xs"><i data-lucide="shield-check" class="w-3.5 h-3.5 stroke-[2.5]"></i></span>`;
    } else if (d.isMemorizedGoalMet || d.pagesLogged > 0) {
      statusIndicatorHtml = `<span class="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs"><i data-lucide="check" class="w-3.5 h-3.5 stroke-[2.8]"></i></span>`;
    } else if (d.isReviewDone) {
      statusIndicatorHtml = `<span class="w-7 h-7 rounded-full bg-gold-500 text-white flex items-center justify-center shadow-xs"><i data-lucide="check" class="w-3.5 h-3.5 stroke-[2.8]"></i></span>`;
    } else if (d.isDesignatedReviewDay) {
      statusIndicatorHtml = `<span class="w-7 h-7 rounded-full border-2 border-dashed border-gold-400 dark:border-gold-500/70 text-gold-600 dark:text-gold-400 flex items-center justify-center"><i data-lucide="rotate-ccw" class="w-3 h-3"></i></span>`;
    } else {
      statusIndicatorHtml = `<span class="w-7 h-7 rounded-full border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-center"><span class="w-1.5 h-1.5 rounded-full ${d.isToday ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300 dark:bg-slate-600'}"></span></span>`;
    }

    return `
          <button type="button" onclick="toggleReviewDay('${d.key}')" title="${tooltip}"
            class="cursor-pointer py-2.5 px-1 rounded-2xl border flex flex-col items-center justify-between gap-1.5 transition-all active:scale-95 relative ${tileSurface}">
            ${d.isToday ? `<span class="w-1.5 h-1.5 rounded-full bg-emerald-500 absolute top-1.5 end-1.5"></span>` : ''}
            <span class="text-[10px] sm:text-[11px] ${d.isToday ? 'text-emerald-700 dark:text-emerald-300 font-extrabold' : 'text-slate-500 dark:text-slate-400 font-semibold'} block leading-none truncate max-w-full">${d.name}</span>
            <span class="text-xs sm:text-sm ${d.isToday ? 'text-emerald-800 dark:text-emerald-200 font-black' : 'text-slate-800 dark:text-slate-200 font-bold'} leading-none">${formatStdNum(d.dateNum)}</span>
            <span class="min-h-[16px] flex items-center justify-center">
              ${d.pagesLogged > 0
        ? `<span class="inline-block px-1.5 py-0.5 rounded-full bg-emerald-600 text-white text-[9.5px] font-bold leading-none shadow-xs">+${formatStdNum(d.pagesLogged)}</span>`
        : (d.isRecovered ? `<span class="text-[10px] leading-none">🛡️</span>` : `<span class="text-[10px] text-slate-300 dark:text-slate-700 leading-none">·</span>`)
      }
            </span>
            ${statusIndicatorHtml}
          </button>
        `;
  }).join('')}
      </div>

      <!-- Bottom Legend -->
      <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-2.5 border-t border-slate-200/60 dark:border-slate-800">
        <div class="flex items-center gap-3">
          <span class="flex items-center gap-1.5 font-medium"><span class="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block"></span>${t('save', 'حفظ')}</span>
          <span class="flex items-center gap-1.5 font-medium"><span class="w-2.5 h-2.5 rounded-full bg-gold-500 inline-block"></span>${t('plan_review_day_badge', 'مراجعة')}</span>
          <span class="flex items-center gap-1.5 font-medium"><span class="w-2.5 h-2.5 rounded-full bg-teal-600 inline-block"></span>${t('recovered_badge', 'مستدرك')}</span>
        </div>
        <span class="text-[10.5px] text-slate-400 dark:text-slate-500 font-medium">${formatStdNum(weekActiveDaysCount)}/7 ${t('days_unit', 'أيام')}</span>
      </div>
    </div>
  `;

  const streak = getStreak();
  const motivator = getStreakMotivator(streak);
  const badgeTitle = motivator.current.title;
  const badgeIcon = motivator.current.icon;
  const isAutoMode = (state.recoveryMode !== 'manual');

  let manualRecoveryAlertHtml = '';
  const firstActive = typeof getFirstActiveDate === 'function' ? getFirstActiveDate() : null;
  if (!isAutoMode && firstActive && (state.recoveryDays || 0) > 0) {
    const yesterday = addDays(curDate, -1);
    const yesterdayKey = dayKey(yesterday);
    const isYesterdayActive = (state.log[yesterdayKey] > 0 || !!state.reviewLog[yesterdayKey] || (state.recoveredDates && !!state.recoveredDates[yesterdayKey]));
    if (yesterdayKey > firstActive && !isYesterdayActive) {
      manualRecoveryAlertHtml = `
        <div class="p-2 sm:p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-between gap-2 text-xs font-sans">
          <div class="flex items-center gap-1.5 text-amber-900 dark:text-amber-200">
            <i data-lucide="alert-circle" class="w-4 h-4 text-amber-600 shrink-0"></i>
            <span class="text-[11px] font-bold">${t('missed_yesterday_alert', 'فُوّت الورد بالأمس ({date})!').replace('{date}', yesterdayKey)}</span>
          </div>
          <button type="button" onclick="applyManualRecovery('${yesterdayKey}')" class="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[10px] shadow-xs active:scale-95 flex items-center gap-1 shrink-0">
            <span>${t('recover_yesterday_btn', 'استدراك الأمس 🛡️')}</span>
          </button>
        </div>
      `;
    }
  }

  const streakHtml = `
    <div class="bg-gradient-to-br from-amber-500/10 via-emerald-500/5 to-teal-500/10 p-3 sm:p-3.5 rounded-2xl border-2 border-amber-500/30 dark:border-amber-400/20 space-y-2.5">
      <div class="flex items-center justify-between">
        <div class="flex items-center gap-2">
          <span class="text-2xl">${badgeIcon}</span>
          <div>
            <div class="flex items-center gap-1.5">
              <span class="text-xs sm:text-sm font-black text-amber-900 dark:text-amber-200">${badgeTitle}</span>
            </div>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 font-medium">${t('daily_consistency_streak', 'سلسلة ثبات يومي:')} <b class="text-amber-600 dark:text-amber-400 font-bold text-xs sm:text-sm">${formatStdNum(streak)}</b> ${t('days_streak_fire', 'يوم متتالي 🔥')}</p>
          </div>
        </div>
        <div class="text-left font-sans">
          <span class="text-[10px] text-slate-400 block">${motivator.nextTier ? t('days_remaining_to', 'باقي {n} أيام لـ').replace('{n}', formatStdNum(motivator.daysRemaining)) : t('highest_tier', 'الدرجة العليا')}</span>
          <span class="text-xs font-bold text-amber-700 dark:text-amber-300">${motivator.nextTier ? motivator.nextTier.title : t('crowned_with_dignity', '👑 متوج بالوقار')}</span>
        </div>
      </div>

      ${motivator.nextTier ? `
        <div class="w-full h-1.5 bg-amber-950/10 dark:bg-amber-950/40 rounded-full overflow-hidden">
          <div class="h-full bg-gradient-to-l from-amber-500 via-emerald-500 to-teal-500 rounded-full transition-all duration-300" style="width: ${motivator.progressToNext}%"></div>
        </div>
      ` : ''}

      <div class="flex flex-wrap items-center justify-between pt-1.5 border-t border-amber-500/20 dark:border-amber-400/10 text-xs font-sans gap-2">
        <div class="flex items-center gap-1.5">
          <span class="w-5 h-5 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 flex items-center justify-center font-bold text-xs shadow-xs">🛡️</span>
          <span class="text-slate-700 dark:text-slate-200 font-bold">${t('recovery_credit_label', 'رصيد الاستدراك:')}</span>
          <b class="text-emerald-700 dark:text-emerald-400 font-black text-sm">${formatStdNum(state.recoveryDays || 0)}</b>
          <span class="text-[10px] text-slate-400 font-medium">${t('days_streak', 'يوم')}</span>
          <span class="text-[10px] text-amber-700 dark:text-amber-300 font-semibold mr-1">${t('recovery_credit_subtext', '(+1 يوم لكل أسبوع كامل 7/7)')}</span>
        </div>

        <div class="inline-flex items-center p-0.5 rounded-xl bg-slate-200/80 dark:bg-slate-800 border border-slate-300/60 dark:border-slate-700 text-[10px] font-bold">
          <button type="button" onclick="setRecoveryMode('auto')" class="px-2 py-0.5 rounded-lg transition ${isAutoMode ? 'bg-emerald-700 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}" title="${t('recovery_auto_title', 'استهلاك رصيد الاستدراك تلقائياً عند فوات يوم')}">
            ${t('recovery_auto_btn', '⚡ تلقائي')}
          </button>
          <button type="button" onclick="setRecoveryMode('manual')" class="px-2 py-0.5 rounded-lg transition ${!isAutoMode ? 'bg-emerald-700 text-white shadow-xs' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}" title="${t('recovery_manual_title', 'أنت تقرر متى تستخدم رصيد الاستدراك يدوياً')}">
            ${t('recovery_manual_btn', '🖐️ يدوي')}
          </button>
        </div>
      </div>

      ${manualRecoveryAlertHtml}

      <div class="pt-1 border-t border-amber-500/20 dark:border-amber-400/10 space-y-1">
        <p class="text-xs font-bold text-emerald-900 dark:text-emerald-300 font-quran leading-relaxed">${motivator.current.quote}</p>
        <p class="text-[11px] text-amber-800/90 dark:text-amber-300/80 leading-normal">${motivator.current.encouragement}</p>
      </div>
    </div>
  `;

  const reviewDayNamesAr = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
  const reviewDayNamesEn = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const reviewDayNamesIt = ['Dom', 'Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab'];
  const reviewDayNames = (currentLang === 'en') ? reviewDayNamesEn : (currentLang === 'it' ? reviewDayNamesIt : reviewDayNamesAr);

  const dayButtonsHtml = [0, 1, 2, 3, 4, 5, 6].map(d => {
    const active = (state.reviewDays || []).includes(d);
    return `<button type="button" onclick="toggleReviewDayOption(${d})" class="min-h-[36px] px-2.5 py-1.5 rounded-xl text-xs font-bold transition border ${active ? 'bg-emerald-700 text-white border-emerald-600 shadow-xs' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700 hover:bg-slate-200'}">${reviewDayNames[d]}</button>`;
  }).join('');

  const hasConfig = (state.goal > 0) || (state.reviewDays && state.reviewDays.length > 0);
  const showConfig = (isPlannerConfigExpanded === null) ? !hasConfig : isPlannerConfigExpanded;
  const configSummary = state.goal > 0
    ? `${formatStdNum(dailyTarget)} ${t('pages_per_day', 'صفحة/يوم')} • ${formatStdNum(chosenReviewDaysCount)} ${t('days_unit', 'أيام')}`
    : `${formatStdNum(chosenReviewDaysCount)} ${t('days_unit', 'أيام')}`;

  el.innerHTML = `
    <div class="space-y-4 font-sans">
      ${chartHtml}

      ${streakHtml}

      <div class="rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/30 overflow-hidden">
        <button type="button" onclick="togglePlannerConfig()"
          class="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 transition">
          <span class="flex items-center gap-2">
            <i data-lucide="sliders" class="w-4 h-4 text-emerald-600 dark:text-emerald-400"></i>
            <span>${t('planner_settings_toggle', 'إعدادات الهدف والمراجعة')}</span>
          </span>
          <span class="flex items-center gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>${configSummary}</span>
            <i data-lucide="chevron-down" class="w-4 h-4 transition-transform ${showConfig ? 'rotate-180' : ''}"></i>
          </span>
        </button>

        <div class="${showConfig ? 'block' : 'hidden'} p-3.5 pt-2 border-t border-slate-200/70 dark:border-slate-800 space-y-3">
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div class="p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2">
              <span class="text-slate-600 dark:text-slate-300 font-semibold">${t('weekly_goal_label', 'الهدف الأسبوعي:')}</span>
              <div class="flex items-center gap-1.5">
                <input type="number" step="any" min="0" max="604" value="${state.goal || ''}" placeholder="0" onchange="setGoal(this.value)" class="w-16 min-h-[38px] px-2 py-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center text-sm font-bold text-slate-800 dark:text-white">
                <span class="text-slate-400 text-[11px]">${t('pages_unit', 'صفحة')}</span>
              </div>
            </div>
            <div class="p-2.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-700/80 flex items-center justify-between gap-2">
              <span class="text-slate-600 dark:text-slate-300 font-semibold">${t('study_days_label', 'أيام الحفظ:')}</span>
              <div class="flex items-center gap-1.5">
                <input type="number" min="1" max="7" value="${state.studyDays || 7}" onchange="setStudyDays(this.value)" class="w-14 min-h-[38px] px-2 py-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-center text-sm font-bold text-slate-800 dark:text-white">
                <span class="text-slate-400 text-[11px]">${t('days_unit', 'أيام')}</span>
              </div>
            </div>
            <div class="p-2.5 rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-between gap-2">
              <span class="text-emerald-800 dark:text-emerald-300 font-bold">${t('daily_target_label', 'الهدف اليومي:')}</span>
              <div class="flex items-center gap-1.5">
                <input type="number" step="any" min="0" max="100" value="${state.goal > 0 ? dailyTarget : ''}" placeholder="0" onchange="setDailyGoal(this.value)" class="w-14 min-h-[38px] px-2 py-1 rounded-xl border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-slate-900 text-center text-sm font-bold text-emerald-900 dark:text-emerald-200">
                <span class="text-emerald-700 dark:text-emerald-400 text-[11px]">${t('pages_unit', 'صفحة')}</span>
              </div>
            </div>
          </div>

          <div class="space-y-2">
            <div class="flex items-center justify-between text-xs">
              <span class="text-slate-600 dark:text-slate-300 font-semibold">${t('designated_review_days', 'أيام المراجعة المخصصة')} (${formatStdNum(chosenReviewDaysCount)})</span>
              <span class="text-[11px] text-slate-500">${t('today_pages_label', 'اليوم:')} <b class="text-slate-800 dark:text-white">${formatStdNum(today)}</b> ${t('pages_unit', 'صفحة')}</span>
            </div>
            <div class="grid grid-cols-7 sm:flex sm:flex-wrap gap-1 sm:gap-1.5">
              ${dayButtonsHtml}
            </div>
          </div>

          <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">${goalLine}</p>
        </div>
      </div>

      <div class="pt-2 border-t border-slate-100 dark:border-slate-800/80">
        <div class="flex items-center justify-between gap-2 mb-1">
          <h3 class="text-xs font-bold text-slate-900 dark:text-white">${t('needs_review_title', 'تحتاج مراجعة')} ${due.length ? '(' + formatStdNum(due.length) + ')' : ''}</h3>
          ${due.length ? `<button onclick="markAllReviewed()" class="shrink-0 min-h-[34px] px-3 py-1 rounded-xl bg-emerald-700 text-white text-xs font-bold active:scale-95">${t('mark_all_reviewed_btn', 'تمت مراجعة الكل')}</button>` : ''}
        </div>
        ${rows || `<p class="text-[11px] text-slate-500">${t('no_overdue_surahs', 'لا توجد سور متأخرة المراجعة حالياً.')}</p>`}
        ${due.length > 5 ? `<p class="text-[10px] text-slate-400 pt-1">${t('overdue_surahs_limit_note', 'تظهر أقدم 5 سور، وتظهر البقية بعد مراجعتها.')}</p>` : ''}
      </div>
    </div>`;

  lucide.createIcons();
}

// ==========================================
// SMART DAILY REVIEW WARD (الورد اليومي الذكي)
// ==========================================
let isReviewedTodayExpanded = false;

function toggleReviewedTodayExpand() {
  isReviewedTodayExpanded = !isReviewedTodayExpanded;
  renderDailyWard();
}

function renderDailyWard() {
  const container = document.getElementById('dailyWardCard');
  if (!container) return;

  const memorizedCount = Object.keys(state.memorizedSurahs || {}).length;
  if (memorizedCount === 0) {
    container.innerHTML = `
      <div class="rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm text-start font-sans">
        <div class="flex items-center gap-3">
          <div class="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
            <i data-lucide="book-open-check" class="w-5 h-5"></i>
          </div>
          <div class="space-y-0.5 flex-1">
            <h3 class="font-bold text-slate-900 dark:text-white text-sm sm:text-base">${t('daily_ward_title', 'الورد اليومي الذكي للمراجعة')}</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              ${t('daily_ward_empty_desc', 'ابدأ بتحديد السور التي تحفظها في تبويب «حسب السور» أو الصفحات، ليقوم النظام الذكي بجدولة ورد مراجعتك اليومي تلقائياً وفق خوارزمية التكرار المتباعد لمنع التفلت.')}
            </p>
          </div>
        </div>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  const { due, reviewedToday, totalDueCount, reviewedTodayCount, isAllDone } = getDueReviewSurahs();
  const totalTargetToday = totalDueCount + reviewedTodayCount;
  const progressPercent = totalTargetToday > 0 ? Math.round((reviewedTodayCount / totalTargetToday) * 100) : 100;

  let contentHtml = '';

  if (isAllDone && totalDueCount === 0) {
    contentHtml = `
      <div class="space-y-3 font-sans">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-500/20">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/30">
              <i data-lucide="award" class="w-5 h-5"></i>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h3 class="font-bold text-slate-900 dark:text-white text-sm sm:text-base">${t('daily_ward_title', 'الورد اليومي الذكي للمراجعة')}</h3>
                <span class="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">${t('daily_ward_complete_badge', 'مكتمل 100% ✓')}</span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400">${t('daily_ward_complete_desc', 'أتممت مراجعة جميع السور المستحقة في ورد اليوم بنجاح')}</p>
            </div>
          </div>
          <button type="button" onclick="switchMode('tamkeen')"
            class="self-start sm:self-auto px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-sm transition active:scale-95 flex items-center gap-1.5">
            <i data-lucide="brain" class="w-3.5 h-3.5"></i>
            <span>${t('daily_ward_test_tamkeen', 'اختبر حفظك في تمكين')}</span>
          </button>
        </div>

        <div class="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div class="flex items-center gap-2">
            <i data-lucide="sparkle" class="w-4 h-4 text-emerald-600 shrink-0"></i>
            <span class="text-xs font-bold text-emerald-900 dark:text-emerald-200">
              ${t('daily_ward_complete_congrats', 'هنيئاً لك! لا توجد سور مستحقة للمراجعة حالياً. حافظت على عهد القرآن وتثبيت آياته اليوم.')}
            </span>
          </div>
          ${reviewedTodayCount > 0 ? `
            <button type="button" onclick="toggleReviewedTodayExpand()" class="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1 shrink-0">
              <span>${t('daily_ward_reviewed_today', 'عرض ما روجع اليوم')} (${formatStdNum(reviewedTodayCount)})</span>
              <i data-lucide="${isReviewedTodayExpanded ? 'chevron-up' : 'chevron-down'}" class="w-3.5 h-3.5"></i>
            </button>
          ` : ''}
        </div>

        ${isReviewedTodayExpanded && reviewedTodayCount > 0 ? `
          <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
            ${reviewedToday.map(s => `
              <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                <div>
                  <span class="font-bold text-slate-800 dark:text-slate-100">${t('surah_prefix', 'سورة ')}${s.name}</span>
                  <span class="text-[10px] text-slate-400 block">${formatStdNum(s.ayahs)} ${t('ayah', 'آية')}</span>
                </div>
                <span class="text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">${t('daily_ward_done', 'تمت ✓')}</span>
              </div>
            `).join('')}
          </div>
        ` : ''}
      </div>
    `;
  } else {
    // Due surahs exist!
    const dueItemsHtml = due.map(s => {
      let intervalBadge = '';
      if (s.interval <= 4) {
        intervalBadge = `<span class="px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 font-bold text-[10px] border border-rose-300/60 dark:border-rose-800 flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>${t('daily_ward_interval_4', 'كل 4 أيام (تثبيت مكثف)')}</span>`;
      } else if (s.interval <= 14) {
        intervalBadge = `<span class="px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 font-bold text-[10px] border border-amber-300/60 dark:border-amber-800 flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>${t('daily_ward_interval_14', 'كل 14 يوم (متوسط)')}</span>`;
      } else {
        intervalBadge = `<span class="px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-bold text-[10px] border border-emerald-300/60 dark:border-emerald-800 flex items-center gap-1"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>${t('daily_ward_interval_28', 'كل 28 يوم (إتقان تام)')}</span>`;
      }

      const overdueText = s.overdueDays === 999
        ? t('daily_ward_not_reviewed', 'لم تراجع مسبقاً')
        : (s.overdueDays > 0 ? `${t('daily_ward_overdue_prefix', 'متأخرة')} ${formatStdNum(s.overdueDays)} ${t('days_streak', 'أيام')}` : t('daily_ward_due_today', 'مستحقة اليوم'));

      return `
        <div class="p-3 sm:p-3.5 rounded-2xl bg-slate-50/90 dark:bg-slate-800/60 hover:bg-slate-100/80 dark:hover:bg-slate-800 border border-slate-200/90 dark:border-slate-700/80 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-start sm:items-center gap-3">
            <div class="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center shrink-0 border border-emerald-500/20 font-mono">
              ${formatStdNum(s.id)}
            </div>
            <div class="space-y-1">
              <div class="flex flex-wrap items-center gap-2">
                <span class="font-bold text-slate-900 dark:text-white text-sm sm:text-base">${t('surah_prefix', 'سورة ')}${s.name}</span>
                <span class="text-[11px] text-slate-500 dark:text-slate-400 font-medium">(${formatStdNum(s.ayahs)} ${t('ayah', 'آية')} • ${t('p_short', 'ص')} ${formatStdNum(s.startPage)})</span>
                ${intervalBadge}
              </div>
              <div class="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <span class="font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <i data-lucide="clock" class="w-3 h-3"></i>
                  ${overdueText}
                </span>
                ${s.lastReview ? `<span class="text-slate-400">• ${t('daily_ward_last_review', 'آخر مراجعة:')} ${s.lastReview}</span>` : ''}
              </div>
            </div>
          </div>

          <div class="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button type="button" onclick="openPagePreview(${s.startPage})"
              class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-bold transition active:scale-95 flex items-center gap-1"
              title="${t('browse_surah_title', 'تصفح السورة في المصحف')}">
              <i data-lucide="book-open" class="w-3.5 h-3.5"></i>
              <span class="hidden sm:inline">${t('mushaf', 'المصحف')}</span>
            </button>
            <button type="button" onclick="rateSurahReview(${s.id}, ${s.interval}, 'متقن')"
              class="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-xs transition active:scale-95 flex items-center gap-1.5">
              <i data-lucide="check" class="w-3.5 h-3.5"></i>
              <span>${t('daily_ward_mark_done', 'تمت المراجعة ✓')}</span>
            </button>
          </div>
        </div>
      `;
    }).join('');

    contentHtml = `
      <div class="space-y-3.5 font-sans">
        <!-- Top bar with progress and bulk action -->
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/20">
              <i data-lucide="calendar" class="w-5 h-5"></i>
            </div>
            <div>
              <div class="flex items-center gap-2">
                <h3 class="font-bold text-slate-900 dark:text-white text-sm sm:text-base">${t('daily_ward_title', 'الورد اليومي الذكي للمراجعة')}</h3>
                <span class="px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-[11px] font-bold">
                  ${t('daily_ward_remaining_surahs', 'متبقي')} ${formatStdNum(totalDueCount)} ${t('surah_unit', 'سورة')}
                </span>
              </div>
              <p class="text-xs text-slate-500 dark:text-slate-400">
                ${t('daily_ward_subdesc', 'مرتبة حسب الأولوية وفترات التكرار المتباعد لتثبيت الحفظ في الصدور')}
              </p>
            </div>
          </div>

          <div class="flex items-center gap-2 self-start sm:self-auto shrink-0">
            <button type="button" onclick="bulkMarkAllDueReviewed()"
              class="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl bg-gradient-to-r from-emerald-700 to-emerald-800 hover:from-emerald-800 hover:to-emerald-900 text-white font-bold text-xs shadow-md transition active:scale-95 flex items-center gap-1.5"
              title="${t('daily_ward_bulk_btn', 'تحديد مراجعة جميع سور الورد اليوم')}">
              <i data-lucide="check-check" class="w-4 h-4"></i>
              <span>${t('daily_ward_bulk_btn', 'تمت مراجعة كل الورد اليوم ✓')}</span>
            </button>
          </div>
        </div>

        <!-- Progress bar -->
        <div class="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
          <div class="flex items-center justify-between text-xs font-bold">
            <span class="text-slate-700 dark:text-slate-300">
              ${t('daily_ward_progress_label', 'إنجاز ورد اليوم')}: <b class="text-emerald-700 dark:text-emerald-400">${formatStdNum(reviewedTodayCount)}</b> ${t('of_total', 'من')} <b class="text-slate-900 dark:text-white">${formatStdNum(totalTargetToday)}</b> ${t('surah_unit', 'سورة')}
            </span>
            <span class="text-emerald-700 dark:text-emerald-400 font-mono">${formatStdNum(progressPercent)}%</span>
          </div>
          <div class="w-full bg-slate-200 dark:bg-slate-700 rounded-full h-2.5 overflow-hidden">
            <div class="bg-gradient-to-r from-emerald-600 to-gold-500 h-2.5 rounded-full transition-all duration-500" style="width: ${progressPercent}%"></div>
          </div>
        </div>

        <!-- Due List -->
        <div class="space-y-2">
          ${dueItemsHtml}
        </div>

        <!-- Bottom toggle for already reviewed today -->
        ${reviewedTodayCount > 0 ? `
          <div class="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <button type="button" onclick="toggleReviewedTodayExpand()" class="text-xs font-bold text-emerald-700 dark:text-emerald-400 hover:underline flex items-center gap-1">
              <span>سور راجعتها اليوم (${formatStdNum(reviewedTodayCount)})</span>
              <i data-lucide="${isReviewedTodayExpanded ? 'chevron-up' : 'chevron-down'}" class="w-3.5 h-3.5"></i>
            </button>
            <span class="text-[11px] text-slate-400">تقبل الله طاعتك</span>
          </div>

          ${isReviewedTodayExpanded ? `
            <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
              ${reviewedToday.map(s => `
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between text-xs">
                  <div>
                    <span class="font-bold text-slate-800 dark:text-slate-100">${t('surah_prefix', 'سورة ')}${s.name}</span>
                    <span class="text-[10px] text-slate-400 block">${formatStdNum(s.ayahs)} ${t('ayah', 'آية')}</span>
                  </div>
                  <span class="text-emerald-600 dark:text-emerald-400 font-bold text-[11px]">${t('daily_ward_done', 'تمت ✓')}</span>
                </div>
              `).join('')}
            </div>
          ` : ''}
        ` : ''}
      </div>
    `;
  }

  container.innerHTML = `
    <div class="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-900/10 dark:border-emerald-500/15 p-4 sm:p-5 shadow-sm text-right font-sans transition-all">
      ${contentHtml}
    </div>
  `;

  lucide.createIcons();
}

// ==========================================
// NOTIFICATIONS & REMINDERS (DISABLED)
// ==========================================
function updateReminderUI() {
  // Option removed per user request
}
function openRemindersModal() { }
function closeRemindersModal() { }
function checkDailyReminder() { }

// ==========================================
// MISTAKES NOTEBOOK (دفتر التثبيت وسجل الأخطاء)
// ==========================================
function updateMistakesBadge() {
  const count = (state.mistakesNotebook && state.mistakesNotebook.length) || 0;

  const headerBadge = document.getElementById('headerMistakesCount');
  if (headerBadge) {
    headerBadge.textContent = formatStdNum(count);
    if (count > 0) {
      headerBadge.classList.remove('hidden');
      headerBadge.classList.add('flex');
    } else {
      headerBadge.classList.add('hidden');
      headerBadge.classList.remove('flex');
    }
  }

  const tamkeenBadge = document.getElementById('tamkeenMistakesBadge');
  if (tamkeenBadge) {
    tamkeenBadge.textContent = formatStdNum(count);
    if (count > 0) tamkeenBadge.classList.remove('hidden');
    else tamkeenBadge.classList.add('hidden');
  }

  const modalBadge = document.getElementById('mistakesModalCountBadge');
  if (modalBadge) {
    modalBadge.textContent = count > 0 ? `${formatStdNum(count)} آية` : '0 آية';
  }
}

function openMistakesModal() {
  const modal = document.getElementById('mistakesModal');
  if (!modal) return;
  renderMistakesNotebook();
  updateMistakesBadge();
  modal.classList.remove('hidden');
}

function closeMistakesModal() {
  const modal = document.getElementById('mistakesModal');
  if (modal) modal.classList.add('hidden');
}

function renderMistakesNotebook() {
  const container = document.getElementById('mistakesListContainer');
  if (!container) return;

  const mistakes = state.mistakesNotebook || [];
  updateMistakesBadge();

  if (mistakes.length === 0) {
    container.innerHTML = `
      <div class="h-full flex flex-col items-center justify-center text-center p-8 space-y-3 font-sans">
        <div class="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200 dark:border-emerald-800">
          <i data-lucide="book-open-check" class="w-7 h-7"></i>
        </div>
        <div class="space-y-1">
          <h4 class="font-bold text-slate-900 dark:text-white text-base">${t('mistakes_empty_title', 'ما شاء الله تبارك الله!')}</h4>
          <p class="text-xs text-slate-500 dark:text-slate-400 max-w-sm leading-relaxed">
            ${t('mistakes_empty', 'دفتر التثبيت فارغ! حفظك متقن ومثبت بفضل الله.')}
          </p>
        </div>
        <button type="button" onclick="closeMistakesModal(); switchMode('tamkeen');"
          class="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-md transition active:scale-95 flex items-center gap-1.5">
          <i data-lucide="brain" class="w-4 h-4"></i>
          <span>${t('start_tamkeen_quiz_btn', 'ابدأ اختبار تمكين الآن')}</span>
        </button>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  container.innerHTML = mistakes.map((m) => `
    <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3 font-sans transition hover:border-slate-300 dark:hover:border-slate-600">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="px-2.5 py-0.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-200 text-xs font-bold border border-emerald-300/60 dark:border-emerald-800">
            ${t('surah_prefix', 'سورة ')}${m.surahName || (t('surah_unit', 'سورة') + ' ' + m.surahId)}
          </span>
          <span class="px-2 py-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-mono font-bold">
            ${t('ayah', 'آية')} ${formatStdNum(m.ayahNum)}
          </span>
          ${(m.count && m.count > 1) ? `
            <span class="px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
              ${t('repeated_times', 'تكرر')} ${formatStdNum(m.count)}
            </span>
          ` : ''}
        </div>
        <span class="text-[10px] text-slate-400 font-medium">${m.date || ''}</span>
      </div>

      <!-- Ayah text in authentic Amiri Quran font -->
      <div class="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800/80 text-start">
        <p class="font-quran text-base sm:text-lg text-emerald-950 dark:text-emerald-100 leading-loose" dir="rtl">
          ﴿&nbsp;${m.verse}&nbsp;﴾
        </p>
      </div>

      <!-- Correction comparison -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
        <div class="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/80 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200 space-y-0.5">
          <span class="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 block">${t('correct_answer_label', 'الإجابة الصحيحة:')}</span>
          <p class="font-bold font-quran text-sm" dir="rtl">«${m.correct}»</p>
        </div>
        <div class="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 text-rose-900 dark:text-rose-200 space-y-0.5">
          <span class="text-[10px] font-bold text-rose-700 dark:text-rose-400 block">${t('your_previous_answer_label', 'إجابتك السابقة:')}</span>
          <p class="font-medium font-quran text-sm line-through decoration-rose-500" dir="rtl">«${m.wrongChoice || 'إجابة غير صحيحة'}»</p>
        </div>
      </div>

      <!-- Item actions -->
      <div class="flex items-center justify-between pt-1 gap-2">
        <button type="button" onclick="launchMistakeRetest('${m.id}')"
          class="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs transition active:scale-95 flex items-center gap-1.5">
          <i data-lucide="refresh-cw" class="w-3.5 h-3.5"></i>
          <span>${t('retest_now', 'إعادة الاختبار الآن')}</span>
        </button>
        <button type="button" onclick="removeMistakeFromNotebook('${m.id}')"
          class="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-xs transition active:scale-95 flex items-center gap-1.5">
          <i data-lucide="check" class="w-3.5 h-3.5"></i>
          <span>${t('mastered_done', 'تم الإتقان والتثبيت ✓')}</span>
        </button>
      </div>
    </div>
  `).join('');

  lucide.createIcons();
}

function showConfirmModal({ title = 'تأكيد الإجراء', message = '', confirmText = 'تأكيد', cancelText = 'إلغاء', onConfirm = null, onCancel = null }) {
  const modal = document.getElementById('appConfirmModal');
  const titleEl = document.getElementById('appConfirmTitle');
  const msgEl = document.getElementById('appConfirmMessage');
  const yesBtn = document.getElementById('btnAppConfirmYes');
  const cancelBtn = document.getElementById('btnAppConfirmCancel');
  if (!modal || !yesBtn || !cancelBtn) {
    if (confirm(message || title)) {
      if (typeof onConfirm === 'function') onConfirm();
    } else if (typeof onCancel === 'function') {
      onCancel();
    }
    return;
  }

  if (titleEl) titleEl.textContent = title;
  if (msgEl) msgEl.textContent = message;
  yesBtn.textContent = confirmText;
  cancelBtn.textContent = cancelText;

  const closeAndRun = (cb) => {
    modal.classList.add('hidden');
    yesBtn.onclick = null;
    cancelBtn.onclick = null;
    modal.onclick = null;
    if (typeof cb === 'function') cb();
  };

  yesBtn.onclick = () => closeAndRun(onConfirm);
  cancelBtn.onclick = () => closeAndRun(onCancel);
  modal.onclick = (e) => {
    if (e.target === modal) closeAndRun(onCancel);
  };
  modal.classList.remove('hidden');
}

function confirmClearMistakesNotebook() {
  if (!state.mistakesNotebook || state.mistakesNotebook.length === 0) {
    showToast(t('toast_mistakes_already_empty', 'دفتر التثبيت فارغ بالفعل'));
    return;
  }
  showConfirmModal({
    title: "تفريغ دفتر التثبيت",
    message: "هل أنت متأكد من رغبتك في تفريغ دفتر التثبيت وسجل الأخطاء بالكامل؟",
    confirmText: "نعم، تفريغ الكل",
    cancelText: "إلغاء",
    onConfirm: () => clearMistakesNotebook()
  });
}

function launchMistakeRetest(mistakeId) {
  const m = (state.mistakesNotebook || []).find(x => x.id === mistakeId);
  if (!m) return;
  closeMistakesModal();

  const rawOptions = [
    m.correct,
    m.wrongChoice && m.wrongChoice !== m.correct ? m.wrongChoice : 'إجابة بديلة',
    'خيار تدريبي آخر'
  ];
  const uniqueOptions = [...new Set(rawOptions)].sort(() => 0.5 - Math.random());

  // Reset Tamkeen quiz state and set the target question BEFORE switchMode('tamkeen')
  // so renderTamkeenQuiz() displays it immediately instead of triggering an async fetch.
  tamkeenState.isAnswered = false;
  tamkeenState.selectedOptionIndex = null;
  tamkeenState.isBlurred = true;
  tamkeenState.currentQuestion = {
    surahId: m.surahId,
    surahName: m.surahName,
    ayahNum: m.ayahNum,
    verse: m.verse,
    correct: m.correct,
    mode: m.mode || 'next_ayah',
    options: uniqueOptions,
    shuffledOptions: uniqueOptions,
    source: 'offline'
  };

  switchMode('tamkeen');
  showToast(t('toast_retest_ayah', { ayah: formatStdNum(m.ayahNum), name: m.surahName }));
}

function updateMobileNavBadges() {
  const todayBtn = document.getElementById('mobileTabToday') || document.getElementById('mobileTabSurah');
  if (!todayBtn) return;
  let badge = document.getElementById('mobileDueReviewBadge');
  const { totalDueCount } = (typeof getDueReviewSurahs === 'function') ? getDueReviewSurahs() : { totalDueCount: 0 };
  if (totalDueCount > 0) {
    if (!badge) {
      badge = document.createElement('span');
      badge.id = 'mobileDueReviewBadge';
      badge.className = 'absolute top-1 right-2 px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[9px] font-bold font-mono leading-none shadow-xs';
      todayBtn.classList.add('relative');
      todayBtn.appendChild(badge);
    }
    badge.textContent = formatStdNum(totalDueCount);
    badge.classList.remove('hidden');
  } else if (badge) {
    badge.classList.add('hidden');
  }
}

let isEditingHifzPlan = false;
let planStartMode = 'juz'; // 'juz' | 'surah' | 'page'

function toggleEditHifzPlan(editing) {
  isEditingHifzPlan = Boolean(editing);
  renderTodayHifzPlan();
}

function setPlanStartMode(mode) {
  planStartMode = mode;
  renderTodayHifzPlan();
}

function onPlanJuzChange(juzVal) {
  const j = AJZA.find(x => x.juz === Number(juzVal));
  const input = document.getElementById('planStartPageInput');
  if (j && input) input.value = j.start;
}

function onPlanSurahChange(surahVal) {
  const s = SURAHS.find(x => x.id === Number(surahVal));
  const input = document.getElementById('planStartPageInput');
  if (s && input) input.value = s.startPage;
}

function setPlanPacePreset(val) {
  const input = document.getElementById('planPagesPerDayInput');
  if (input) input.value = val;
}

function submitHifzPlanForm() {
  const pageEl = document.getElementById('planStartPageInput');
  const paceEl = document.getElementById('planPagesPerDayInput');
  const startPage = Math.min(604, Math.max(1, parseInt(pageEl ? pageEl.value : 1) || 1));
  const paceRaw = parseFloat(String(paceEl ? paceEl.value : 1).replace(',', '.')) || 1;
  const pagesPerDay = Math.min(20, Math.max(0.25, Math.round(paceRaw * 100) / 100));

  isEditingHifzPlan = false;
  saveHifzPlan({
    enabled: true,
    startPage,
    pagesPerDay
  });
}

function renderTodayHifzPlan() {
  const container = document.getElementById('todayHifzPlanCard');
  if (!container) return;

  const plan = (typeof normalizeHifzPlan === 'function') ? normalizeHifzPlan(state.hifzPlan) : (state.hifzPlan || { enabled: false, startPage: 1, pagesPerDay: 1 });

  if (!plan.enabled || isEditingHifzPlan) {
    const curJuz = getJuzForPage(plan.startPage);
    const curSurah = SURAHS.find(s => plan.startPage >= s.startPage && plan.startPage <= s.endPage) || SURAHS[0];

    const juzOptions = AJZA.map(j => `<option value="${j.juz}" ${j.juz === curJuz ? 'selected' : ''}>${t('juz', 'الجزء')} ${formatStdNum(j.juz)} (${j.name} - ${t('p_short', 'ص')} ${formatStdNum(j.start)})</option>`).join('');
    const surahOptions = SURAHS.map(s => `<option value="${s.id}" ${s.id === curSurah.id ? 'selected' : ''}>${formatStdNum(s.id)}. ${s.name} (${t('p_short', 'ص')} ${formatStdNum(s.startPage)})</option>`).join('');

    container.innerHTML = `
      <div class="rounded-3xl bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800/70 p-4 sm:p-5 shadow-sm space-y-4 font-sans">
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-10 h-10 rounded-2xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0">
              <i data-lucide="compass" class="w-5 h-5"></i>
            </span>
            <div>
              <h3 class="font-bold text-slate-900 dark:text-white text-sm sm:text-base">${t('hifz_plan_title', 'خطة الحفظ اليومية المخصصة')}</h3>
              <p class="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">${t('hifz_plan_setup_desc', 'حدد نقطة البداية والمقدار اليومي (مثل 0.5 أو 1 صفحة) ليظهر لك وردك تلقائياً كل يوم.')}</p>
            </div>
          </div>
          ${plan.enabled ? `
            <button type="button" onclick="toggleEditHifzPlan(false)" class="px-2.5 py-1 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white bg-slate-100 dark:bg-slate-800">✕</button>
          ` : ''}
        </div>

        <div class="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
          <button type="button" onclick="setPlanStartMode('juz')" class="min-h-[38px] rounded-xl text-xs font-bold transition ${planStartMode === 'juz' ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'}">${t('plan_start_by_juz', 'حسب الجزء')}</button>
          <button type="button" onclick="setPlanStartMode('surah')" class="min-h-[38px] rounded-xl text-xs font-bold transition ${planStartMode === 'surah' ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'}">${t('plan_start_by_surah', 'حسب السورة')}</button>
          <button type="button" onclick="setPlanStartMode('page')" class="min-h-[38px] rounded-xl text-xs font-bold transition ${planStartMode === 'page' ? 'bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300 shadow-xs' : 'text-slate-600 dark:text-slate-400'}">${t('plan_start_by_page', 'رقم الصفحة')}</button>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div class="space-y-1.5">
            ${planStartMode === 'juz' ? `
              <select onchange="onPlanJuzChange(this.value)" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                ${juzOptions}
              </select>
            ` : (planStartMode === 'surah' ? `
              <select onchange="onPlanSurahChange(this.value)" class="w-full min-h-[44px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100">
                ${surahOptions}
              </select>
            ` : '')}
            <div class="flex items-center gap-2">
              <label for="planStartPageInput" class="text-xs font-semibold text-slate-500 whitespace-nowrap">${t('plan_start_by_page', 'رقم الصفحة')}:</label>
              <input id="planStartPageInput" type="number" min="1" max="604" value="${plan.startPage}" class="w-full min-h-[42px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-center text-slate-900 dark:text-white">
            </div>
          </div>

          <div class="space-y-1.5">
            <div class="flex items-center gap-2">
              <label for="planPagesPerDayInput" class="text-xs font-semibold text-slate-500 whitespace-nowrap">${t('plan_daily_pace', 'المقدار اليومي')}:</label>
              <input id="planPagesPerDayInput" type="number" step="any" min="0.25" max="20" value="${plan.pagesPerDay}" class="w-full min-h-[42px] px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-sm font-bold text-center text-slate-900 dark:text-white">
            </div>
            <div class="flex items-center gap-1.5">
              <button type="button" onclick="setPlanPacePreset(0.5)" class="flex-1 min-h-[34px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-xs font-bold text-slate-700 dark:text-slate-300">0.5 ${t('p_short', 'ص')}</button>
              <button type="button" onclick="setPlanPacePreset(1)" class="flex-1 min-h-[34px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-xs font-bold text-slate-700 dark:text-slate-300">1 ${t('p_short', 'ص')}</button>
              <button type="button" onclick="setPlanPacePreset(2)" class="flex-1 min-h-[34px] rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-xs font-bold text-slate-700 dark:text-slate-300">2 ${t('p_short', 'ص')}</button>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-2 pt-1">
          <button type="button" onclick="submitHifzPlanForm()" class="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow-sm transition active:scale-95">
            ${t('plan_activate_btn', 'تفعيل الخطة')}
          </button>
          ${plan.enabled ? `
            <button type="button" onclick="isEditingHifzPlan = false; disableHifzPlan();" class="min-h-[44px] py-2.5 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-xs font-bold transition active:scale-95">
              ${t('plan_disable_btn', 'إيقاف الخطة')}
            </button>
          ` : ''}
        </div>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  const assignment = getTodayHifzAssignment();
  if (!assignment || !assignment.enabled) return;

  if (assignment.isReviewDay) {
    const pagesHtml = assignment.reviewPages.length > 0
      ? assignment.reviewPages.map(p => `
          <button type="button" onclick="openPagePreview(${p})" class="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900 border border-amber-300/70 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center gap-1.5 transition active:scale-95">
            <i data-lucide="book-open" class="w-3.5 h-3.5 text-amber-600 dark:text-amber-400"></i>
            <span>${t('page', 'صفحة')} ${formatStdNum(p)}</span>
          </button>
        `).join('')
      : `<p class="text-xs text-slate-500 dark:text-slate-400">${t('plan_review_day_empty', 'لا توجد صفحات محفوظة جديدة للمراجعة في هذه الدورة بعد.')}</p>`;

    container.innerHTML = `
      <div class="rounded-3xl bg-gradient-to-br from-amber-50 via-white to-amber-50/40 dark:from-amber-950/40 dark:via-slate-900 dark:to-slate-900 border-2 border-amber-400/60 dark:border-amber-700/60 p-4 sm:p-5 shadow-sm space-y-3.5 font-sans">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-sm">
              <i data-lucide="rotate-ccw" class="w-5 h-5"></i>
            </span>
            <div>
              <span class="inline-block px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[11px] font-bold mb-0.5">${t('plan_review_day_badge', 'يوم المراجعة')}</span>
              <h3 class="font-bold text-slate-900 dark:text-white text-sm sm:text-base">${t('plan_review_day_title', 'مراجعة ما تم حفظه منذ المراجعة السابقة')}</h3>
            </div>
          </div>
          <button type="button" onclick="toggleEditHifzPlan(true)" class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 transition active:scale-95">
            ${t('plan_edit_btn', 'تعديل الخطة')}
          </button>
        </div>

        <div class="flex flex-wrap gap-2">
          ${pagesHtml}
        </div>

        ${assignment.isReviewDoneToday ? `
          <div class="p-3 rounded-2xl bg-emerald-100/80 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 text-xs font-bold flex items-center gap-2">
            <i data-lucide="check-circle-2" class="w-4 h-4 text-emerald-600"></i>
            <span>${t('plan_review_done_msg', 'ما شاء الله! أتممت مراجعة اليوم')}</span>
          </div>
        ` : (assignment.reviewPages.length > 0 ? `
          <button type="button" onclick="completeTodayPlanReview()" class="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold shadow-sm transition active:scale-95">
            ${t('plan_mark_review_done_btn', 'تمت مراجعة اليوم ✓')}
          </button>
        ` : '')}
      </div>
    `;
    lucide.createIcons();
    return;
  }

  // Memorization Day
  if (assignment.isDoneToday) {
    const doneLabels = (assignment.completedToday || []).map(item => {
      if (typeof item === 'object' && item.page) {
        return `${t('page', 'صفحة')} ${formatStdNum(item.page)} (${t('plan_part_label', 'الجزء')} ${formatStdNum(item.part)}/${formatStdNum(item.totalParts)})`;
      }
      return `${t('page', 'صفحة')} ${formatStdNum(item)}`;
    }).join(' • ');

    container.innerHTML = `
      <div class="rounded-3xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-400/70 dark:border-emerald-800 p-4 sm:p-5 shadow-sm space-y-2.5 font-sans">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2.5">
            <span class="w-10 h-10 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <i data-lucide="check-circle-2" class="w-5 h-5"></i>
            </span>
            <div>
              <h3 class="font-bold text-emerald-950 dark:text-emerald-100 text-sm sm:text-base">${t('plan_done_today_msg', 'ما شاء الله! أتممت ورد الحفظ لهذا اليوم')}</h3>
              <p class="text-xs text-emerald-700 dark:text-emerald-300 font-semibold">${doneLabels}</p>
            </div>
          </div>
          <button type="button" onclick="toggleEditHifzPlan(true)" class="px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300">
            ${t('plan_edit_btn', 'تعديل الخطة')}
          </button>
        </div>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  if (assignment.isPlanFinished) {
    container.innerHTML = `
      <div class="rounded-3xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-400 dark:border-emerald-800 p-4 sm:p-5 shadow-sm flex items-center justify-between gap-3 font-sans">
        <span class="text-sm font-bold text-emerald-900 dark:text-emerald-200">${t('khatm_congrats', 'ما شاء الله! أتممت حفظ جميع الصفحات من نقطة البداية حتى نهاية المصحف 🎉')}</span>
        <button type="button" onclick="toggleEditHifzPlan(true)" class="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold">${t('plan_edit_btn', 'تعديل الخطة')}</button>
      </div>
    `;
    lucide.createIcons();
    return;
  }

  const pagesCardsHtml = assignment.pages.map(p => {
    const surahs = getSurahsForPage(p);
    const juz = getJuzForPage(p);
    const partBadge = assignment.isFractional
      ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 text-[11px] font-bold">${t('plan_part_label', 'الجزء')} ${formatStdNum(assignment.partIndex)}/${formatStdNum(assignment.totalParts)}</span>`
      : '';
    return `
      <div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div class="space-y-1">
          <div class="flex items-center gap-2 flex-wrap">
            <span class="text-base font-black text-emerald-800 dark:text-emerald-300">${t('page', 'صفحة')} ${formatStdNum(p)}</span>
            ${partBadge}
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 font-quran">${surahs} • ${t('juz', 'الجزء')} ${formatStdNum(juz)}</p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" onclick="openPagePreview(${p})" class="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 active:scale-95">
            <i data-lucide="book-open" class="w-3.5 h-3.5 text-emerald-600"></i>
            <span>${t('mushaf', 'المصحف')}</span>
          </button>
          <button type="button" onclick="startTamkeenForPage(${p})" class="min-h-[38px] px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-300/70 dark:border-amber-800 text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 active:scale-95">
            <i data-lucide="brain" class="w-3.5 h-3.5 text-amber-600"></i>
            <span>${t('test_me', 'اختبرني')}</span>
          </button>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="rounded-3xl bg-white dark:bg-slate-900 border-2 border-emerald-500/40 dark:border-emerald-700/60 p-4 sm:p-5 shadow-sm space-y-3.5 font-sans">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2.5">
          <span class="w-10 h-10 rounded-2xl bg-emerald-700 text-white flex items-center justify-center shrink-0 shadow-sm">
            <i data-lucide="bookmark" class="w-5 h-5"></i>
          </span>
          <div>
            <h3 class="font-bold text-slate-900 dark:text-white text-sm sm:text-base">${t('plan_today_memorize', 'ورد الحفظ اليوم')}</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">${formatStdNum(assignment.plan.pagesPerDay)} ${t('pages_per_day', 'صفحة/يوم')}</p>
          </div>
        </div>
        <button type="button" onclick="toggleEditHifzPlan(true)" class="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 transition active:scale-95">
          ${t('plan_edit_btn', 'تعديل الخطة')}
        </button>
      </div>

      <div class="space-y-2">
        ${pagesCardsHtml}
      </div>

      <button type="button" onclick="completeTodayHifzAssignment()" class="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold shadow-sm transition active:scale-95">
        ${t('plan_mark_done_btn', 'تم حفظ ورد اليوم ✓')}
      </button>
    </div>
  `;
  lucide.createIcons();
}

function renderTodaySummary() {
  const el = document.getElementById('todaySummaryCard');
  if (!el) return;
  const streak = typeof getStreak === 'function' ? getStreak() : 0;
  const { totalDueCount } = (typeof getDueReviewSurahs === 'function') ? getDueReviewSurahs() : { totalDueCount: 0 };
  const todayPages = (state.log && state.log[todayStr()]) || 0;
  const assignment = (typeof getTodayHifzAssignment === 'function') ? getTodayHifzAssignment() : { enabled: false };

  let planLine = `🔥 ${formatStdNum(streak)} ${t('days_streak', 'يوم')} • ${formatStdNum(todayPages)} ${t('pages_unit', 'صفحة')}`;
  if (assignment.enabled) {
    if (assignment.isReviewDay) {
      planLine = `${t('plan_review_day_badge', 'يوم المراجعة')} (${formatStdNum(assignment.reviewPages.length)} ${t('pages_unit', 'صفحة')})`;
    } else if (assignment.isDoneToday) {
      planLine = `${t('plan_done_today_msg', 'أتممت ورد اليوم ✓')}`;
    } else if (assignment.pages && assignment.pages.length > 0) {
      const pList = assignment.pages.map(p => formatStdNum(p)).join(', ');
      planLine = `${t('plan_today_memorize', 'ورد الحفظ اليوم')}: ${t('page', 'صفحة')} ${pList}`;
    }
  }

  el.innerHTML = `
    <div class="space-y-3">
      <div class="flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="w-8 h-8 rounded-xl bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
            <i data-lucide="calendar-check" class="w-4 h-4"></i>
          </span>
          <div>
            <h3 class="text-sm font-bold text-slate-900 dark:text-white">${t('today_summary_title', 'وردك وخطة اليوم')}</h3>
            <p class="text-xs text-slate-500 dark:text-slate-400">${planLine}</p>
          </div>
        </div>
        ${totalDueCount > 0 ? `<span class="px-2.5 py-1 rounded-full bg-rose-100 dark:bg-rose-950/70 text-rose-700 dark:text-rose-300 text-xs font-bold">${formatStdNum(totalDueCount)}</span>` : ''}
      </div>
      <button type="button" onclick="switchMode('today', true)"
        class="w-full min-h-[42px] py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold transition active:scale-95 flex items-center justify-center gap-2 shadow-sm">
        <i data-lucide="flame" class="w-4 h-4 text-gold-300"></i>
        <span>${t('open_today_plan', 'فتح خطة اليوم والورد')}</span>
      </button>
    </div>
  `;
  if (window.lucide) lucide.createIcons();
}

function renderAll() {
  updateMetrics();
  renderTodaySummary();
  renderTodayHifzPlan();
  renderPlanner();
  renderDailyWard();
  updateMistakesBadge();
  updateMobileNavBadges();
  if (state.activeView === 'today') { renderTodayHifzPlan(); renderPlanner(); renderDailyWard(); }
  else if (state.activeView === 'surah') renderSurahs();
  else if (state.activeView === 'page') renderPages();
  else if (state.activeView === 'tamkeen') renderTamkeenQuiz();
  else renderJuz();
}

// ==========================================
// NAVIGATION & MODE SWITCHER
// ==========================================
function switchMode(mode, shouldScroll = true) {
  if (typeof triggerHaptic === 'function') triggerHaptic('light');
  if (mode !== 'tamkeen' && typeof stopTamkeenAyahAudio === 'function') stopTamkeenAyahAudio();
  state.activeView = mode;
  const searchFilterBar = document.getElementById('searchFilterBar');
  if (searchFilterBar) {
    searchFilterBar.classList.toggle('hidden', mode !== 'surah' && mode !== 'page');
  }
  const tabToday = document.getElementById('tabModeToday');
  const tabSurah = document.getElementById('tabModeSurah');
  const tabPage = document.getElementById('tabModePage');
  const tabJuz = document.getElementById('tabModeJuz');
  const tabTamkeen = document.getElementById('tabModeTamkeen');
  const viewToday = document.getElementById('viewToday');
  const viewSurahs = document.getElementById('viewSurahs');
  const viewPages = document.getElementById('viewPages');
  const viewJuz = document.getElementById('viewJuz');
  const viewTamkeen = document.getElementById('viewTamkeen');

  const mobileTabs = {
    today: document.getElementById('mobileTabToday'),
    surah: document.getElementById('mobileTabSurah'),
    page: document.getElementById('mobileTabPage'),
    juz: document.getElementById('mobileTabJuz'),
    tamkeen: document.getElementById('mobileTabTamkeen'),
  };

  const activeClasses = ['bg-white', 'dark:bg-slate-900', 'text-emerald-800', 'dark:text-emerald-300', 'shadow-sm', 'font-bold'];
  const inactiveClasses = ['text-slate-600', 'dark:text-slate-400', 'font-semibold'];

  [tabToday, tabSurah, tabPage, tabJuz, tabTamkeen].forEach(tab => {
    if (tab) {
      tab.classList.remove(...activeClasses);
      tab.classList.add(...inactiveClasses);
      tab.setAttribute('aria-selected', 'false');
    }
  });

  const mobileActiveClasses = ['text-emerald-800', 'dark:text-emerald-300', 'bg-emerald-50', 'dark:bg-emerald-950/70', 'font-bold', 'shadow-xs'];
  const mobileInactiveClasses = ['text-slate-500', 'dark:text-slate-400', 'font-semibold', 'hover:text-slate-900', 'dark:hover:text-white'];

  Object.values(mobileTabs).forEach(btn => {
    if (btn) {
      btn.classList.remove(...mobileActiveClasses);
      btn.classList.add(...mobileInactiveClasses);
    }
  });

  if (viewToday) viewToday.classList.add('hidden');
  if (viewSurahs) viewSurahs.classList.add('hidden');
  if (viewPages) viewPages.classList.add('hidden');
  if (viewJuz) viewJuz.classList.add('hidden');
  if (viewTamkeen) viewTamkeen.classList.add('hidden');

  if (mode === 'today') {
    if (tabToday) {
      tabToday.classList.add(...activeClasses);
      tabToday.classList.remove(...inactiveClasses);
      tabToday.setAttribute('aria-selected', 'true');
    }
    if (mobileTabs.today) {
      mobileTabs.today.classList.add(...mobileActiveClasses);
      mobileTabs.today.classList.remove(...mobileInactiveClasses);
    }
    if (viewToday) viewToday.classList.remove('hidden');
    renderTodayHifzPlan();
    renderPlanner();
    renderDailyWard();
  } else if (mode === 'surah') {
    if (tabSurah) {
      tabSurah.classList.add(...activeClasses);
      tabSurah.classList.remove(...inactiveClasses);
      tabSurah.setAttribute('aria-selected', 'true');
    }
    if (mobileTabs.surah) {
      mobileTabs.surah.classList.add(...mobileActiveClasses);
      mobileTabs.surah.classList.remove(...mobileInactiveClasses);
    }
    if (viewSurahs) viewSurahs.classList.remove('hidden');
    renderSurahs();
  } else if (mode === 'page') {
    if (tabPage) {
      tabPage.classList.add(...activeClasses);
      tabPage.classList.remove(...inactiveClasses);
      tabPage.setAttribute('aria-selected', 'true');
    }
    if (mobileTabs.page) {
      mobileTabs.page.classList.add(...mobileActiveClasses);
      mobileTabs.page.classList.remove(...mobileInactiveClasses);
    }
    if (viewPages) viewPages.classList.remove('hidden');
    renderPages();
  } else if (mode === 'juz') {
    if (tabJuz) {
      tabJuz.classList.add(...activeClasses);
      tabJuz.classList.remove(...inactiveClasses);
      tabJuz.setAttribute('aria-selected', 'true');
    }
    if (mobileTabs.juz) {
      mobileTabs.juz.classList.add(...mobileActiveClasses);
      mobileTabs.juz.classList.remove(...mobileInactiveClasses);
    }
    if (viewJuz) viewJuz.classList.remove('hidden');
    renderJuz();
  } else if (mode === 'tamkeen') {
    if (tabTamkeen) {
      tabTamkeen.classList.add(...activeClasses);
      tabTamkeen.classList.remove(...inactiveClasses);
      tabTamkeen.setAttribute('aria-selected', 'true');
    }
    if (mobileTabs.tamkeen) {
      mobileTabs.tamkeen.classList.add(...mobileActiveClasses);
      mobileTabs.tamkeen.classList.remove(...mobileInactiveClasses);
    }
    if (viewTamkeen) {
      viewTamkeen.classList.remove('hidden');
      renderTamkeenQuiz();
    }
  }

  if (shouldScroll) {
    const targetSection = (mode === 'today') ? viewToday : (mode === 'surah') ? viewSurahs : (mode === 'page') ? viewPages : (mode === 'juz') ? viewJuz : viewTamkeen;
    if (targetSection) {
      const header = document.querySelector('header');
      const headerHeight = header ? header.offsetHeight : 64;
      const elementPosition = targetSection.getBoundingClientRect().top + window.pageYOffset;
      const offsetPosition = elementPosition - headerHeight - 14;
      window.scrollTo({
        top: Math.max(0, offsetPosition),
        behavior: 'smooth'
      });
    }
  }
}

window.switchMode = switchMode;

// ==========================================
// CARD EXPORT AS IMAGE
// ==========================================
async function saveCardImage() {
  const btnSaveCardAsImage = document.getElementById('btnSaveCardAsImage');
  const btnSaveCardText = document.getElementById('btnSaveCardText');
  const cardElement = document.getElementById('printAchievementCard');
  if (!cardElement || !btnSaveCardAsImage) return;

  btnSaveCardAsImage.disabled = true;
  const defaultBtnText = (typeof t === 'function') ? t('save_card_image_btn', 'حفظ كصورة في الاستوديو') : 'حفظ كصورة في الاستوديو';
  const generatingText = (typeof t === 'function') ? t('generating_image_btn', 'جاري إنشاء الصورة...') : 'جاري إنشاء الصورة...';
  const successText = (typeof t === 'function') ? t('image_download_success', 'تم تنزيل الصورة بنجاح في جهازك!') : 'تم تنزيل الصورة بنجاح في جهازك!';
  const errorText = (typeof t === 'function') ? t('image_generate_error', 'تعذر إنشاء الصورة، يرجى المحاولة مرة أخرى.') : 'تعذر إنشاء الصورة، يرجى المحاولة مرة أخرى.';
  const filePrefix = (typeof t === 'function') ? t('export_file_prefix', 'انجاز_القرآن') : 'انجاز_القرآن';

  if (btnSaveCardText) btnSaveCardText.textContent = generatingText;

  try {
    const canvas = await html2canvas(cardElement, {
      scale: 3,
      useCORS: true,
      backgroundColor: null,
      logging: false
    });

    const fileName = `${filePrefix}_${new Date().toISOString().slice(0, 10)}.png`;

    canvas.toBlob(async (blob) => {
      if (!blob) {
        const dataUrl = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        if (typeof showToast === 'function') showToast(successText);
        btnSaveCardAsImage.disabled = false;
        if (btnSaveCardText) btnSaveCardText.textContent = defaultBtnText;
        return;
      }

      const downloadUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);

      setTimeout(() => {
        URL.revokeObjectURL(downloadUrl);
      }, 1500);

      if (typeof showToast === 'function') showToast(successText);
      btnSaveCardAsImage.disabled = false;
      if (btnSaveCardText) btnSaveCardText.textContent = defaultBtnText;
    }, 'image/png');

  } catch (error) {
    console.error("خطأ في توليد صورة بطاقة الإنجاز:", error);
    if (typeof showToast === 'function') showToast(errorText);
    btnSaveCardAsImage.disabled = false;
    if (btnSaveCardText) btnSaveCardText.textContent = defaultBtnText;
  }
}

// ==========================================
// DOMContentLoaded INITIALIZATION
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
  loadState();
  syncCount();
  renderJuzJumpers();
  renderAll();
  if (typeof applyLanguageToUI === 'function') applyLanguageToUI();
  attachPreviewSwipe();
  lucide.createIcons();

  const installModal = document.getElementById('installAppModal');
  const btnInstall = document.getElementById('btnInstallApp');
  const btnDismissInstall = document.getElementById('btnDismissInstallModal');
  const btnCloseInstall = document.getElementById('btnCloseInstallModal');
  const btnBannerInstall = document.getElementById('btnBannerInstall');
  const btnDismissInstallBanner = document.getElementById('btnDismissInstallBanner');

  if (btnInstall) {
    btnInstall.addEventListener('click', () => {
      if (isAppInstalled()) {
        showToast(t('toast_already_installed', 'التطبيق مثبت بالفعل على جهازك ويعمل دون اتصال!'));
      } else {
        triggerInstallFlow();
      }
    });
  }

  if (btnBannerInstall) {
    btnBannerInstall.addEventListener('click', () => {
      triggerInstallFlow();
    });
  }

  if (btnDismissInstallBanner) {
    btnDismissInstallBanner.addEventListener('click', () => {
      sessionStorage.setItem('dismiss_install_banner', 'true');
      const banner = document.getElementById('installReminderBanner');
      if (banner) banner.classList.add('hidden');
    });
  }

  if (btnCloseInstall) btnCloseInstall.addEventListener('click', () => installModal.classList.add('hidden'));
  if (btnDismissInstall) btnDismissInstall.addEventListener('click', () => installModal.classList.add('hidden'));

  updateInstallUI();

  const btnHeaderTamkeen = document.getElementById('btnHeaderTamkeen');
  const viewTamkeen = document.getElementById('viewTamkeen');
  if (btnHeaderTamkeen && viewTamkeen) {
    btnHeaderTamkeen.addEventListener('click', () => {
      switchMode('tamkeen');
      viewTamkeen.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const btnHeroTamkeen = document.getElementById('btnHeroTamkeen');
  if (btnHeroTamkeen && viewTamkeen) {
    btnHeroTamkeen.addEventListener('click', () => {
      switchMode('tamkeen');
      viewTamkeen.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  loadTamkeenStats();

  const tabToday = document.getElementById('tabModeToday');
  const tabSurah = document.getElementById('tabModeSurah');
  const tabPage = document.getElementById('tabModePage');
  const tabJuz = document.getElementById('tabModeJuz');
  const tabTamkeen = document.getElementById('tabModeTamkeen');

  if (tabToday) tabToday.addEventListener('click', () => switchMode('today', true));
  if (tabSurah) tabSurah.addEventListener('click', () => switchMode('surah', true));
  if (tabPage) tabPage.addEventListener('click', () => switchMode('page', true));
  if (tabJuz) tabJuz.addEventListener('click', () => switchMode('juz', true));
  if (tabTamkeen) tabTamkeen.addEventListener('click', () => switchMode('tamkeen', true));

  const mobileTabs = {
    today: document.getElementById('mobileTabToday'),
    surah: document.getElementById('mobileTabSurah'),
    page: document.getElementById('mobileTabPage'),
    juz: document.getElementById('mobileTabJuz'),
    tamkeen: document.getElementById('mobileTabTamkeen'),
  };

  if (mobileTabs.today) mobileTabs.today.addEventListener('click', () => switchMode('today', true));

  if (mobileTabs.surah) mobileTabs.surah.addEventListener('click', () => switchMode('surah', true));
  if (mobileTabs.page) mobileTabs.page.addEventListener('click', () => switchMode('page', true));
  if (mobileTabs.juz) mobileTabs.juz.addEventListener('click', () => switchMode('juz', true));
  if (mobileTabs.tamkeen) mobileTabs.tamkeen.addEventListener('click', () => switchMode('tamkeen', true));

  // Ensure active mode is applied on init without auto-scrolling
  switchMode(state.activeView || 'surah', false);

  const searchInput = document.getElementById('globalSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      if (state.activeView === 'surah') renderSurahs();
      else if (state.activeView === 'page') renderPages();
    });
  }

  const filterSelect = document.getElementById('filterStatusSelect');
  if (filterSelect) {
    filterSelect.addEventListener('change', (e) => {
      state.currentFilter = e.target.value;
      if (state.activeView === 'surah') renderSurahs();
      else if (state.activeView === 'page') renderPages();
    });
  }

  const resetModal = document.getElementById('resetConfirmModal');
  const btnResetConfirm = document.getElementById('btnResetConfirm');
  const btnResetCancel = document.getElementById('btnResetCancel');
  const btnResetYes = document.getElementById('btnResetYes');

  if (btnResetConfirm && resetModal) btnResetConfirm.addEventListener('click', () => resetModal.classList.remove('hidden'));
  if (btnResetCancel && resetModal) btnResetCancel.addEventListener('click', () => resetModal.classList.add('hidden'));
  if (resetModal) {
    resetModal.addEventListener('click', (e) => {
      if (e.target === resetModal) resetModal.classList.add('hidden');
    });
  }

  if (btnResetYes && resetModal) {
    btnResetYes.addEventListener('click', () => {
      // 1. Reset all state properties completely as if accessing for the very first time
      state.memorizedPages = {};
      state.memorizedSurahs = {};
      state.surahSnapshots = {};
      state.reviews = {};
      state.log = {};
      state.goal = 0;
      state.studyDays = 7;
      state.reviewDays = [];
      state.reviewLog = {};
      state.surahIntervals = {};
      state.userName = '';
      state.ayahs = {};
      state.lastCount = null;
      state.autoSync = true;
      state.currentFilter = 'all';
      state.searchQuery = '';
      state.weekOffset = 0;
      state.recoveryDays = 1;
      state.recoveredDates = {};
      state.recoveryMode = 'auto';
      state.lastAwardedMilestone = 0;
      state.reminderSettings = { enabled: false, time: '20:00', lastNotifiedDate: '' };
      state.mistakesNotebook = [];
      state.dailyWardCompleted = {};
      state.hifzPlan = normalizeHifzPlan(null);

      // 2. Reset Tamkeen stats and session questions
      if (typeof tamkeenState !== 'undefined') {
        tamkeenState.stats = { total: 0, correct: 0, streak: 0, bestStreak: 0 };
        tamkeenState.currentQuestion = null;
        tamkeenState.isAnswered = false;
        tamkeenState.history = [];
      }
      if (typeof saveTamkeenStats === 'function') saveTamkeenStats();
      if (typeof updateTamkeenStatsUI === 'function') updateTamkeenStatsUI();

      // 3. Clear LocalStorage and SessionStorage completely for this user
      try {
        localStorage.removeItem(STORAGE_KEY);
        localStorage.removeItem('quran_tracker_tamkeen_stats');
        localStorage.removeItem('itqan_tutorial_seen');
        sessionStorage.removeItem('dismiss_tutorial_prompt');
        Object.keys(localStorage).forEach(k => {
          if (k.startsWith('tamkeen_surah_')) {
            localStorage.removeItem(k);
          }
        });
      } catch (e) {
        console.error("خطأ أثناء تصفير التخزين:", e);
      }

      // 4. Reset form inputs
      const studentInput = document.getElementById('studentNameInput');
      if (studentInput) studentInput.value = '';

      const searchInput = document.getElementById('globalSearchInput');
      if (searchInput) searchInput.value = '';

      const filterSelect = document.getElementById('filterStatusSelect');
      if (filterSelect) filterSelect.value = 'all';

      // 5. Save clean state and refresh UI
      syncCount();
      saveState();
      switchMode('surah', false);
      renderAll();

      if (typeof renderMistakesNotebook === 'function') renderMistakesNotebook();
      if (typeof updateMistakesBadge === 'function') updateMistakesBadge();
      if (typeof updateStudentNameDisplay === 'function') updateStudentNameDisplay();
      if (typeof checkNewUserTutorial === 'function') checkNewUserTutorial();

      resetModal.classList.add('hidden');
      showToast(t('toast_reset_all_done', 'تم تصفير جميع البيانات بنجاح والبدء من جديد كأول مرة!'));
    });
  }

  const backupModal = document.getElementById('backupModal');
  const jsonTextarea = document.getElementById('jsonStateTextarea');
  const btnBackup = document.getElementById('btnBackupModal');
  const btnBackupCard = document.getElementById('btnBackupCard');
  const btnCloseBackup = document.getElementById('btnCloseBackupModal');
  const btnExportJson = document.getElementById('btnExportJsonFile');
  const btnCopyJson = document.getElementById('btnCopyJsonText');
  const importInput = document.getElementById('importJsonFileInput');

  const openBackupModal = () => {
    if (!backupModal || !jsonTextarea) return;
    jsonTextarea.value = JSON.stringify({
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
      lastAwardedMilestone: state.lastAwardedMilestone || 0,
      recoveryMode: state.recoveryMode || 'auto',
      mistakesNotebook: state.mistakesNotebook || [],
      dailyWardCompleted: state.dailyWardCompleted || {},
      hifzPlan: state.hifzPlan || {},
      reminderSettings: state.reminderSettings || { enabled: false, time: '20:00', lastNotifiedDate: null },
      exportedAt: new Date().toISOString()
    }, null, 2);
    backupModal.classList.remove('hidden');
    if (window.lucide) lucide.createIcons();
  };

  if (btnBackup) btnBackup.addEventListener('click', openBackupModal);
  if (btnBackupCard) btnBackupCard.addEventListener('click', openBackupModal);

  if (btnCloseBackup && backupModal) btnCloseBackup.addEventListener('click', () => backupModal.classList.add('hidden'));

  if (btnCopyJson && jsonTextarea) {
    btnCopyJson.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(jsonTextarea.value);
        showToast(t('toast_backup_copied', 'تم نسخ بيانات النسخة إلى الحافظة!'));
      } catch (e) {
        jsonTextarea.select();
        document.execCommand('copy');
        showToast(t('toast_backup_copied', 'تم نسخ البيانات!'));
      }
    });
  }

  if (btnExportJson) {
    btnExportJson.addEventListener('click', () => {
      const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({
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
        mistakesNotebook: state.mistakesNotebook || [],
        dailyWardCompleted: state.dailyWardCompleted || {},
        hifzPlan: state.hifzPlan || {},
        reminderSettings: state.reminderSettings || { enabled: false, time: '09:00', lastNotifiedDate: null },
        exportedAt: new Date().toISOString()
      }, null, 2));
      const a = document.createElement('a');
      a.href = dataStr;
      a.download = `quran_tracker_backup_${todayStr()}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(t('toast_backup_downloaded', 'تم تحميل ملف النسخة الاحتياطية بنجاح!'));
    });
  }

  if (importInput && backupModal) {
    importInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target.result);
          if (parsed && (parsed.memorizedPages || parsed.memorizedSurahs)) {
            state.memorizedPages = parsed.memorizedPages || {};
            state.memorizedSurahs = parsed.memorizedSurahs || {};
            state.surahSnapshots = parsed.surahSnapshots || {};
            state.reviews = parsed.reviews || {};
            state.log = parsed.log || {};
            state.goal = Math.min(604, Math.max(0, Math.round((parseFloat(parsed.goal) || 0) * 100) / 100));
            state.studyDays = Math.min(7, Math.max(1, parseInt(parsed.studyDays) || 7));
            state.ayahs = parsed.ayahs || {};
            state.reviewDays = Array.isArray(parsed.reviewDays) ? parsed.reviewDays : [];
            state.reviewLog = parsed.reviewLog || {};
            state.surahIntervals = parsed.surahIntervals || {};
            state.userName = parsed.userName || '';
            state.recoveryDays = typeof parsed.recoveryDays === 'number' ? parsed.recoveryDays : 1;
            state.recoveredDates = parsed.recoveredDates || {};
            state.recoveryMode = parsed.recoveryMode === 'manual' ? 'manual' : 'auto';
            state.lastAwardedMilestone = typeof parsed.lastAwardedMilestone === 'number' ? parsed.lastAwardedMilestone : 0;
            state.mistakesNotebook = Array.isArray(parsed.mistakesNotebook) ? parsed.mistakesNotebook : (state.mistakesNotebook || []);
            state.dailyWardCompleted = parsed.dailyWardCompleted || {};
            state.hifzPlan = normalizeHifzPlan(parsed.hifzPlan);
            if (parsed.reminderSettings) state.reminderSettings = parsed.reminderSettings;
            syncCount();
            saveState();
            renderAll();
            backupModal.classList.add('hidden');
            showToast(t('toast_backup_restored', 'تمت استعادة البيانات بنجاح تام!'));
          } else {
            showToast(t('toast_backup_invalid_data', 'الملف لا يحتوي على بيانات حفظ صالحة.'));
          }
        } catch (err) {
          showToast(t('toast_backup_invalid_json', 'ملف JSON غير صالح.'));
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });
  }

  const achievementModal = document.getElementById('achievementModal');
  const btnShareCard = document.getElementById('btnShareCard');
  const btnCloseAchievement = document.getElementById('btnCloseAchievementModal');
  const btnMainSaveImage = document.getElementById('btnMainSaveImage');
  const btnSaveCardAsImage = document.getElementById('btnSaveCardAsImage');

  if (btnShareCard && achievementModal) {
    btnShareCard.addEventListener('click', () => {
      updateMetrics();
      achievementModal.classList.remove('hidden');
    });
  }

  if (btnCloseAchievement && achievementModal) {
    btnCloseAchievement.addEventListener('click', () => achievementModal.classList.add('hidden'));
  }

  if (btnSaveCardAsImage) {
    btnSaveCardAsImage.addEventListener('click', saveCardImage);
  }

  if (btnMainSaveImage && achievementModal) {
    btnMainSaveImage.addEventListener('click', () => {
      updateMetrics();
      achievementModal.classList.remove('hidden');
    });
  }

  const themeBtn = document.getElementById('btnThemeToggle');
  let currentTheme = 'light';
  try {
    currentTheme = localStorage.getItem('quran_tracker_theme') || 'light';
  } catch (e) { }

  function applyAppTheme(theme) {
    document.documentElement.classList.remove('dark', 'sepia-mode');
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else if (theme === 'sepia') {
      document.documentElement.classList.add('sepia-mode');
    }
    currentTheme = theme;
    try { localStorage.setItem('quran_tracker_theme', theme); } catch (e) { }

    if (themeBtn) {
      if (theme === 'dark') {
        themeBtn.title = 'النمط الحالي: ليلي داكن (انقر للتبديل للنهاري)';
        themeBtn.innerHTML = '<i data-lucide="sun" class="w-4 h-4 text-gold-400"></i>';
      } else if (theme === 'sepia') {
        themeBtn.title = 'النمط الحالي: مصحفي دافئ 📜 (انقر للتبديل للداكن)';
        themeBtn.innerHTML = '<i data-lucide="moon" class="w-4 h-4 text-amber-700"></i>';
      } else {
        themeBtn.title = 'النمط الحالي: نهاري فاتح ☀️ (انقر للتبديل للمصحفي الدافئ)';
        themeBtn.innerHTML = '<i data-lucide="palette" class="w-4 h-4 text-emerald-700"></i>';
      }
      if (window.lucide) lucide.createIcons();
    }
  }

  applyAppTheme(currentTheme);

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      if (typeof triggerHaptic === 'function') triggerHaptic('light');
      let nextTheme = 'light';
      if (currentTheme === 'light') nextTheme = 'sepia';
      else if (currentTheme === 'sepia') nextTheme = 'dark';
      else nextTheme = 'light';
      applyAppTheme(nextTheme);
      const themeNames = { light: 'النهاري الفاتح ☀️', sepia: 'المصحفي الدافئ 📜', dark: 'الليلي الداكن 🌙' };
      if (typeof showToast === 'function') showToast(t('toast_theme_switched', { theme: themeNames[nextTheme] }));
    });
  }

  const btnHeaderScrollTop = document.getElementById('btnHeaderScrollTop');
  if (btnHeaderScrollTop) {
    btnHeaderScrollTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    btnHeaderScrollTop.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    });
  }

  const studentInput = document.getElementById('studentNameInput');
  if (studentInput) {
    studentInput.value = state.userName || '';
    studentInput.addEventListener('input', (e) => {
      state.userName = e.target.value;
      updateStudentNameDisplay();
      saveState();
    });
  }

  const aboutModal = document.getElementById('aboutAppModal');
  const btnAbout = document.getElementById('btnAboutModal');
  const btnCloseAbout = document.getElementById('btnCloseAboutModal');
  const btnDismissAbout = document.getElementById('btnDismissAboutModal');

  if (btnAbout && aboutModal) {
    btnAbout.addEventListener('click', () => {
      aboutModal.classList.remove('hidden');
      if (window.lucide) lucide.createIcons();
    });
  }
  if (btnCloseAbout && aboutModal) btnCloseAbout.addEventListener('click', () => aboutModal.classList.add('hidden'));
  if (btnDismissAbout && aboutModal) btnDismissAbout.addEventListener('click', () => aboutModal.classList.add('hidden'));

  // Coach Marks Spotlight & Popover event listeners
  const btnStartTutorialFromBanner = document.getElementById('btnStartTutorialFromBanner');
  const btnDismissTutorialBanner = document.getElementById('btnDismissTutorialBanner');
  const btnLaunchTutorialFromAbout = document.getElementById('btnLaunchTutorialFromAbout');
  const btnCoachMarksSkip = document.getElementById('btnCoachMarksSkip');
  const btnCoachMarksPrev = document.getElementById('btnCoachMarksPrev');
  const btnCoachMarksNext = document.getElementById('btnCoachMarksNext');
  const coachMarksBackdrop = document.getElementById('coachMarksBackdrop');

  if (btnStartTutorialFromBanner) {
    btnStartTutorialFromBanner.addEventListener('click', () => startCoachMarksTour(0));
  }
  if (btnDismissTutorialBanner) {
    btnDismissTutorialBanner.addEventListener('click', () => {
      sessionStorage.setItem('dismiss_tutorial_prompt', 'true');
      const reminder = document.getElementById('newUserTutorialReminder');
      if (reminder) reminder.classList.add('hidden');
    });
  }
  if (btnLaunchTutorialFromAbout) {
    btnLaunchTutorialFromAbout.addEventListener('click', () => {
      if (aboutModal) aboutModal.classList.add('hidden');
      startCoachMarksTour(0);
    });
  }
  if (btnCoachMarksSkip) {
    btnCoachMarksSkip.addEventListener('click', () => stopCoachMarksTour(true));
  }
  if (coachMarksBackdrop) {
    coachMarksBackdrop.addEventListener('click', () => stopCoachMarksTour(false));
  }
  if (btnCoachMarksPrev) {
    btnCoachMarksPrev.addEventListener('click', () => {
      if (currentCoachStep > 0) {
        currentCoachStep--;
        renderCoachStep();
      }
    });
  }
  if (btnCoachMarksNext) {
    btnCoachMarksNext.addEventListener('click', () => {
      if (currentCoachStep < COACH_MARKS_STEPS.length - 1) {
        currentCoachStep++;
        renderCoachStep();
      } else {
        stopCoachMarksTour(true);
        showToast(t('toast_tour_finished', 'جولة موفقة! نسأل الله لك التوفيق والبركة في حفظ كتابه الكريم ✨'));
      }
    });
  }

  checkNewUserTutorial();

  // Mistakes Notebook Modal wiring
  const btnHeaderMistakes = document.getElementById('btnHeaderMistakes');
  const btnCloseMistakesModal = document.getElementById('btnCloseMistakesModal');
  const mistakesModal = document.getElementById('mistakesModal');

  if (btnHeaderMistakes) {
    btnHeaderMistakes.addEventListener('click', () => openMistakesModal());
  }
  if (btnCloseMistakesModal) {
    btnCloseMistakesModal.addEventListener('click', () => closeMistakesModal());
  }

  initPageReciterSelect();

  const resetTamkeenModal = document.getElementById('resetTamkeenConfirmModal');
  const mobileMenuModal = document.getElementById('mobileMenuModal');
  const btnMobileMenu = document.getElementById('btnMobileMenu');
  const btnCloseMobileMenu = document.getElementById('btnCloseMobileMenu');

  if (btnMobileMenu && mobileMenuModal) {
    btnMobileMenu.addEventListener('click', () => {
      mobileMenuModal.classList.remove('hidden');
      if (window.lucide) lucide.createIcons();
    });
  }
  if (btnCloseMobileMenu && mobileMenuModal) {
    btnCloseMobileMenu.addEventListener('click', () => mobileMenuModal.classList.add('hidden'));
  }

  window.addEventListener('click', (e) => {
    if (e.target === backupModal) backupModal.classList.add('hidden');
    if (e.target === achievementModal) achievementModal.classList.add('hidden');
    if (e.target === installModal) installModal.classList.add('hidden');
    if (e.target === aboutModal) aboutModal.classList.add('hidden');
    if (e.target === resetTamkeenModal) closeResetTamkeenModal();
    if (e.target === mistakesModal) closeMistakesModal();
    if (e.target === mobileMenuModal) mobileMenuModal.classList.add('hidden');
    const previewModal = document.getElementById('pagePreviewModal');
    if (previewModal && e.target === previewModal) closePagePreview();
  });
});

// ==========================================
// HISTORY POPSTATE EXIT GUARD
// ==========================================
(function () {
  const modal = document.getElementById('exitConfirmModal');
  if (!modal) return;
  let isGuarded = false;

  if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
    try {
      window.history.scrollRestoration = 'manual';
    } catch (e) { }
  }

  function pushGuard() {
    if (!isGuarded) {
      try {
        history.pushState({ quranTrackerGuard: true }, '', location.href);
        isGuarded = true;
      } catch (e) {
        isGuarded = false;
      }
    }
  }

  pushGuard();

  window.addEventListener('popstate', function () {
    const currentScrollY = window.scrollY || window.pageYOffset || (document.documentElement ? document.documentElement.scrollTop : 0) || 0;

    // 1. If Quran page preview modal is open, close it and preserve exact scroll position
    const previewModal = document.getElementById('pagePreviewModal');
    if (previewModal && !previewModal.classList.contains('hidden')) {
      const scrollYToKeep = (typeof savedPagePreviewScrollY === 'number')
        ? savedPagePreviewScrollY
        : currentScrollY;

      if (typeof closePagePreview === 'function') {
        closePagePreview();
      } else {
        previewModal.classList.add('hidden');
      }
      isGuarded = false;
      pushGuard();

      window.scrollTo(0, scrollYToKeep);
      requestAnimationFrame(() => {
        window.scrollTo(0, scrollYToKeep);
      });
      return;
    }

    // 2. If any other open modal is active, close it and stay in the app at current scroll position
    const otherModals = [
      document.getElementById('appConfirmModal'),
      document.getElementById('mobileMenuModal'),
      document.getElementById('aboutAppModal'),
      document.getElementById('mistakesModal'),
      document.getElementById('backupModal'),
      document.getElementById('resetConfirmModal'),
      document.getElementById('achievementModal'),
      document.getElementById('installAppModal'),
      document.getElementById('resetTamkeenConfirmModal')
    ];
    const openModal = otherModals.find(m => m && !m.classList.contains('hidden'));
    if (openModal) {
      openModal.classList.add('hidden');
      if (typeof stopPageAudio === 'function') stopPageAudio();
      isGuarded = false;
      pushGuard();

      window.scrollTo(0, currentScrollY);
      requestAnimationFrame(() => {
        window.scrollTo(0, currentScrollY);
      });
      return;
    }

    // 3. If exitConfirmModal is already showing, dismiss it and stay
    if (modal && !modal.classList.contains('hidden')) {
      modal.classList.add('hidden');
      isGuarded = false;
      pushGuard();

      window.scrollTo(0, currentScrollY);
      requestAnimationFrame(() => {
        window.scrollTo(0, currentScrollY);
      });
      return;
    }

    // 4. Otherwise, user is on the main screen and wants to exit
    if (isGuarded) {
      isGuarded = false;
      modal.classList.remove('hidden');
    }
  });

  const btnStay = document.getElementById('btnExitStay');
  if (btnStay) {
    btnStay.addEventListener('click', function () {
      modal.classList.add('hidden');
      isGuarded = false;
      pushGuard();
    });
  }

  const btnLeave = document.getElementById('btnExitLeave');
  if (btnLeave) {
    btnLeave.addEventListener('click', function () {
      modal.classList.add('hidden');
      isGuarded = false;
      if (window.history.length > 1) {
        history.back();
      } else {
        window.close();
      }
    });
  }

  modal.addEventListener('click', function (e) {
    if (e.target === modal) {
      modal.classList.add('hidden');
      isGuarded = false;
      pushGuard();
    }
  });
})();

if (typeof window !== 'undefined') {
  window.renderAll = renderAll;
  window.renderCoachStep = renderCoachStep;
  window.startCoachMarksTour = startCoachMarksTour;
  window.stopCoachMarksTour = stopCoachMarksTour;
  window.saveCardImage = saveCardImage;
}
