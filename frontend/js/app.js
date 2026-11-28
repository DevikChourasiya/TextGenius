/**
 * TextGenius Frontend Application Controller (Vanilla JavaScript)
 * Handles SPA navigation, Dashboard, Text Generator, History CRUD, About diagnostics, and Theme persistence.
 */

(() => {
  const {
    getContentTypeLabel,
    getToneLabel,
    getLengthLabel,
    getCreativityMeta,
    computeCounts,
    escapeHtml,
    formatOutputHtml,
    formatDate,
    formatNumber,
    copyToClipboard,
    downloadTextFile,
    showToast,
  } = TextGeniusUtils;

  const SECTION_META = {
    dashboard: {
      title: 'Home / Dashboard',
      subtitle: 'Overview of your AI writing studio and recent generations',
    },
    generator: {
      title: 'Text Generator',
      subtitle: 'Craft tailored content with configurable tone, length, and creativity',
    },
    history: {
      title: 'Generation History',
      subtitle: 'Search, inspect, reuse, and manage content saved in MongoDB',
    },
    about: {
      title: 'About TextGenius',
      subtitle: 'Architecture, tech stack, and live system health diagnostics',
    },
  };

  const QUICK_TEMPLATES = [
    {
      title: 'Tech Blog Post',
      icon: 'bi-journal-richtext',
      desc: 'Structured article with headings & takeaways',
      contentType: 'blog_post',
      tone: 'informative',
      length: 'medium',
      creativity: 'balanced',
      prompt: 'Write an engaging blog post about how responsive web design and AI APIs are shaping modern web applications in 2026.',
      instructions: 'Include an attention-grabbing title, 3 clear subheadings, and a concise takeaway section.',
    },
    {
      title: 'Professional Email',
      icon: 'bi-envelope-paper-fill',
      desc: 'Polished outreach or follow-up message',
      contentType: 'email',
      tone: 'professional',
      length: 'short',
      creativity: 'precise',
      prompt: 'Write a professional email to a professor requesting feedback on my web development practical project proposal named TextGenius.',
      instructions: 'Keep it concise, respectful, and include a clear subject line.',
    },
    {
      title: 'Social Media Caption',
      icon: 'bi-megaphone-fill',
      desc: 'High-engagement post with hashtags',
      contentType: 'social_media',
      tone: 'friendly',
      length: 'short',
      creativity: 'creative',
      prompt: 'Write a LinkedIn and Instagram launch caption announcing our new student-built AI writing assistant web app.',
      instructions: 'Start with a strong hook and add 5 relevant hashtags at the end.',
    },
    {
      title: 'Product Description',
      icon: 'bi-bag-check-fill',
      desc: 'Conversion-ready e-commerce product copy',
      contentType: 'product_description',
      tone: 'creative',
      length: 'medium',
      creativity: 'balanced',
      prompt: 'Write a persuasive product description for an ergonomic mechanical keyboard designed for programmers and writers.',
      instructions: 'Highlight tactile comfort, wireless multi-device switching, and battery life using bullet points.',
    },
    {
      title: 'Academic Essay',
      icon: 'bi-mortarboard-fill',
      desc: 'Well-reasoned thesis & structured paragraphs',
      contentType: 'essay',
      tone: 'formal',
      length: 'long',
      creativity: 'precise',
      prompt: 'Write a formal essay examining the ethical responsibilities and opportunities of Generative AI in higher education.',
      instructions: 'Include a thesis statement, balanced arguments, and a thoughtful conclusion.',
    },
    {
      title: 'Short Story',
      icon: 'bi-book-half',
      desc: 'Imaginative fiction with vivid scene setting',
      contentType: 'short_story',
      tone: 'creative',
      length: 'medium',
      creativity: 'imaginative',
      prompt: 'Write a short story about a late-night coder who discovers an old terminal that replies with advice from the future.',
      instructions: 'Focus on vivid atmosphere and a memorable twist ending.',
    },
  ];

  // Application State
  const state = {
    activeSection: 'dashboard',
    isGenerating: false,
    currentOutputText: '',
    currentRecord: null,
    lastRequestPayload: null,
    historyPage: 1,
    historyLimit: 9,
    historyTotalPages: 1,
    historyItems: [],
    selectedModalItem: null,
    pendingDeleteAction: null,
    health: null,
  };

  // DOM Elements Cache
  const els = {};

  function cacheElements() {
    els.pageTitle = document.getElementById('pageTitle');
    els.pageSubtitle = document.getElementById('pageSubtitle');
    els.activeModelChip = document.getElementById('activeModelChip');
    els.activeModelText = document.getElementById('activeModelText');
    els.sidebarAiStatus = document.getElementById('sidebarAiStatus');
    els.sidebarDbStatus = document.getElementById('sidebarDbStatus');
    els.sidebarHistoryCount = document.getElementById('sidebarHistoryCount');
    els.mobileHistoryCount = document.getElementById('mobileHistoryCount');
    els.systemNoticeBanner = document.getElementById('systemNoticeBanner');
    els.systemNoticeText = document.getElementById('systemNoticeText');
    els.dismissNoticeBtn = document.getElementById('dismissNoticeBtn');
    els.topNewGenBtn = document.getElementById('topNewGenBtn');

    // Theme toggles
    els.themeToggleDesktop = document.getElementById('themeToggleDesktop');
    els.themeToggleMobile = document.getElementById('themeToggleMobile');
    els.themeIconDesktop = document.getElementById('themeIconDesktop');
    els.themeIconMobile = document.getElementById('themeIconMobile');
    els.themeLabelDesktop = document.getElementById('themeLabelDesktop');
    els.themeLabelMobile = document.getElementById('themeLabelMobile');

    // Dashboard
    els.statTotalGenerations = document.getElementById('statTotalGenerations');
    els.statTotalWords = document.getElementById('statTotalWords');
    els.statTopType = document.getElementById('statTopType');
    els.statAiEngine = document.getElementById('statAiEngine');
    els.quickTemplatesGrid = document.getElementById('quickTemplatesGrid');
    els.dashboardRecentList = document.getElementById('dashboardRecentList');

    // Generator
    els.generatorForm = document.getElementById('generatorForm');
    els.promptInput = document.getElementById('promptInput');
    els.promptCharCounter = document.getElementById('promptCharCounter');
    els.promptErrorMsg = document.getElementById('promptErrorMsg');
    els.contentTypeSelect = document.getElementById('contentTypeSelect');
    els.toneSelect = document.getElementById('toneSelect');
    els.additionalInstructionsInput = document.getElementById('additionalInstructionsInput');
    els.instructionsCharCounter = document.getElementById('instructionsCharCounter');
    els.creativityTempLabel = document.getElementById('creativityTempLabel');
    els.generateBtn = document.getElementById('generateBtn');
    els.clearAllBtn = document.getElementById('clearAllBtn');

    // Output
    els.outputMetaBadges = document.getElementById('outputMetaBadges');
    els.copyOutputBtn = document.getElementById('copyOutputBtn');
    els.regenerateBtn = document.getElementById('regenerateBtn');
    els.downloadOutputBtn = document.getElementById('downloadOutputBtn');
    els.generatorErrorBox = document.getElementById('generatorErrorBox');
    els.generatorErrorTitle = document.getElementById('generatorErrorTitle');
    els.generatorErrorText = document.getElementById('generatorErrorText');
    els.closeGenErrorBtn = document.getElementById('closeGenErrorBtn');
    els.outputEmptyState = document.getElementById('outputEmptyState');
    els.outputLoadingState = document.getElementById('outputLoadingState');
    els.outputContentDisplay = document.getElementById('outputContentDisplay');
    els.outputWordCount = document.getElementById('outputWordCount');
    els.outputCharCount = document.getElementById('outputCharCount');
    els.outputReadTime = document.getElementById('outputReadTime');
    els.outputSavedStatus = document.getElementById('outputSavedStatus');

    // History
    els.historySearchInput = document.getElementById('historySearchInput');
    els.historyTypeFilter = document.getElementById('historyTypeFilter');
    els.historyToneFilter = document.getElementById('historyToneFilter');
    els.refreshHistoryBtn = document.getElementById('refreshHistoryBtn');
    els.clearAllHistoryBtn = document.getElementById('clearAllHistoryBtn');
    els.historyErrorBox = document.getElementById('historyErrorBox');
    els.historyGrid = document.getElementById('historyGrid');
    els.historyEmptyState = document.getElementById('historyEmptyState');
    els.historyPaginationNav = document.getElementById('historyPaginationNav');
    els.historyPaginationInfo = document.getElementById('historyPaginationInfo');
    els.historyPrevBtn = document.getElementById('historyPrevBtn');
    els.historyNextBtn = document.getElementById('historyNextBtn');

    // About diagnostics
    els.recheckHealthBtn = document.getElementById('recheckHealthBtn');
    els.diagApi = document.getElementById('diagApi');
    els.diagDb = document.getElementById('diagDb');
    els.diagProvider = document.getElementById('diagProvider');
    els.diagModel = document.getElementById('diagModel');
    els.diagKeyStatus = document.getElementById('diagKeyStatus');

    // Modals
    els.viewHistoryModalEl = document.getElementById('viewHistoryModal');
    els.modalMetaBadges = document.getElementById('modalMetaBadges');
    els.modalPromptText = document.getElementById('modalPromptText');
    els.modalInstructionsWrap = document.getElementById('modalInstructionsWrap');
    els.modalInstructionsText = document.getElementById('modalInstructionsText');
    els.modalCountsText = document.getElementById('modalCountsText');
    els.modalOutputContent = document.getElementById('modalOutputContent');
    els.modalTimestampText = document.getElementById('modalTimestampText');
    els.modalCopyBtn = document.getElementById('modalCopyBtn');
    els.modalReuseBtn = document.getElementById('modalReuseBtn');
    els.modalDeleteBtn = document.getElementById('modalDeleteBtn');

    els.confirmDeleteModalEl = document.getElementById('confirmDeleteModal');
    els.confirmDeleteMessage = document.getElementById('confirmDeleteMessage');
    els.confirmDeleteActionBtn = document.getElementById('confirmDeleteActionBtn');
  }

  let viewModalInstance = null;
  let confirmModalInstance = null;

  /* =========================================================
     THEME MANAGEMENT
  ========================================================== */
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('textgenius-theme', theme);
    const isDark = theme === 'dark';

    const iconClass = isDark ? 'bi bi-sun-fill me-2' : 'bi bi-moon-stars-fill me-2';
    const labelText = isDark ? 'Light Mode' : 'Dark Mode';

    if (els.themeIconDesktop) els.themeIconDesktop.className = iconClass;
    if (els.themeIconMobile) els.themeIconMobile.className = iconClass;
    if (els.themeLabelDesktop) els.themeLabelDesktop.textContent = labelText;
    if (els.themeLabelMobile) els.themeLabelMobile.textContent = labelText;
  }

  function initTheme() {
    const saved = localStorage.getItem('textgenius-theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (prefersDark ? 'dark' : 'light'));

    const toggle = () => {
      const current = document.documentElement.getAttribute('data-theme');
      applyTheme(current === 'dark' ? 'light' : 'dark');
    };

    els.themeToggleDesktop?.addEventListener('click', toggle);
    els.themeToggleMobile?.addEventListener('click', toggle);
  }

  /* =========================================================
     SPA NAVIGATION
  ========================================================== */
  function navigateTo(sectionName, updateHash = true) {
    if (!SECTION_META[sectionName]) sectionName = 'dashboard';
    state.activeSection = sectionName;

    // Toggle visible section
    document.querySelectorAll('.app-section').forEach((sec) => {
      sec.classList.toggle('active', sec.id === `section-${sectionName}`);
    });

    // Update sidebar active links
    document.querySelectorAll('.sidebar-link[data-section]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.section === sectionName);
    });

    // Update topbar title/subtitle
    els.pageTitle.textContent = SECTION_META[sectionName].title;
    els.pageSubtitle.textContent = SECTION_META[sectionName].subtitle;

    if (updateHash && window.location.hash !== `#${sectionName}`) {
      history.replaceState(null, '', `#${sectionName}`);
    }

    // Load fresh data when switching sections
    if (sectionName === 'dashboard') {
      loadDashboardStats();
    } else if (sectionName === 'history') {
      loadHistory();
    } else if (sectionName === 'about') {
      checkSystemHealth();
    } else if (sectionName === 'generator') {
      setTimeout(() => els.promptInput?.focus(), 60);
    }
  }

  function initNavigation() {
    document.querySelectorAll('.sidebar-link[data-section]').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.section));
    });

    document.querySelectorAll('[data-jump]').forEach((btn) => {
      btn.addEventListener('click', () => navigateTo(btn.dataset.jump));
    });

    document.querySelector('.brand-link')?.addEventListener('click', (e) => {
      e.preventDefault();
      navigateTo('dashboard');
    });

    els.topNewGenBtn?.addEventListener('click', () => {
      navigateTo('generator');
      els.promptInput?.focus();
    });

    window.addEventListener('hashchange', () => {
      const hashSection = window.location.hash.replace('#', '');
      if (SECTION_META[hashSection]) {
        navigateTo(hashSection, false);
      }
    });

    const initialHash = window.location.hash.replace('#', '');
    navigateTo(SECTION_META[initialHash] ? initialHash : 'dashboard', false);
  }

  /* =========================================================
     SYSTEM HEALTH & DIAGNOSTICS
  ========================================================== */
  async function checkSystemHealth() {
    try {
      const result = await TextGeniusAPI.getHealth();
      state.health = result;

      const ai = result.services?.ai || {};
      const db = result.services?.database || {};

      // Sidebar status pills
      setPill(els.sidebarAiStatus, ai.configured ? 'Ready' : 'Key Missing', ai.configured ? 'status-ok' : 'status-warn');
      setPill(els.sidebarDbStatus, db.connected ? 'Connected' : 'Offline', db.connected ? 'status-ok' : 'status-warn');

      // Topbar chip
      const dot = els.activeModelChip?.querySelector('.pulse-dot');
      if (ai.configured) {
        els.activeModelText.textContent = `${(ai.provider || 'ai').toUpperCase()} · ${ai.model || 'active'}`;
        dot?.classList.remove('warn');
      } else {
        els.activeModelText.textContent = `${(ai.provider || 'AI').toUpperCase()} · Setup Needed`;
        dot?.classList.add('warn');
      }

      // Dashboard KPI
      els.statAiEngine.textContent = ai.configured
        ? `${(ai.provider || 'AI').toUpperCase()} Ready`
        : 'Needs API Key';

      // About Diagnostics
      els.diagApi.textContent = 'Online (HTTP 200)';
      els.diagApi.className = 'text-success';

      els.diagDb.textContent = db.connected ? 'Connected' : 'Disconnected';
      els.diagDb.className = db.connected ? 'text-success' : 'text-warning';

      els.diagProvider.textContent = (ai.provider || 'Unknown').toUpperCase();
      els.diagModel.textContent = ai.model || 'N/A';

      els.diagKeyStatus.textContent = ai.configured
        ? 'Configured'
        : `Missing (${ai.requiredEnvVar || 'API_KEY'})`;
      els.diagKeyStatus.className = ai.configured ? 'text-success' : 'text-warning';

      // Show helpful setup notice if API key or DB is not ready
      const notices = [];
      if (!ai.configured) {
        notices.push(
          `<strong>AI API key not configured:</strong> Add <code>${escapeHtml(
            ai.requiredEnvVar || 'GEMINI_API_KEY'
          )}</code> to your backend <code>.env</code> file (see <code>.env.example</code>) and restart the server to generate live AI responses.`
        );
      }
      if (!db.connected) {
        notices.push(
          `<strong>MongoDB not connected:</strong> Start local MongoDB or set <code>MONGODB_URI</code> in <code>.env</code> to enable persistent Generation History.`
        );
      }

      if (notices.length > 0) {
        els.systemNoticeText.innerHTML = notices.join('<br />');
        els.systemNoticeBanner.classList.remove('d-none');
      } else {
        els.systemNoticeBanner.classList.add('d-none');
      }
    } catch (_err) {
      setPill(els.sidebarAiStatus, 'Offline', 'status-err');
      setPill(els.sidebarDbStatus, 'Offline', 'status-err');
      els.activeModelText.textContent = 'Server Offline';
      els.statAiEngine.textContent = 'Offline';
      els.diagApi.textContent = 'Unreachable';
      els.diagApi.className = 'text-danger';
    }
  }

  function setPill(el, text, cls) {
    if (!el) return;
    el.textContent = text;
    el.className = `status-pill ${cls}`;
  }

  /* =========================================================
     DASHBOARD: TEMPLATES & STATS
  ========================================================== */
  function renderQuickTemplates() {
    els.quickTemplatesGrid.innerHTML = QUICK_TEMPLATES.map(
      (tpl, idx) => `
        <div class="col-sm-6">
          <button type="button" class="template-card" data-template-idx="${idx}">
            <div class="template-icon"><i class="bi ${tpl.icon}"></i></div>
            <div class="template-title">${escapeHtml(tpl.title)}</div>
            <p class="template-desc">${escapeHtml(tpl.desc)}</p>
          </button>
        </div>
      `
    ).join('');

    els.quickTemplatesGrid.querySelectorAll('.template-card').forEach((card) => {
      card.addEventListener('click', () => {
        const tpl = QUICK_TEMPLATES[Number(card.dataset.templateIdx)];
        if (!tpl) return;
        applyFormOptions({
          prompt: tpl.prompt,
          contentType: tpl.contentType,
          tone: tpl.tone,
          length: tpl.length,
          creativity: tpl.creativity,
          additionalInstructions: tpl.instructions || '',
        });
        navigateTo('generator');
        showToast(`Loaded "${tpl.title}" template`, 'primary');
      });
    });
  }

  async function loadDashboardStats() {
    try {
      const res = await TextGeniusAPI.getHistoryStats();
      const data = res.data || {};

      const totalGens = data.totalGenerations || 0;
      els.statTotalGenerations.textContent = formatNumber(totalGens);
      els.statTotalWords.textContent = formatNumber(data.totalWords || 0);
      els.statTopType.textContent = data.topContentType
        ? getContentTypeLabel(data.topContentType)
        : '—';

      updateHistoryBadges(totalGens);
      renderDashboardRecent(data.recent || []);
    } catch (_err) {
      // Keep graceful defaults if DB is offline
    }
  }

  function updateHistoryBadges(count) {
    const label = formatNumber(count);
    if (els.sidebarHistoryCount) els.sidebarHistoryCount.textContent = label;
    if (els.mobileHistoryCount) els.mobileHistoryCount.textContent = label;
  }

  function renderDashboardRecent(items) {
    if (!items.length) {
      els.dashboardRecentList.innerHTML = `
        <div class="empty-state-mini">
          <i class="bi bi-journal-text"></i>
          <p class="mb-0">No generations yet. Create your first piece of content!</p>
        </div>
      `;
      return;
    }

    els.dashboardRecentList.innerHTML = items
      .map(
        (item) => `
          <div class="recent-item" data-recent-id="${escapeHtml(item._id)}" role="button" tabindex="0">
            <div class="d-flex justify-content-between align-items-center gap-2 mb-1">
              <div class="d-flex gap-1 flex-wrap">
                <span class="meta-badge meta-badge-type">${escapeHtml(getContentTypeLabel(item.contentType))}</span>
                <span class="meta-badge meta-badge-tone">${escapeHtml(getToneLabel(item.tone))}</span>
              </div>
              <span class="small text-muted">${formatNumber(item.wordCount)} words</span>
            </div>
            <div class="recent-prompt">${escapeHtml(item.prompt)}</div>
            <div class="small text-muted mt-1">${escapeHtml(formatDate(item.createdAt))}</div>
          </div>
        `
      )
      .join('');

    els.dashboardRecentList.querySelectorAll('.recent-item').forEach((el) => {
      const openItem = () => {
        const match = items.find((i) => i._id === el.dataset.recentId);
        if (match) openViewModal(match);
      };
      el.addEventListener('click', openItem);
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openItem();
        }
      });
    });
  }

  /* =========================================================
     TEXT GENERATOR WORKSPACE
  ========================================================== */
  function getSelectedRadio(name, fallback) {
    const checked = document.querySelector(`input[name="${name}"]:checked`);
    return checked ? checked.value : fallback;
  }

  function setSelectedRadio(name, value) {
    const target = document.querySelector(`input[name="${name}"][value="${value}"]`);
    if (target) target.checked = true;
  }

  function updateCharCounters() {
    const promptLen = els.promptInput.value.length;
    els.promptCharCounter.textContent = `${formatNumber(promptLen)} / 5,000`;

    const instrLen = els.additionalInstructionsInput.value.length;
    els.instructionsCharCounter.textContent = `${formatNumber(instrLen)} / 1,000`;
  }

  function updateCreativityBadge() {
    const selected = getSelectedRadio('creativityLevel', 'balanced');
    const meta = getCreativityMeta(selected);
    els.creativityTempLabel.textContent = `Temp: ${meta.temp} (${meta.label})`;
  }

  function applyFormOptions({
    prompt = '',
    contentType = 'general',
    tone = 'professional',
    length = 'medium',
    creativity = 'balanced',
    additionalInstructions = '',
  }) {
    els.promptInput.value = prompt;
    els.promptInput.classList.remove('is-invalid');
    els.contentTypeSelect.value = contentType;
    els.toneSelect.value = tone;
    setSelectedRadio('outputLength', length);
    setSelectedRadio('creativityLevel', creativity);
    els.additionalInstructionsInput.value = additionalInstructions;
    updateCharCounters();
    updateCreativityBadge();
  }

  function setGeneratingUI(loading) {
    state.isGenerating = loading;
    els.generateBtn.disabled = loading;
    els.regenerateBtn.disabled = loading || !state.lastRequestPayload;
    els.copyOutputBtn.disabled = loading || !state.currentOutputText;
    els.downloadOutputBtn.disabled = loading || !state.currentOutputText;

    els.generateBtn.querySelector('.btn-generate-content').classList.toggle('d-none', loading);
    els.generateBtn.querySelector('.btn-generate-loading').classList.toggle('d-none', !loading);

    if (loading) {
      hideGeneratorError();
      els.outputEmptyState.classList.add('d-none');
      els.outputContentDisplay.classList.add('d-none');
      els.outputLoadingState.classList.remove('d-none');
    } else {
      els.outputLoadingState.classList.add('d-none');
    }
  }

  function showGeneratorError(title, message) {
    els.generatorErrorTitle.textContent = title || 'Generation Error';
    els.generatorErrorText.textContent = message;
    els.generatorErrorBox.classList.remove('d-none');
    els.generatorErrorBox.classList.add('d-flex');
  }

  function hideGeneratorError() {
    els.generatorErrorBox.classList.add('d-none');
    els.generatorErrorBox.classList.remove('d-flex');
  }

  function renderGeneratedOutput(record, savedToHistory) {
    state.currentRecord = record;
    state.currentOutputText = record.generatedContent || '';

    const { words, chars, readMinutes } = computeCounts(state.currentOutputText);

    els.outputEmptyState.classList.add('d-none');
    els.outputLoadingState.classList.add('d-none');
    els.outputContentDisplay.innerHTML = formatOutputHtml(state.currentOutputText);
    els.outputContentDisplay.classList.remove('d-none');

    els.outputMetaBadges.innerHTML = `
      <span class="meta-badge meta-badge-type">${escapeHtml(getContentTypeLabel(record.contentType))}</span>
      <span class="meta-badge meta-badge-tone">${escapeHtml(getToneLabel(record.tone))}</span>
      <span class="meta-badge meta-badge-neutral">${escapeHtml(getLengthLabel(record.length))}</span>
    `;

    els.outputWordCount.textContent = formatNumber(record.wordCount ?? words);
    els.outputCharCount.textContent = formatNumber(record.charCount ?? chars);
    els.outputReadTime.textContent = `${readMinutes} min`;

    if (savedToHistory) {
      els.outputSavedStatus.innerHTML = `<span class="text-success"><i class="bi bi-check-circle-fill me-1"></i>Saved to MongoDB history</span>`;
    } else {
      els.outputSavedStatus.innerHTML = `<span class="text-warning"><i class="bi bi-exclamation-circle me-1"></i>Generated (MongoDB offline — not saved)</span>`;
    }

    els.copyOutputBtn.disabled = false;
    els.downloadOutputBtn.disabled = false;
    els.regenerateBtn.disabled = !state.lastRequestPayload;
  }

  function clearGeneratorWorkspace() {
    applyFormOptions({
      prompt: '',
      contentType: 'general',
      tone: 'professional',
      length: 'medium',
      creativity: 'balanced',
      additionalInstructions: '',
    });

    state.currentOutputText = '';
    state.currentRecord = null;
    state.lastRequestPayload = null;

    hideGeneratorError();
    els.outputMetaBadges.innerHTML = '';
    els.outputContentDisplay.innerHTML = '';
    els.outputContentDisplay.classList.add('d-none');
    els.outputLoadingState.classList.add('d-none');
    els.outputEmptyState.classList.remove('d-none');

    els.outputWordCount.textContent = '0';
    els.outputCharCount.textContent = '0';
    els.outputReadTime.textContent = '0 min';
    els.outputSavedStatus.innerHTML = '<i class="bi bi-cloud-check me-1"></i>Auto-saves to MongoDB history';

    els.copyOutputBtn.disabled = true;
    els.regenerateBtn.disabled = true;
    els.downloadOutputBtn.disabled = true;

    els.promptInput.focus();
  }

  async function runGeneration(payload) {
    if (state.isGenerating) return;

    state.lastRequestPayload = { ...payload };
    setGeneratingUI(true);

    try {
      const response = await TextGeniusAPI.generateText(payload);

      if (!response?.data?.generatedContent) {
        throw new Error('The AI service returned an empty response. Please try again.');
      }

      renderGeneratedOutput(response.data, response.savedToHistory);
      showToast('Content generated successfully!', 'success');

      // Refresh counts & dashboard data in background
      loadDashboardStats();
    } catch (error) {
      let errorTitle = 'Generation Failed';
      if (error.status === 429) {
        errorTitle = 'Rate Limit Reached';
      } else if (error.code === 'AI_API_NOT_CONFIGURED') {
        errorTitle = 'AI API Key Required';
      } else if (error.status === 400) {
        errorTitle = 'Validation Error';
      }

      const detailList = Array.isArray(error.details) ? ` (${error.details.join(' ')})` : '';
      showGeneratorError(errorTitle, `${error.message}${detailList}`);

      // Restore previous output or empty state cleanly
      if (state.currentOutputText) {
        els.outputContentDisplay.classList.remove('d-none');
      } else {
        els.outputEmptyState.classList.remove('d-none');
      }
    } finally {
      setGeneratingUI(false);
    }
  }

  function initGenerator() {
    els.promptInput.addEventListener('input', () => {
      updateCharCounters();
      if (els.promptInput.value.trim().length >= 3) {
        els.promptInput.classList.remove('is-invalid');
      }
    });

    els.additionalInstructionsInput.addEventListener('input', updateCharCounters);

    document.querySelectorAll('input[name="creativityLevel"]').forEach((radio) => {
      radio.addEventListener('change', updateCreativityBadge);
    });

    // Quick sample prompt chips
    document.querySelectorAll('.prompt-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        els.promptInput.value = chip.dataset.samplePrompt || '';
        if (chip.dataset.sampleType) els.contentTypeSelect.value = chip.dataset.sampleType;
        if (chip.dataset.sampleTone) els.toneSelect.value = chip.dataset.sampleTone;
        els.promptInput.classList.remove('is-invalid');
        updateCharCounters();
        els.promptInput.focus();
      });
    });

    // Keyboard shortcut: Ctrl+Enter / Cmd+Enter to submit
    els.promptInput.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        els.generatorForm.requestSubmit();
      }
    });

    // Form submit
    els.generatorForm.addEventListener('submit', (e) => {
      e.preventDefault();

      const prompt = els.promptInput.value.trim();
      if (prompt.length < 3) {
        els.promptInput.classList.add('is-invalid');
        els.promptErrorMsg.textContent = 'Please enter a prompt of at least 3 characters.';
        els.promptInput.focus();
        return;
      }

      const payload = {
        prompt,
        contentType: els.contentTypeSelect.value,
        tone: els.toneSelect.value,
        length: getSelectedRadio('outputLength', 'medium'),
        creativity: getSelectedRadio('creativityLevel', 'balanced'),
        additionalInstructions: els.additionalInstructionsInput.value.trim(),
      };

      runGeneration(payload);
    });

    // Regenerate using same prompt & settings
    els.regenerateBtn.addEventListener('click', () => {
      if (!state.lastRequestPayload) return;
      runGeneration(state.lastRequestPayload);
    });

    // Copy to clipboard
    els.copyOutputBtn.addEventListener('click', async () => {
      if (!state.currentOutputText) return;
      const ok = await copyToClipboard(state.currentOutputText);
      if (ok) {
        const originalHtml = els.copyOutputBtn.innerHTML;
        els.copyOutputBtn.innerHTML = '<i class="bi bi-check2 me-1"></i><span>Copied!</span>';
        els.copyOutputBtn.classList.replace('btn-outline-primary', 'btn-success');
        showToast('Copied generated text to clipboard!', 'success');
        setTimeout(() => {
          els.copyOutputBtn.innerHTML = originalHtml;
          els.copyOutputBtn.classList.replace('btn-success', 'btn-outline-primary');
        }, 1800);
      } else {
        showToast('Unable to access clipboard automatically.', 'warning');
      }
    });

    // Download output as .txt
    els.downloadOutputBtn.addEventListener('click', () => {
      if (!state.currentOutputText) return;
      const typeSlug = state.currentRecord?.contentType || 'output';
      downloadTextFile(state.currentOutputText, `textgenius-${typeSlug}-${Date.now()}.txt`);
      showToast('Downloaded text file.', 'primary');
    });

    // Clear input & output
    els.clearAllBtn.addEventListener('click', () => {
      clearGeneratorWorkspace();
      showToast('Workspace cleared.', 'primary');
    });

    els.closeGenErrorBtn.addEventListener('click', hideGeneratorError);

    updateCharCounters();
    updateCreativityBadge();
  }

  /* =========================================================
     GENERATION HISTORY (MONGODB CRUD)
  ========================================================== */
  let searchDebounceTimer = null;

  async function loadHistory(page = state.historyPage) {
    state.historyPage = page;
    els.historyErrorBox.classList.add('d-none');

    els.historyGrid.innerHTML = `
      <div class="col-12 text-center py-5 text-muted">
        <div class="spinner-border text-primary mb-2" role="status"></div>
        <div class="small">Loading saved generations from MongoDB...</div>
      </div>
    `;
    els.historyEmptyState.classList.add('d-none');

    try {
      const response = await TextGeniusAPI.getHistory({
        page: state.historyPage,
        limit: state.historyLimit,
        contentType: els.historyTypeFilter.value,
        tone: els.historyToneFilter.value,
        search: els.historySearchInput.value,
      });

      state.historyItems = response.data || [];
      const pagination = response.pagination || { total: 0, page: 1, totalPages: 1 };
      state.historyTotalPages = pagination.totalPages;

      if (
        els.historyTypeFilter.value === 'all' &&
        els.historyToneFilter.value === 'all' &&
        !els.historySearchInput.value.trim()
      ) {
        updateHistoryBadges(pagination.total);
      }

      renderHistoryGrid(state.historyItems, pagination);
    } catch (error) {
      els.historyGrid.innerHTML = '';
      els.historyPaginationNav.classList.add('d-none');
      els.historyErrorBox.textContent = error.message;
      els.historyErrorBox.classList.remove('d-none');
    }
  }

  function renderHistoryGrid(items, pagination) {
    if (!items.length) {
      els.historyGrid.innerHTML = '';
      els.historyEmptyState.classList.remove('d-none');
      els.historyPaginationNav.classList.add('d-none');
      return;
    }

    els.historyEmptyState.classList.add('d-none');
    els.historyGrid.innerHTML = items
      .map(
        (item) => `
          <div class="col-md-6 col-xl-4">
            <article class="history-card">
              <div class="d-flex justify-content-between align-items-center gap-2 mb-2">
                <div class="d-flex gap-1 flex-wrap">
                  <span class="meta-badge meta-badge-type">${escapeHtml(getContentTypeLabel(item.contentType))}</span>
                  <span class="meta-badge meta-badge-tone">${escapeHtml(getToneLabel(item.tone))}</span>
                </div>
                <span class="small text-muted font-mono">${formatNumber(item.wordCount)}w</span>
              </div>

              <h3 class="history-card-prompt" title="${escapeHtml(item.prompt)}">${escapeHtml(item.prompt)}</h3>
              <p class="history-card-excerpt mb-3">${escapeHtml(item.generatedContent)}</p>

              <div class="d-flex justify-content-between align-items-center pt-2 border-top mt-auto gap-2">
                <span class="small text-muted">${escapeHtml(formatDate(item.createdAt))}</span>
                <div class="btn-group btn-group-sm">
                  <button type="button" class="btn btn-outline-primary" data-action="view" data-id="${escapeHtml(item._id)}" title="View full output">
                    <i class="bi bi-eye"></i>
                  </button>
                  <button type="button" class="btn btn-outline-secondary" data-action="copy" data-id="${escapeHtml(item._id)}" title="Copy generated text">
                    <i class="bi bi-clipboard"></i>
                  </button>
                  <button type="button" class="btn btn-outline-danger" data-action="delete" data-id="${escapeHtml(item._id)}" title="Delete item">
                    <i class="bi bi-trash3"></i>
                  </button>
                </div>
              </div>
            </article>
          </div>
        `
      )
      .join('');

    // Wire card actions
    els.historyGrid.querySelectorAll('button[data-action]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const item = state.historyItems.find((i) => i._id === btn.dataset.id);
        if (!item) return;

        if (btn.dataset.action === 'view') {
          openViewModal(item);
        } else if (btn.dataset.action === 'copy') {
          const ok = await copyToClipboard(item.generatedContent);
          showToast(ok ? 'Copied text to clipboard!' : 'Copy failed.', ok ? 'success' : 'warning');
        } else if (btn.dataset.action === 'delete') {
          promptDeleteConfirmation(
            'Are you sure you want to delete this saved generation?',
            () => performDeleteSingle(item._id)
          );
        }
      });
    });

    // Pagination UI
    if (pagination.totalPages > 1) {
      els.historyPaginationNav.classList.remove('d-none');
      els.historyPaginationInfo.textContent = `Page ${pagination.page} of ${pagination.totalPages} (${formatNumber(pagination.total)} total)`;
      els.historyPrevBtn.disabled = pagination.page <= 1;
      els.historyNextBtn.disabled = pagination.page >= pagination.totalPages;
    } else {
      els.historyPaginationNav.classList.add('d-none');
    }
  }

  function openViewModal(item) {
    state.selectedModalItem = item;
    els.modalMetaBadges.innerHTML = `
      <span class="meta-badge meta-badge-type">${escapeHtml(getContentTypeLabel(item.contentType))}</span>
      <span class="meta-badge meta-badge-tone">${escapeHtml(getToneLabel(item.tone))}</span>
      <span class="meta-badge meta-badge-neutral">${escapeHtml(getLengthLabel(item.length))}</span>
      <span class="meta-badge meta-badge-neutral">${escapeHtml(getCreativityMeta(item.creativity).label)}</span>
    `;
    els.modalPromptText.textContent = item.prompt;

    if (item.additionalInstructions) {
      els.modalInstructionsText.textContent = item.additionalInstructions;
      els.modalInstructionsWrap.classList.remove('d-none');
    } else {
      els.modalInstructionsWrap.classList.add('d-none');
    }

    const { words, chars } = computeCounts(item.generatedContent);
    els.modalCountsText.textContent = `${formatNumber(item.wordCount ?? words)} words · ${formatNumber(item.charCount ?? chars)} chars`;
    els.modalOutputContent.innerHTML = formatOutputHtml(item.generatedContent);
    els.modalTimestampText.textContent = `Generated ${formatDate(item.createdAt)}${item.model ? ` · ${item.model}` : ''}`;

    viewModalInstance.show();
  }

  function promptDeleteConfirmation(message, onConfirm) {
    els.confirmDeleteMessage.textContent = message;
    state.pendingDeleteAction = onConfirm;
    confirmModalInstance.show();
  }

  async function performDeleteSingle(id) {
    try {
      await TextGeniusAPI.deleteHistoryItem(id);
      showToast('Generation deleted from history.', 'success');
      viewModalInstance.hide();
      await Promise.all([loadHistory(state.historyPage), loadDashboardStats()]);
    } catch (error) {
      showToast(error.message || 'Failed to delete generation.', 'danger');
    }
  }

  async function performClearAllHistory() {
    try {
      const res = await TextGeniusAPI.clearAllHistory();
      showToast(res.message || 'History cleared.', 'success');
      await Promise.all([loadHistory(1), loadDashboardStats()]);
    } catch (error) {
      showToast(error.message || 'Failed to clear history.', 'danger');
    }
  }

  function initHistoryAndModals() {
    viewModalInstance = new bootstrap.Modal(els.viewHistoryModalEl);
    confirmModalInstance = new bootstrap.Modal(els.confirmDeleteModalEl);

    els.historySearchInput.addEventListener('input', () => {
      clearTimeout(searchDebounceTimer);
      searchDebounceTimer = setTimeout(() => loadHistory(1), 280);
    });

    els.historyTypeFilter.addEventListener('change', () => loadHistory(1));
    els.historyToneFilter.addEventListener('change', () => loadHistory(1));
    els.refreshHistoryBtn.addEventListener('click', () => loadHistory(state.historyPage));

    els.historyPrevBtn.addEventListener('click', () => {
      if (state.historyPage > 1) loadHistory(state.historyPage - 1);
    });

    els.historyNextBtn.addEventListener('click', () => {
      if (state.historyPage < state.historyTotalPages) loadHistory(state.historyPage + 1);
    });

    els.clearAllHistoryBtn.addEventListener('click', () => {
      promptDeleteConfirmation(
        'Are you sure you want to permanently delete ALL saved generation history?',
        performClearAllHistory
      );
    });

    els.confirmDeleteActionBtn.addEventListener('click', async () => {
      confirmModalInstance.hide();
      if (typeof state.pendingDeleteAction === 'function') {
        const fn = state.pendingDeleteAction;
        state.pendingDeleteAction = null;
        await fn();
      }
    });

    els.modalCopyBtn.addEventListener('click', async () => {
      if (!state.selectedModalItem) return;
      const ok = await copyToClipboard(state.selectedModalItem.generatedContent);
      showToast(ok ? 'Copied text to clipboard!' : 'Copy failed.', ok ? 'success' : 'warning');
    });

    els.modalReuseBtn.addEventListener('click', () => {
      if (!state.selectedModalItem) return;
      const item = state.selectedModalItem;
      applyFormOptions({
        prompt: item.prompt,
        contentType: item.contentType,
        tone: item.tone,
        length: item.length || 'medium',
        creativity: item.creativity || 'balanced',
        additionalInstructions: item.additionalInstructions || '',
      });
      renderGeneratedOutput(item, true);
      state.lastRequestPayload = {
        prompt: item.prompt,
        contentType: item.contentType,
        tone: item.tone,
        length: item.length || 'medium',
        creativity: item.creativity || 'balanced',
        additionalInstructions: item.additionalInstructions || '',
      };
      els.regenerateBtn.disabled = false;
      viewModalInstance.hide();
      navigateTo('generator');
      showToast('Loaded prompt and output into Generator.', 'primary');
    });

    els.modalDeleteBtn.addEventListener('click', () => {
      if (!state.selectedModalItem) return;
      const id = state.selectedModalItem._id;
      promptDeleteConfirmation(
        'Delete this saved generation permanently?',
        () => performDeleteSingle(id)
      );
    });

    els.dismissNoticeBtn?.addEventListener('click', () => {
      els.systemNoticeBanner.classList.add('d-none');
    });

    els.recheckHealthBtn?.addEventListener('click', () => {
      checkSystemHealth();
      showToast('System diagnostics refreshed.', 'primary');
    });
  }

  /* =========================================================
     INITIALIZATION
  ========================================================== */
  function init() {
    cacheElements();
    initTheme();
    renderQuickTemplates();
    initGenerator();
    initHistoryAndModals();
    initNavigation();
    checkSystemHealth();
    loadDashboardStats();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
