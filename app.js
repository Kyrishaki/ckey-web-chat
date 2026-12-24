(() => {
  'use strict';

  const STORAGE_KEYS = {
    settings: 'ckey_chat_settings_v1',
    chats: 'ckey_chat_conversations_v1',
    activeId: 'ckey_chat_active_id_v1',
    modelsCache: 'ckey_chat_models_cache_v1',
    wallet: 'ckey_chat_wallet_v1',
    security: 'ckey_chat_security_v1',
  };

  const DEFAULT_SYNC_BACKEND = 'https://ckey-chat-sync-worker.crtm0101.workers.dev';

  const DEFAULT_SECURITY = {
    enabled: false,
    salt: '',
    verifier: '',
    iterations: 210000,
    autoLockMinutes: 0,
    autoLockDisabledV6: true,
    syncUrlDefaultedV7: true,
    failCount: 0,
    lockUntil: 0,
    syncBackendUrl: DEFAULT_SYNC_BACKEND,
    sessionToken: '',
    sessionExpiresAt: 0,
    deviceVaultKeyB64: '',
    autoSync: true,
    syncIncludeKey: true,
    lastSyncAt: null,
    deletedChatIds: [],
  };

  const DEFAULT_WALLET = {
    baseBalance: null, // VND set manually or synced from ckey.vn/api/profile
    spentSinceBase: 0, // VND deducted since baseBalance was set
    totalSpent: 0,     // Cumulative tracked VND spent
    todayKey: '',      // YYYY-MM-DD
    todaySpent: 0,
    requestCount: 0,
    lastSyncedAt: null,
    mode: 'manual',    // 'manual' | 'synced'
    proxyUrl: '',      // Optional self-hosted Cloudflare Worker URL
    profileApiKey: '', // Optional CKEY Profile API Key
    username: '',
  };

  const PROMPT_PRESETS = {
    default:
      'Bạn là trợ lý AI thực chiến, giao tiếp bằng tiếng Việt tự nhiên, rõ ràng và đi thẳng vào vấn đề.',
    story:
      'Bạn là nhà văn sáng tạo, viết truyện tiếng Việt giàu hình ảnh, đối thoại tự nhiên và tôn trọng bối cảnh nhân vật người dùng đưa ra.',
    mature:
      'Bạn là nhà văn chuyên viết tiểu thuyết tâm lý, tình cảm người lớn (18+) bằng tiếng Việt. Nhân vật đều là người trưởng thành. Tập trung xây dựng không khí cuốn hút, chiều sâu cảm xúc, nội tâm tinh tế, đối thoại tự nhiên và nhịp truyện giàu cảm giác; giữ nguyên cách viết hoa tên nhân vật đã xuất hiện và tôn trọng đúng giọng văn, bối cảnh người dùng yêu cầu.',
    code:
      'Bạn là lập trình viên senior. Trả lời ngắn gọn, đưa code sạch, chạy được ngay, kèm giải thích trọng tâm khi cần.',
    translate:
      'Bạn là biên dịch viên chuyên nghiệp. Chỉ dịch sát nghĩa, tự nhiên, giữ đúng sắc thái và định dạng bản gốc.',
    empty: '',
  };

  const DEFAULT_SETTINGS = {
    baseUrl: 'https://api.xah.io/v1',
    apiKey: '',
    model: 'deepseek-v4-1-flash-1017-uncensored',
    systemPrompt: PROMPT_PRESETS.default,
    temperature: 0.7,
    maxTokens: 0,
    noTokenLimitMigratedV5: true,
    autoContinue: true,
    maxAutoContinues: 6,
    crossChatMemory: true,
    memoryNotes: '',
    promptFirstMode: true,
    promptFirstDefaultV25: true,
    maxContextMessages: 24,
    characterHighlights: [],
    customPinTags: [],
    highlightDialogue: false,
    stream: true,
    showReasoning: true,
    enterToSend: true,
    theme: 'dark',
  };

  const FALLBACK_MODELS = [
    {
      id: 'deepseek-v4-1-flash-1017-uncensored',
      description: 'deepseek-v4-1-flash-1017-uncensored',
      pricing: { input: 11500, output: 46000, cache_read: 300, unit: 'VND' },
    },
    {
      id: 'deepseek-v4.1-flash',
      description: 'deepseek-v4.1-flash',
      pricing: { input: 1200, output: 4800, cache_read: 300, unit: 'VND' },
    },
    {
      id: 'deepseek-v4.1-flash-1214',
      description: 'deepseek-v4.1-flash-1214',
      pricing: { input: 3000, output: 10000, cache_read: 300, unit: 'VND' },
    },
    {
      id: 'claude-haiku-5-5',
      description: 'claude-haiku-5-5',
      pricing: { input: 2000, output: 10000, cache_read: 200, unit: 'VND' },
    },
    {
      id: 'gpt-6-luna',
      description: 'gpt-6-luna',
      pricing: { input: 200, output: 750, unit: 'VND' },
    },
  ];

  const QUICK_STARTERS = [
    {
      title: 'Kiểm tra phản hồi nhanh',
      prompt: 'Chào bạn! Hãy giới thiệu ngắn gọn trong 2 câu bạn là ai và có thể giúp gì cho tôi.',
    },
    {
      title: 'Viết truyện / Ý tưởng sáng tạo',
      prompt: 'Lên dàn ý 5 chương cho một truyện ngắn trinh thám diễn ra tại Đà Lạt mùa mưa.',
    },
    {
      title: 'Giải thích & sửa code',
      prompt: 'Giải thích ngắn gọn sự khác nhau giữa fetch streaming SSE và fetch thường trong JavaScript kèm ví dụ gọn.',
    },
    {
      title: 'Dịch thuật tự nhiên',
      prompt: 'Dịch câu sau sang tiếng Việt tự nhiên: "Keep it simple, ship early, and iterate based on real feedback."',
    },
  ];

  const CHAR_PALETTE = [
    '#f472b6', '#38bdf8', '#34d399', '#fbbf24',
    '#c084fc', '#fb923c', '#2dd4bf', '#f87171',
    '#a3e635', '#60a5fa', '#e879f9', '#facc15',
    '#4ade80', '#fb7185', '#22d3ee', '#a78bfa',
  ];

  // App state
  let settings = loadJSON(STORAGE_KEYS.settings, {});
  settings = { ...DEFAULT_SETTINGS, ...settings };
  // One-time migration: remove old 4096/16384 default token cap for existing browsers
  if (!settings.noTokenLimitMigratedV5) {
    settings.maxTokens = 0;
    settings.noTokenLimitMigratedV5 = true;
    saveJSON(STORAGE_KEYS.settings, settings);
  }
  // One-time migration: turn on Prompt-First confirmation mode by default
  if (!settings.promptFirstDefaultV25) {
    settings.promptFirstMode = true;
    settings.promptFirstDefaultV25 = true;
    saveJSON(STORAGE_KEYS.settings, settings);
  }

  let chats = loadJSON(STORAGE_KEYS.chats, []);
  if (!Array.isArray(chats)) chats = [];

  let activeChatId = localStorage.getItem(STORAGE_KEYS.activeId) || '';
  let modelsList = loadJSON(STORAGE_KEYS.modelsCache, FALLBACK_MODELS);
  if (!Array.isArray(modelsList) || modelsList.length === 0) modelsList = FALLBACK_MODELS;
  let wallet = { ...DEFAULT_WALLET, ...loadJSON(STORAGE_KEYS.wallet, {}) };
  let security = { ...DEFAULT_SECURITY, ...loadJSON(STORAGE_KEYS.security, {}) };
  // One-time migration: turn off idle auto-lock for existing browsers
  if (!security.autoLockDisabledV6) {
    security.autoLockMinutes = 0;
    security.autoLockDisabledV6 = true;
    saveJSON(STORAGE_KEYS.security, security);
  }
  // Always connect to the deployed Cloudflare Worker backend when URL is empty
  if (!security.syncBackendUrl || !String(security.syncBackendUrl).trim()) {
    security.syncBackendUrl = DEFAULT_SYNC_BACKEND;
    security.syncUrlDefaultedV7 = true;
    saveJSON(STORAGE_KEYS.security, security);
  }
  // One-time migration v11: clear stale local-only test lock counters when switching to Worker auth
  if (!security.syncEnforcedV11) {
    security.syncBackendUrl = DEFAULT_SYNC_BACKEND;
    security.failCount = 0;
    security.lockUntil = 0;
    security.autoLockMinutes = 0;
    security.syncEnforcedV11 = true;
    saveJSON(STORAGE_KEYS.security, security);
  }
  // Mirror Worker balance endpoint as default proxyUrl when unset
  if (security.syncBackendUrl && !wallet.proxyUrl) {
    wallet.proxyUrl = `${security.syncBackendUrl.replace(/\/+$/, '')}/api/balance`;
    saveJSON(STORAGE_KEYS.wallet, wallet);
  }
  let activeVaultKey = null; // AES-256-GCM CryptoKey held in memory only while unlocked
  let isAppLocked = false;
  let lastActivityAt = Date.now();
  let lockoutTimerId = null;
  let autoLockIntervalId = null;
  let syncPushTimerId = null;
  let isSyncPulling = false;

  let activeModelFilter = 'all';
  let pendingImages = [];
  let isStreaming = false;
  let abortController = null;
  let userAborted = false;
  let autoContinueTimerId = null;
  let toastTimer = null;
  let lastStreamRenderAt = 0;

  // DOM helpers
  const $ = (id) => document.getElementById(id);
  const el = {
    appShell: $('appShell'),
    sidebar: $('sidebar'),
    sidebarBackdrop: $('sidebarBackdrop'),
    toggleSidebarBtn: $('toggleSidebarBtn'),
    closeSidebarBtn: $('closeSidebarBtn'),
    newChatBtn: $('newChatBtn'),
    topNewChatBtn: $('topNewChatBtn'),
    chatSearchInput: $('chatSearchInput'),
    chatList: $('chatList'),
    apiStatusPill: $('apiStatusPill'),
    apiStatusDot: $('apiStatusDot'),
    apiStatusText: $('apiStatusText'),
    openSettingsBtn: $('openSettingsBtn'),
    topSettingsBtn: $('topSettingsBtn'),
    themeToggleBtn: $('themeToggleBtn'),
    openModelModalBtn: $('openModelModalBtn'),
    activeModelLabel: $('activeModelLabel'),
    modelBadge: $('modelBadge'),
    messagesViewport: $('messagesViewport'),
    messagesInner: $('messagesInner'),
    scrollLatestTopBtn: $('scrollLatestTopBtn'),
    topReaderBtn: $('topReaderBtn'),
    novelOverlay: $('novelOverlay'),
    novelCloseBtn: $('novelCloseBtn'),
    novelTitle: $('novelTitle'),
    novelFontDown: $('novelFontDown'),
    novelFontUp: $('novelFontUp'),
    novelThemeBtn: $('novelThemeBtn'),
    novelTocBtn: $('novelTocBtn'),
    novelTocPanel: $('novelTocPanel'),
    novelScroll: $('novelScroll'),
    novelPage: $('novelPage'),
    novelProgressBar: $('novelProgressBar'),
    scrollBottomBtn: $('scrollBottomBtn'),
    setupBanner: $('setupBanner'),
    bannerSetupBtn: $('bannerSetupBtn'),
    imagePreviewRow: $('imagePreviewRow'),
    composerForm: $('composerForm'),
    attachImageBtn: $('attachImageBtn'),
    imageFileInput: $('imageFileInput'),
    messageInput: $('messageInput'),
    sendBtn: $('sendBtn'),
    quickPromptBtn: $('quickPromptBtn'),
    promptFirstToggleBtn: $('promptFirstToggleBtn'),
    // Settings modal
    settingsModal: $('settingsModal'),
    baseUrlInput: $('baseUrlInput'),
    apiKeyInput: $('apiKeyInput'),
    toggleKeyVisBtn: $('toggleKeyVisBtn'),
    testConnectionBtn: $('testConnectionBtn'),
    clearKeyBtn: $('clearKeyBtn'),
    connTestResult: $('connTestResult'),
    settingsModelInput: $('settingsModelInput'),
    pickModelFromSettingsBtn: $('pickModelFromSettingsBtn'),
    systemPromptInput: $('systemPromptInput'),
    tempRange: $('tempRange'),
    tempVal: $('tempVal'),
    maxTokensInput: $('maxTokensInput'),
    streamToggle: $('streamToggle'),
    reasoningToggle: $('reasoningToggle'),
    autoContinueToggle: $('autoContinueToggle'),
    maxAutoContinuesInput: $('maxAutoContinuesInput'),
    charNameInput: $('charNameInput'),
    charColorInput: $('charColorInput'),
    addCharBtn: $('addCharBtn'),
    charTagsList: $('charTagsList'),
    highlightDialogueToggle: $('highlightDialogueToggle'),
    enterToSendToggle: $('enterToSendToggle'),
    crossChatMemoryToggle: $('crossChatMemoryToggle'),
    memoryNotesInput: $('memoryNotesInput'),
    // Pins & Quick Characters Modal
    topPinsBtn: $('topPinsBtn'),
    topPinsCount: $('topPinsCount'),
    pinsModal: $('pinsModal'),
    pinsScopeChips: $('pinsScopeChips'),
    pinsTagFilterChips: $('pinsTagFilterChips'),
    pinsList: $('pinsList'),
    tocList: $('tocList'),
    pinReaderBox: $('pinReaderBox'),
    pinReaderTitle: $('pinReaderTitle'),
    pinReaderContent: $('pinReaderContent'),
    closePinReaderBtn: $('closePinReaderBtn'),
    quickDialogueToggle: $('quickDialogueToggle'),
    quickCharNameInput: $('quickCharNameInput'),
    quickCharColorInput: $('quickCharColorInput'),
    quickAddCharBtn: $('quickAddCharBtn'),
    quickCharsList: $('quickCharsList'),
    // Right-click highlight context menu
    hlContextMenu: $('hlContextMenu'),
    hlCtxLabel: $('hlCtxLabel'),
    hlCtxCopyBtn: $('hlCtxCopyBtn'),
    hlCtxQuickApplyBtn: $('hlCtxQuickApplyBtn'),
    hlCtxQuickText: $('hlCtxQuickText'),
    hlCtxSwatches: $('hlCtxSwatches'),
    hlCtxCustomColor: $('hlCtxCustomColor'),
    hlCtxRemoveBtn: $('hlCtxRemoveBtn'),
    exportDataBtn: $('exportDataBtn'),
    importDataBtn: $('importDataBtn'),
    importFileInput: $('importFileInput'),
    clearAllChatsBtn: $('clearAllChatsBtn'),
    saveSettingsBtn: $('saveSettingsBtn'),
    // Model modal
    modelModal: $('modelModal'),
    modelSearchInput: $('modelSearchInput'),
    refreshModelsBtn: $('refreshModelsBtn'),
    modelFilterChips: $('modelFilterChips'),
    customModelInput: $('customModelInput'),
    useCustomModelBtn: $('useCustomModelBtn'),
    modelStatusText: $('modelStatusText'),
    modelList: $('modelList'),
    // Balance modal
    topBalanceBtn: $('topBalanceBtn'),
    topBalanceText: $('topBalanceText'),
    sidebarBalanceBtn: $('sidebarBalanceBtn'),
    sidebarBalanceValue: $('sidebarBalanceValue'),
    sidebarTodaySpent: $('sidebarTodaySpent'),
    balanceModal: $('balanceModal'),
    balModeLabel: $('balModeLabel'),
    balSyncMeta: $('balSyncMeta'),
    balHeroAmount: $('balHeroAmount'),
    balTodaySpent: $('balTodaySpent'),
    balTotalSpent: $('balTotalSpent'),
    balRequestCount: $('balRequestCount'),
    manualBalanceInput: $('manualBalanceInput'),
    setBalanceBtn: $('setBalanceBtn'),
    resetUsageStatsBtn: $('resetUsageStatsBtn'),
    balModelName: $('balModelName'),
    balPricingGrid: $('balPricingGrid'),
    balanceProxyUrlInput: $('balanceProxyUrlInput'),
    profileApiKeyInput: $('profileApiKeyInput'),
    saveSyncConfigBtn: $('saveSyncConfigBtn'),
    syncBalanceNowBtn: $('syncBalanceNowBtn'),
    syncBalanceResult: $('syncBalanceResult'),
    // Lock Gate
    lockOverlay: $('lockOverlay'),
    lockForm: $('lockForm'),
    lockSubtitle: $('lockSubtitle'),
    lockHoneypot: $('lockHoneypot'),
    lockPasswordInput: $('lockPasswordInput'),
    toggleLockVisBtn: $('toggleLockVisBtn'),
    botCheckBox: $('botCheckBox'),
    botCheckSlider: $('botCheckSlider'),
    botCheckStatus: $('botCheckStatus'),
    lockError: $('lockError'),
    lockSubmitBtn: $('lockSubmitBtn'),
    lockModeBadge: $('lockModeBadge'),
    // Security & Sync Modal
    topLockBtn: $('topLockBtn'),
    openSecurityBtn: $('openSecurityBtn'),
    sidebarSecurityLabel: $('sidebarSecurityLabel'),
    securityModal: $('securityModal'),
    lockStatusCard: $('lockStatusCard'),
    lockStateTitle: $('lockStateTitle'),
    lockStateDesc: $('lockStateDesc'),
    lockNowBtn: $('lockNowBtn'),
    currentPwField: $('currentPwField'),
    currentMasterPwInput: $('currentMasterPwInput'),
    newPwLabel: $('newPwLabel'),
    newMasterPwInput: $('newMasterPwInput'),
    pwStrengthFill: $('pwStrengthFill'),
    pwStrengthLabel: $('pwStrengthLabel'),
    confirmMasterPwInput: $('confirmMasterPwInput'),
    autoLockSelect: $('autoLockSelect'),
    saveMasterPwBtn: $('saveMasterPwBtn'),
    disableMasterPwBtn: $('disableMasterPwBtn'),
    secLockResult: $('secLockResult'),
    syncBackendUrlInput: $('syncBackendUrlInput'),
    autoSyncToggle: $('autoSyncToggle'),
    syncIncludeKeyToggle: $('syncIncludeKeyToggle'),
    saveSyncBackendBtn: $('saveSyncBackendBtn'),
    syncPushBtn: $('syncPushBtn'),
    syncPullBtn: $('syncPullBtn'),
    syncStatusResult: $('syncStatusResult'),
    exportVaultBtn: $('exportVaultBtn'),
    importVaultBtn: $('importVaultBtn'),
    importVaultInput: $('importVaultInput'),
    // Toast
    toast: $('toast'),
  };

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function saveJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      showToast('Bộ nhớ trình duyệt đã đầy. Hãy xóa bớt đoạn chat cũ hoặc ảnh.');
      return false;
    }
  }

  function uid() {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function normalizeBaseUrl(url) {
    const clean = (url || '').trim().replace(/\/+$/, '');
    if (!clean) return DEFAULT_SETTINGS.baseUrl;
    return clean;
  }

  function isMobileViewport() {
    return window.matchMedia('(max-width: 860px)').matches;
  }

  function isTouchDevice() {
    return window.matchMedia('(pointer: coarse)').matches;
  }

  function showToast(msg, duration = 2600) {
    el.toast.textContent = msg;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), duration);
  }

  function applyTheme(theme) {
    const mode = theme === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', mode);
    const meta = document.getElementById('themeColorMeta');
    if (meta) meta.setAttribute('content', mode === 'light' ? '#ffffff' : '#0b1120');
  }

  function saveSecurity() {
    saveJSON(STORAGE_KEYS.security, security);
  }

  function hasLockProtection() {
    return Boolean(security.enabled && security.salt && security.verifier) || Boolean(security.syncBackendUrl);
  }

  function updateSecurityIndicators() {
    const enabled = Boolean(security.enabled && security.salt && security.verifier);
    el.topLockBtn.classList.toggle('locked-on', enabled || Boolean(security.syncBackendUrl));
    el.topLockBtn.title = enabled ? 'Khóa ứng dụng ngay' : 'Bảo mật, khóa & đồng bộ';
    el.sidebarSecurityLabel.textContent = enabled ? 'Đã khóa' : 'Bảo mật';
    el.lockModeBadge.textContent = security.syncBackendUrl
      ? 'Xác thực Server + Mã hóa E2E'
      : 'Khóa cục bộ AES-256';
  }

  function showLockError(msg) {
    el.lockError.textContent = msg;
    el.lockError.hidden = !msg;
  }

  function updateLockoutCountdown() {
    const remaining = security.lockUntil - Date.now();
    if (remaining > 0) {
      const sec = Math.ceil(remaining / 1000);
      el.lockSubmitBtn.disabled = true;
      el.lockPasswordInput.disabled = true;
      el.lockSubmitBtn.textContent = `Tạm khóa (${sec}s)`;
      showLockError(`Đã tạm khóa chống dò mật khẩu. Vui lòng thử lại sau ${sec} giây.`);
      if (!lockoutTimerId) {
        lockoutTimerId = setInterval(updateLockoutCountdown, 1000);
      }
    } else {
      if (lockoutTimerId) {
        clearInterval(lockoutTimerId);
        lockoutTimerId = null;
      }
      el.lockSubmitBtn.disabled = false;
      el.lockPasswordInput.disabled = false;
      el.lockSubmitBtn.textContent = 'Mở khóa';
      if (el.lockError.textContent.startsWith('Đã tạm khóa')) {
        showLockError('');
      }
    }
  }

  function updateBotSliderRequirement() {
    const needSlider = (Number(security.failCount) || 0) >= 2;
    el.botCheckBox.hidden = !needSlider;
    if (needSlider) {
      el.botCheckSlider.value = '0';
      el.botCheckStatus.textContent = 'Chưa đạt';
      el.botCheckStatus.classList.remove('verified');
    }
  }

  function lockApp(clearSession = false) {
    if (!hasLockProtection()) {
      openSecurityModal('lock');
      return;
    }
    if (isStreaming) stopStreaming();
    isAppLocked = true;
    activeVaultKey = null;
    if (clearSession) {
      security.sessionToken = '';
      security.sessionExpiresAt = 0;
      security.deviceVaultKeyB64 = '';
      saveSecurity();
    }
    closeModal('settingsModal');
    closeModal('modelModal');
    closeModal('balanceModal');
    closeModal('securityModal');
    closeSidebarMobile();

    // Remove rendered chats from DOM so DevTools shows nothing while locked
    if (el.chatList) el.chatList.innerHTML = '';
    if (el.messagesInner) el.messagesInner.innerHTML = '';

    el.appShell.hidden = true;
    el.appShell.setAttribute('inert', '');
    el.appShell.setAttribute('aria-hidden', 'true');
    el.lockOverlay.hidden = false;
    el.lockOverlay.setAttribute('aria-hidden', 'false');
    el.lockPasswordInput.value = '';
    el.lockHoneypot.value = '';
    el.lockSubtitle.textContent = security.syncBackendUrl
      ? 'Nhập mật khẩu để mở khóa & đồng bộ các đoạn chat PC ⇄ Điện thoại.'
      : 'Nhập mật khẩu của bạn để mở khóa lịch sử chat & API Key.';
    showLockError('');
    updateBotSliderRequirement();
    updateLockoutCountdown();
    updateSecurityIndicators();
    setTimeout(() => {
      if (!el.lockPasswordInput.disabled) el.lockPasswordInput.focus();
    }, 60);
  }

  function unlockAppUI() {
    isAppLocked = false;
    lastActivityAt = Date.now();
    el.lockOverlay.hidden = true;
    el.lockOverlay.setAttribute('aria-hidden', 'true');
    el.appShell.hidden = false;
    el.appShell.removeAttribute('inert');
    el.appShell.removeAttribute('aria-hidden');
    el.lockPasswordInput.value = '';
    showLockError('');
    updateStatusUI();
    updateSecurityIndicators();
    renderChatList();
    renderMessages(true);
  }

  async function handleUnlockSubmit(e) {
    e.preventDefault();
    if (!window.VaultCrypto) {
      showLockError('Thiếu module bảo mật VaultCrypto.');
      return;
    }
    if (security.lockUntil > Date.now()) {
      updateLockoutCountdown();
      return;
    }

    // 1. Honeypot trap
    if (el.lockHoneypot.value.trim() !== '') {
      security.failCount = Math.max(Number(security.failCount) || 0, 5) + 1;
      security.lockUntil = Date.now() + window.VaultCrypto.getLockoutMs(security.failCount);
      saveSecurity();
      updateLockoutCountdown();
      return;
    }

    // 2. Anti-bot slider after 2 fails
    if ((Number(security.failCount) || 0) >= 2 && Number(el.botCheckSlider.value) < 96) {
      showLockError('Hãy kéo thanh trượt xác minh chống bot tới hết bên phải.');
      return;
    }

    const password = el.lockPasswordInput.value;
    if (!password) {
      showLockError('Vui lòng nhập mật khẩu.');
      return;
    }

    el.lockSubmitBtn.disabled = true;
    el.lockSubmitBtn.textContent = 'Đang xác minh...';
    showLockError('');

    try {
      // 3. Anti-brute-force micro Proof-of-Work delay
      await window.VaultCrypto.solveMicroPow(`${security.salt || 'ckey'}:${Date.now()}`, 2);

      // 4a. Server-side verification if Sync Backend URL is set
      if (security.syncBackendUrl) {
        const res = await fetch(`${security.syncBackendUrl.replace(/\/+$/, '')}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            password,
            website: el.lockHoneypot.value || '',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.ok) {
          security.failCount = (Number(security.failCount) || 0) + 1;
          const retryMs = data.retryAfter
            ? Number(data.retryAfter) * 1000
            : window.VaultCrypto.getLockoutMs(security.failCount);
          if (retryMs > 0) security.lockUntil = Date.now() + retryMs;
          saveSecurity();
          updateBotSliderRequirement();
          if (retryMs > 0) {
            updateLockoutCountdown();
          } else {
            showLockError(data.message || 'Mật khẩu không đúng.');
          }
          return;
        }
        security.sessionToken = data.token || '';
        const ttlSec = Number(data.expiresIn) || (7 * 24 * 60 * 60);
        security.sessionExpiresAt = Date.now() + ttlSec * 1000;
        // Use server-held vaultSalt so PC & Phone always derive the exact same AES-256-GCM key
        if (data.vaultSalt) {
          security.salt = data.vaultSalt;
          const mat = await window.VaultCrypto.deriveVaultMaterial(password, data.vaultSalt, security.iterations || 210000);
          activeVaultKey = mat.cryptoKey;
          security.deviceVaultKeyB64 = mat.encKeyBase64 || '';
        } else if (security.salt) {
          const mat = await window.VaultCrypto.deriveVaultMaterial(password, security.salt, security.iterations || 210000);
          activeVaultKey = mat.cryptoKey;
          security.deviceVaultKeyB64 = mat.encKeyBase64 || '';
        }
      } else {
        // 4b. Local constant-time PBKDF2-SHA256 verification
        const mat = await window.VaultCrypto.deriveVaultMaterial(password, security.salt, security.iterations || 210000);
        const match = window.VaultCrypto.constantTimeEqual(
          mat.verifierBytes,
          window.VaultCrypto.fromBase64(security.verifier)
        );
        if (!match) {
          security.failCount = (Number(security.failCount) || 0) + 1;
          const lockMs = window.VaultCrypto.getLockoutMs(security.failCount);
          if (lockMs > 0) security.lockUntil = Date.now() + lockMs;
          saveSecurity();
          updateBotSliderRequirement();
          if (lockMs > 0) {
            updateLockoutCountdown();
          } else {
            const left = Math.max(1, 3 - security.failCount);
            showLockError(`Mật khẩu không đúng (sai ${security.failCount} lần · còn ${left} lần trước khi tạm khóa).`);
          }
          return;
        }
        activeVaultKey = mat.cryptoKey;
        security.sessionExpiresAt = Date.now() + 7 * 24 * 60 * 60 * 1000;
        security.deviceVaultKeyB64 = mat.encKeyBase64 || '';
      }

      // Success!
      security.failCount = 0;
      security.lockUntil = 0;
      saveSecurity();
      unlockAppUI();

      // Pull latest cloud chats automatically when backend sync is configured (and push local chats if cloud is empty or older)
      if (security.syncBackendUrl && security.sessionToken && activeVaultKey) {
        await pullVaultFromCloud(false).catch(() => {});
      } else {
        showToast('Đã mở khóa ứng dụng');
      }
    } catch (err) {
      showLockError(`Lỗi xác minh: ${err.message || err}`);
    } finally {
      if (security.lockUntil <= Date.now()) {
        el.lockSubmitBtn.disabled = false;
        el.lockSubmitBtn.textContent = 'Mở khóa';
      }
    }
  }

  function startAutoLockWatcher() {
    if (autoLockIntervalId) clearInterval(autoLockIntervalId);
    const bump = () => { lastActivityAt = Date.now(); };
    ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach((ev) => {
      document.addEventListener(ev, bump, { passive: true });
    });
    autoLockIntervalId = setInterval(() => {
      if (isAppLocked || !hasLockProtection()) return;
      const mins = Number(security.autoLockMinutes) || 0;
      if (mins <= 0) return;
      if (Date.now() - lastActivityAt > mins * 60 * 1000) {
        lockApp();
      }
    }, 15000);
  }

  function switchSecurityTab(tab) {
    document.querySelectorAll('[data-sec-tab]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.secTab === tab);
    });
    $('secTabLock').hidden = tab !== 'lock';
    $('secTabSync').hidden = tab !== 'sync';
  }

  function openSecurityModal(tab = 'lock') {
    const enabled = Boolean(security.enabled && security.salt && security.verifier);
    el.lockStatusCard.classList.toggle('enabled', enabled);
    el.lockStateTitle.textContent = enabled
      ? 'Đã bật khóa mật khẩu & chống BOT'
      : 'Chưa bật khóa mật khẩu';
    el.lockStateDesc.textContent = enabled
      ? 'Mỗi lần mở link, tải lại trang hoặc để máy rảnh sẽ yêu cầu mật khẩu.'
      : 'Bật mật khẩu để chặn người lạ mở app khi có link. Xác minh dùng PBKDF2-SHA256 (210.000 vòng), constant-time, khóa lũy tiến, honeypot & kéo thanh chống bot.';
    el.lockNowBtn.hidden = !hasLockProtection();
    el.currentPwField.hidden = !enabled;
    el.newPwLabel.textContent = enabled ? 'Mật khẩu mới (tối thiểu 6 ký tự)' : 'Tạo mật khẩu khóa app (tối thiểu 6 ký tự)';
    el.disableMasterPwBtn.hidden = !enabled;
    el.currentMasterPwInput.value = '';
    el.newMasterPwInput.value = '';
    el.confirmMasterPwInput.value = '';
    el.pwStrengthFill.style.width = '0';
    el.pwStrengthLabel.textContent = 'Chưa nhập';
    el.autoLockSelect.value = String(security.autoLockMinutes ?? 0);
    el.secLockResult.textContent = '';
    el.secLockResult.className = 'conn-result';

    el.syncBackendUrlInput.value = security.syncBackendUrl || '';
    el.autoSyncToggle.checked = Boolean(security.autoSync);
    el.syncIncludeKeyToggle.checked = Boolean(security.syncIncludeKey);
    el.syncStatusResult.textContent = security.lastSyncAt
      ? `Lần đồng bộ gần nhất: ${formatRelativeTime(security.lastSyncAt)}`
      : '';
    el.syncStatusResult.className = 'conn-result';

    switchSecurityTab(tab);
    openModal('securityModal');
  }

  async function saveMasterPassword() {
    el.secLockResult.className = 'conn-result';
    const enabled = Boolean(security.enabled && security.salt && security.verifier);
    const nextPw = el.newMasterPwInput.value;
    const confirmPw = el.confirmMasterPwInput.value;

    if (enabled) {
      const curPw = el.currentMasterPwInput.value;
      if (!curPw) {
        el.secLockResult.textContent = 'Nhập mật khẩu hiện tại để đổi.';
        el.secLockResult.className = 'conn-result err';
        return;
      }
      const curMat = await window.VaultCrypto.deriveVaultMaterial(curPw, security.salt, security.iterations || 210000);
      const ok = window.VaultCrypto.constantTimeEqual(
        curMat.verifierBytes,
        window.VaultCrypto.fromBase64(security.verifier)
      );
      if (!ok) {
        el.secLockResult.textContent = 'Mật khẩu hiện tại không đúng.';
        el.secLockResult.className = 'conn-result err';
        return;
      }
    }

    if (!nextPw || nextPw.length < 6) {
      el.secLockResult.textContent = 'Mật khẩu mới phải từ 6 ký tự trở lên.';
      el.secLockResult.className = 'conn-result err';
      return;
    }
    if (nextPw !== confirmPw) {
      el.secLockResult.textContent = 'Mật khẩu nhập lại chưa khớp.';
      el.secLockResult.className = 'conn-result err';
      return;
    }

    el.saveMasterPwBtn.disabled = true;
    el.secLockResult.textContent = 'Đang tạo khóa mã hóa...';
    try {
      const salt = window.VaultCrypto.randomSaltBase64();
      const mat = await window.VaultCrypto.deriveVaultMaterial(nextPw, salt, window.VaultCrypto.PBKDF2_ITERATIONS);
      security.enabled = true;
      security.salt = salt;
      security.verifier = mat.verifierBase64;
      security.iterations = window.VaultCrypto.PBKDF2_ITERATIONS;
      security.autoLockMinutes = Number(el.autoLockSelect.value) || 0;
      security.failCount = 0;
      security.lockUntil = 0;
      activeVaultKey = mat.cryptoKey;
      saveSecurity();
      updateSecurityIndicators();
      el.secLockResult.textContent = 'Đã bật khóa mật khẩu & chống BOT!';
      el.secLockResult.className = 'conn-result ok';
      showToast('Đã lưu mật khẩu khóa ứng dụng');
      openSecurityModal('lock');
      el.secLockResult.textContent = 'Đã lưu mật khẩu & cập nhật tự động khóa.';
      el.secLockResult.className = 'conn-result ok';
    } finally {
      el.saveMasterPwBtn.disabled = false;
    }
  }

  async function disableMasterPassword() {
    const curPw = el.currentMasterPwInput.value;
    if (!curPw) {
      el.secLockResult.textContent = 'Nhập mật khẩu hiện tại để tắt khóa.';
      el.secLockResult.className = 'conn-result err';
      return;
    }
    const curMat = await window.VaultCrypto.deriveVaultMaterial(curPw, security.salt, security.iterations || 210000);
    const ok = window.VaultCrypto.constantTimeEqual(
      curMat.verifierBytes,
      window.VaultCrypto.fromBase64(security.verifier)
    );
    if (!ok) {
      el.secLockResult.textContent = 'Mật khẩu hiện tại không đúng.';
      el.secLockResult.className = 'conn-result err';
      return;
    }
    security.enabled = false;
    security.salt = '';
    security.verifier = '';
    security.failCount = 0;
    security.lockUntil = 0;
    activeVaultKey = null;
    saveSecurity();
    updateSecurityIndicators();
    openSecurityModal('lock');
    showToast('Đã tắt khóa mật khẩu');
  }

  function scheduleAutoSyncPush(delayMs = 900) {
    if (!security.syncBackendUrl || !security.autoSync || !security.sessionToken || !activeVaultKey) return;
    clearTimeout(syncPushTimerId);
    syncPushTimerId = setTimeout(() => {
      syncPushTimerId = null;
      pushVaultToCloud(true).catch(() => {});
    }, delayMs);
  }

  // E2E Encrypted Sync Helpers
  function buildSyncPayload() {
    const settingsCopy = { ...settings };
    if (!security.syncIncludeKey) delete settingsCopy.apiKey;
    const walletCopy = { ...wallet };
    if (!security.syncIncludeKey) delete walletCopy.profileApiKey;

    // Slim chat copy for Cloud sync: strip heavy base64 images & huge hidden thinking blocks
    // so stories, pins, tags, highlights & wallet always fit easily under 2MB and sync fast on mobile!
    const slimChats = chats.map((c) => ({
      id: c.id,
      title: c.title,
      model: c.model,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      _ctxStartIdx: c._ctxStartIdx,
      messages: (c.messages || [])
        .filter((m) => !m.pending)
        .map((m) => ({
          id: m.id,
          role: m.role,
          model: m.model,
          content: m.content || '',
          reasoning: m.reasoning ? String(m.reasoning).slice(0, 1500) : '',
          error: m.error || '',
          stats: m.stats || '',
          finishReason: m.finishReason || '',
          cutoffNote: m.cutoffNote || '',
          isPlotConfirm: Boolean(m.isPlotConfirm),
          pinned: Boolean(m.pinned),
          pinnedAt: m.pinnedAt || 0,
          pinnedTitle: m.pinnedTitle || '',
          pinnedTags: Array.isArray(m.pinnedTags) ? m.pinnedTags : [],
          createdAt: m.createdAt,
        })),
    }));

    return {
      app: 'ckey-web-chat',
      version: 2,
      updatedAt: Date.now(),
      settings: settingsCopy,
      wallet: walletCopy,
      chats: slimChats,
      deletedChatIds: Array.isArray(security.deletedChatIds) ? security.deletedChatIds.slice(-150) : [],
      activeChatId,
    };
  }

  function applyMergedSyncPayload(data) {
    if (!data || !Array.isArray(data.chats)) throw new Error('Dữ liệu giải mã không đúng định dạng.');

    const deletedSet = new Set([
      ...(Array.isArray(security.deletedChatIds) ? security.deletedChatIds : []),
      ...(Array.isArray(data.deletedChatIds) ? data.deletedChatIds : []),
    ]);
    security.deletedChatIds = Array.from(deletedSet).slice(-150);

    // Track whether local has any chat/updates that Cloud doesn't have yet
    const remoteMap = new Map();
    for (const c of data.chats) if (c?.id && !deletedSet.has(c.id)) remoteMap.set(c.id, c);

    let localHasNewer = false;
    const map = new Map();
    for (const c of chats) {
      if (!c?.id || deletedSet.has(c.id)) continue;
      map.set(c.id, c);
      const rc = remoteMap.get(c.id);
      if (!rc || (Number(c.updatedAt) || 0) > (Number(rc.updatedAt) || 0)) {
        localHasNewer = true;
      }
    }
    for (const c of data.chats) {
      if (!c?.id || deletedSet.has(c.id)) continue;
      const existing = map.get(c.id);
      if (!existing || (Number(c.updatedAt) || 0) >= (Number(existing.updatedAt) || 0)) {
        map.set(c.id, c);
      }
    }

    chats = Array.from(map.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    if (activeChatId && deletedSet.has(activeChatId)) activeChatId = '';
    if (!activeChatId && chats[0]) activeChatId = chats[0].id;

    const localSettingsTs = Number(settings.updatedAt) || 0;
    const remoteSettingsTs = Number(data.settings?.updatedAt) || Number(data.updatedAt) || 0;

    if (data.settings && typeof data.settings === 'object') {
      const keepKey = settings.apiKey;
      const removedSet = new Set([
        ...(Array.isArray(settings.removedHighlights) ? settings.removedHighlights : []),
        ...(Array.isArray(data.settings.removedHighlights) ? data.settings.removedHighlights : []),
      ]);

      // Union-merge characterHighlights so highlights on PC & Phone NEVER wipe each other
      const hlMap = new Map();
      const firstHl = remoteSettingsTs >= localSettingsTs
        ? [settings.characterHighlights, data.settings.characterHighlights]
        : [data.settings.characterHighlights, settings.characterHighlights];
      for (const arr of firstHl) {
        if (!Array.isArray(arr)) continue;
        for (const item of arr) {
          if (!item?.name) continue;
          const k = item.name.trim().toLowerCase();
          if (k && !removedSet.has(k)) {
            hlMap.set(k, { name: item.name.trim(), color: item.color || '#38bdf8' });
          }
        }
      }
      const mergedHighlights = Array.from(hlMap.values());

      // Union-merge customPinTags
      const tagMap = new Map();
      for (const arr of [data.settings.customPinTags, settings.customPinTags]) {
        if (!Array.isArray(arr)) continue;
        for (const t of arr) {
          if (t?.name && t.name.trim()) tagMap.set(t.name.trim().toLowerCase(), { name: t.name.trim(), color: t.color || '#38bdf8' });
        }
      }
      const mergedPinTags = Array.from(tagMap.values());

      if (remoteSettingsTs > localSettingsTs) {
        settings = { ...settings, ...data.settings };
      } else if (localSettingsTs > remoteSettingsTs) {
        localHasNewer = true;
      }
      if (!settings.apiKey && keepKey) settings.apiKey = keepKey;
      if (mergedHighlights.length !== (Array.isArray(data.settings.characterHighlights) ? data.settings.characterHighlights.length : 0)) {
        localHasNewer = true;
      }
      settings.characterHighlights = mergedHighlights;
      settings.removedHighlights = Array.from(removedSet).slice(-100);
      settings.customPinTags = mergedPinTags;
      saveJSON(STORAGE_KEYS.settings, settings);
      applyTheme(settings.theme);
    }

    if (data.wallet && typeof data.wallet === 'object') {
      const localWalletTs = Number(wallet.updatedAt) || Number(wallet.lastSyncedAt) || 0;
      const remoteWalletTs = Number(data.wallet.updatedAt) || Number(data.wallet.lastSyncedAt) || 0;
      if (remoteWalletTs > localWalletTs) {
        const keepProfileKey = wallet.profileApiKey;
        wallet = { ...wallet, ...data.wallet };
        if (!data.wallet.profileApiKey && keepProfileKey) wallet.profileApiKey = keepProfileKey;
        saveJSON(STORAGE_KEYS.wallet, wallet);
      } else if (localWalletTs > remoteWalletTs) {
        localHasNewer = true;
      }
    }

    saveSecurity();
    saveJSON(STORAGE_KEYS.chats, chats);
    if (activeChatId) localStorage.setItem(STORAGE_KEYS.activeId, activeChatId);
    updateStatusUI();
    renderChatList();
    renderMessages(false);
    return { localHasNewer };
  }

  async function requireVaultKeyForSync() {
    if (activeVaultKey) return activeVaultKey;
    const pw = window.prompt('Nhập mật khẩu khóa app để mã hóa / giải mã đồng bộ:');
    if (!pw) return null;
    if (security.salt) {
      const mat = await window.VaultCrypto.deriveVaultMaterial(pw, security.salt, security.iterations || 210000);
      return mat.cryptoKey;
    }
    showToast('Hãy bật mật khẩu khóa app trước khi mã hóa đồng bộ.');
    return null;
  }

  async function pushVaultToCloud(silent = false) {
    const base = (security.syncBackendUrl || el.syncBackendUrlInput.value || '').trim().replace(/\/+$/, '');
    if (!base) {
      if (!silent) {
        el.syncStatusResult.textContent = 'Chưa nhập Cloud Sync Backend URL.';
        el.syncStatusResult.className = 'conn-result err';
      }
      return;
    }
    if (!security.sessionToken) {
      if (!silent) {
        el.syncStatusResult.textContent = 'Chưa đăng nhập phiên Server. Hãy bấm Khóa ngay rồi mở khóa bằng Server.';
        el.syncStatusResult.className = 'conn-result err';
      }
      return;
    }
    const key = await requireVaultKeyForSync();
    if (!key) return;
    if (!silent) {
      el.syncStatusResult.textContent = 'Đang mã hóa & đẩy lên Cloud...';
      el.syncStatusResult.className = 'conn-result';
    }
    try {
      const envelope = await window.VaultCrypto.encryptJSON(buildSyncPayload(), key);
      const res = await fetch(`${base}/api/sync/push`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${security.sessionToken}`,
        },
        body: JSON.stringify({
          updatedAt: Date.now(),
          version: 1,
          device: navigator.userAgent.includes('Mobile') ? 'Mobile' : 'PC',
          envelope,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        showToast('Phiên đồng bộ đã hết hạn — hãy bấm 🔒 để đăng nhập lại', 4000);
        throw new Error(json.message || 'HTTP 401');
      }
      if (!res.ok || !json.ok) throw new Error(json.message || `HTTP ${res.status}`);
      security.lastSyncAt = json.updatedAt || Date.now();
      saveSecurity();
      if (!silent) {
        el.syncStatusResult.textContent = `Đã đẩy lên Cloud (${formatRelativeTime(security.lastSyncAt)})`;
        el.syncStatusResult.className = 'conn-result ok';
        showToast('Đã đồng bộ chat lên Cloud');
      }
    } catch (err) {
      if (!silent) {
        el.syncStatusResult.textContent = `Lỗi đồng bộ: ${err.message}`;
        el.syncStatusResult.className = 'conn-result err';
      } else {
        showToast(`Lỗi tự đồng bộ Cloud: ${err.message}`, 4000);
      }
    }
  }

  async function pullVaultFromCloud(silent = false) {
    if (isSyncPulling || syncPushTimerId) return;
    const base = (security.syncBackendUrl || el.syncBackendUrlInput.value || '').trim().replace(/\/+$/, '');
    if (!base || !security.sessionToken) {
      if (!silent) {
        el.syncStatusResult.textContent = 'Chưa cấu hình URL hoặc chưa đăng nhập Server.';
        el.syncStatusResult.className = 'conn-result err';
      }
      return;
    }
    const key = await requireVaultKeyForSync();
    if (!key) return;
    isSyncPulling = true;
    if (!silent) {
      el.syncStatusResult.textContent = 'Đang kéo & giải mã từ Cloud...';
      el.syncStatusResult.className = 'conn-result';
    }
    try {
      const res = await fetch(`${base}/api/sync/pull`, {
        headers: { Authorization: `Bearer ${security.sessionToken}` },
      });
      const json = await res.json().catch(() => ({}));
      if (res.status === 401) {
        showToast('Phiên đồng bộ hết hạn — bấm 🔒 để đăng nhập lại', 4000);
        throw new Error(json.message || 'HTTP 401');
      }
      if (!res.ok || !json.ok) throw new Error(json.message || `HTTP ${res.status}`);
      if (!json.exists || !json.envelope) {
        // First time cloud vault is empty: push existing local chats automatically
        if (chats.length > 0 && security.autoSync) {
          await pushVaultToCloud(true);
          if (!silent) {
            el.syncStatusResult.textContent = `Đã đồng bộ ${chats.length} đoạn chat lên Cloud.`;
            el.syncStatusResult.className = 'conn-result ok';
            showToast(`Đã đẩy ${chats.length} đoạn chat lên Cloud`);
          }
        } else if (!silent) {
          el.syncStatusResult.textContent = 'Cloud sẵn sàng (chưa có đoạn chat nào).';
          el.syncStatusResult.className = 'conn-result';
        }
        return;
      }
      const decrypted = await window.VaultCrypto.decryptJSON(json.envelope, key);
      const { localHasNewer } = applyMergedSyncPayload(decrypted);
      security.lastSyncAt = json.updatedAt || Date.now();
      saveSecurity();
      // If this device had newer local chats not on Cloud yet, push merged result back up
      if (localHasNewer && security.autoSync) {
        await pushVaultToCloud(true);
      }
      if (!silent) {
        el.syncStatusResult.textContent = `Đã đồng bộ (${chats.length} đoạn chat)`;
        el.syncStatusResult.className = 'conn-result ok';
        showToast(`Đã đồng bộ ${chats.length} đoạn chat`);
      }
    } catch (err) {
      if (!silent) {
        el.syncStatusResult.textContent = `Lỗi kéo dữ liệu: ${err.message}`;
        el.syncStatusResult.className = 'conn-result err';
      }
    } finally {
      isSyncPulling = false;
    }
  }

  async function exportEncryptedVaultFile() {
    let salt = security.salt;
    let key = activeVaultKey;
    if (!key) {
      const pw = window.prompt('Đặt mật khẩu mã hóa file đồng bộ (.ckeyvault):');
      if (!pw || pw.length < 4) {
        showToast('Mật khẩu cần tối thiểu 4 ký tự.');
        return;
      }
      salt = window.VaultCrypto.randomSaltBase64();
      const mat = await window.VaultCrypto.deriveVaultMaterial(pw, salt, window.VaultCrypto.PBKDF2_ITERATIONS);
      key = mat.cryptoKey;
    }
    const envelope = await window.VaultCrypto.encryptJSON(buildSyncPayload(), key);
    const fileObj = {
      format: 'ckey-vault-e2e',
      version: 1,
      salt,
      iterations: security.iterations || window.VaultCrypto.PBKDF2_ITERATIONS,
      exportedAt: new Date().toISOString(),
      envelope,
    };
    const blob = new Blob([JSON.stringify(fileObj)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ckey-sync-${new Date().toISOString().slice(0, 10)}.ckeyvault`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file đồng bộ mã hóa AES-256');
  }

  async function importEncryptedVaultFile(file) {
    try {
      const data = JSON.parse(await file.text());
      if (data?.format !== 'ckey-vault-e2e' || !data?.salt || !data?.envelope) {
        throw new Error('File không đúng định dạng .ckeyvault');
      }
      const pw = window.prompt('Nhập mật khẩu để giải mã file .ckeyvault:');
      if (!pw) return;
      const mat = await window.VaultCrypto.deriveVaultMaterial(
        pw,
        data.salt,
        Number(data.iterations) || window.VaultCrypto.PBKDF2_ITERATIONS
      );
      const decrypted = await window.VaultCrypto.decryptJSON(data.envelope, mat.cryptoKey);
      applyMergedSyncPayload(decrypted);
      showToast(`Đã đồng bộ ${decrypted.chats.length} đoạn chat từ file mã hóa`);
    } catch {
      showToast('Giải mã thất bại: Sai mật khẩu hoặc file bị lỗi.');
    }
  }

  function updateStatusUI() {
    const hasKey = Boolean(settings.apiKey && settings.apiKey.trim());
    el.apiStatusDot.classList.toggle('ready', hasKey);
    let host = 'API';
    try {
      host = new URL(normalizeBaseUrl(settings.baseUrl)).host;
    } catch {}
    el.apiStatusText.textContent = hasKey ? `Sẵn sàng · ${host}` : 'Chưa nhập API Key';
    el.setupBanner.hidden = hasKey;

    const modelName = settings.model || DEFAULT_SETTINGS.model;
    el.activeModelLabel.textContent = modelName;
    el.modelBadge.textContent = /uncensored|abliterated/i.test(modelName)
      ? 'UNC'
      : /deepseek/i.test(modelName)
      ? 'DS'
      : /claude/i.test(modelName)
      ? 'CL'
      : /gpt/i.test(modelName)
      ? 'GPT'
      : /gemini/i.test(modelName)
      ? 'GM'
      : 'AI';

    updateBalanceUI();
    updatePromptFirstUI();
  }

  function updatePromptFirstUI() {
    if (!el.promptFirstToggleBtn) return;
    const on = Boolean(settings.promptFirstMode);
    el.promptFirstToggleBtn.classList.toggle('active', on);
    el.promptFirstToggleBtn.textContent = on ? 'Chốt cốt truyện: BẬT' : 'Chốt cốt truyện: Tắt';
  }

  // Wallet & CKEY VND Cost Tracking
  function getTodayKey() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function ensureWalletDay() {
    const today = getTodayKey();
    if (wallet.todayKey !== today) {
      wallet.todayKey = today;
      wallet.todaySpent = 0;
    }
  }

  function getRemainingBalance() {
    if (typeof wallet.baseBalance !== 'number' || Number.isNaN(wallet.baseBalance)) {
      return null;
    }
    return wallet.baseBalance - (Number(wallet.spentSinceBase) || 0);
  }

  function formatVnd(amount, { showDecimals = false, compact = false } = {}) {
    const num = Number(amount) || 0;
    if (compact) {
      const abs = Math.abs(num);
      if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}tr₫`;
      if (abs >= 100_000) return `${Math.round(num / 1000)}k₫`;
    }
    const maxDec = showDecimals && Math.abs(num) > 0 && Math.abs(num) < 10 ? 2 : 0;
    return `${num.toLocaleString('vi-VN', { minimumFractionDigits: 0, maximumFractionDigits: maxDec })} ₫`;
  }

  function findModelPricing(modelId) {
    const match = modelsList.find((m) => m.id === modelId) || FALLBACK_MODELS.find((m) => m.id === modelId);
    return match?.pricing || null;
  }

  function estimateTokensFromText(text) {
    if (!text) return 0;
    return Math.max(1, Math.ceil(String(text).length / 3.2));
  }

  function computeRequestCostVnd(modelId, usage, promptMessages, outputText, reasoningText) {
    const pricing = findModelPricing(modelId);
    if (!pricing) return null;

    let promptTokens = 0;
    let cachedTokens = 0;
    let completionTokens = 0;
    let estimated = false;

    if (usage && (usage.prompt_tokens != null || usage.completion_tokens != null)) {
      promptTokens = Number(usage.prompt_tokens) || 0;
      cachedTokens =
        Number(usage.prompt_tokens_details?.cached_tokens) ||
        Number(usage.prompt_cache_hit_tokens) ||
        0;
      completionTokens = Number(usage.completion_tokens) || 0;
    } else {
      estimated = true;
      const promptChars = (promptMessages || []).reduce((sum, m) => {
        if (typeof m.content === 'string') return sum + m.content.length;
        if (Array.isArray(m.content)) {
          return sum + m.content.reduce((s, p) => s + (typeof p?.text === 'string' ? p.text.length : 0), 0);
        }
        return sum;
      }, 0);
      promptTokens = Math.max(1, Math.ceil(promptChars / 3.2));
      completionTokens = estimateTokensFromText((outputText || '') + (reasoningText || ''));
    }

    const uncachedPrompt = Math.max(0, promptTokens - cachedTokens);
    const hasTokenPricing = pricing.input != null || pricing.output != null;
    let cost = 0;

    if (hasTokenPricing) {
      const inpPrice = Number(pricing.input || 0);
      const cachePrice = Number(pricing.cache_read ?? inpPrice);
      const outPrice = Number(pricing.output || 0);
      cost =
        (uncachedPrompt / 1_000_000) * inpPrice +
        (cachedTokens / 1_000_000) * cachePrice +
        (completionTokens / 1_000_000) * outPrice;
      const minCharge = Number(pricing.min_charge_per_request || 0);
      if (minCharge > 0) cost = Math.max(cost, minCharge);
      else if (cost === 0 && pricing.per_request) cost = Number(pricing.per_request);
    } else if (pricing.per_request) {
      cost = Number(pricing.per_request);
    } else {
      return null;
    }

    return {
      cost,
      estimated,
      totalTokens: promptTokens + completionTokens,
      promptTokens,
      completionTokens,
      cachedTokens,
      pricing,
    };
  }

  function recordRequestSpend(costVnd) {
    ensureWalletDay();
    wallet.requestCount = (Number(wallet.requestCount) || 0) + 1;
    if (costVnd != null && costVnd > 0) {
      wallet.spentSinceBase = (Number(wallet.spentSinceBase) || 0) + costVnd;
      wallet.totalSpent = (Number(wallet.totalSpent) || 0) + costVnd;
      wallet.todaySpent = (Number(wallet.todaySpent) || 0) + costVnd;
    }
    wallet.updatedAt = Date.now();
    saveJSON(STORAGE_KEYS.wallet, wallet);
    updateBalanceUI();
    updatePromptFirstUI();
  }

  function updatePromptFirstUI() {
    if (!el.promptFirstToggleBtn) return;
    const on = Boolean(settings.promptFirstMode);
    el.promptFirstToggleBtn.classList.toggle('active', on);
    el.promptFirstToggleBtn.textContent = on ? 'Chốt cốt truyện: BẬT' : 'Chốt cốt truyện: Tắt';
  }

  function renderModelPricingCard() {
    const modelId = settings.model || DEFAULT_SETTINGS.model;
    el.balModelName.textContent = modelId;
    const pricing = findModelPricing(modelId);
    el.balPricingGrid.innerHTML = '';

    if (!pricing) {
      el.balPricingGrid.innerHTML = '<div class="field-hint">Chưa có bảng giá cho model này. Hãy mở danh sách model và bấm "Tải lại".</div>';
      return;
    }

    const rows = [];
    if (pricing.input != null) rows.push(['Input / 1M', formatVnd(pricing.input)]);
    if (pricing.output != null) rows.push(['Output / 1M', formatVnd(pricing.output)]);
    if (pricing.cache_read != null) rows.push(['Cache đọc / 1M', formatVnd(pricing.cache_read)]);
    if (pricing.per_request != null) rows.push(['Phí / request', formatVnd(pricing.per_request, { showDecimals: true })]);
    if (pricing.min_charge_per_request != null && pricing.min_charge_per_request !== pricing.per_request) {
      rows.push(['Tối thiểu / req', formatVnd(pricing.min_charge_per_request, { showDecimals: true })]);
    }
    if (rows.length === 0) rows.push(['Đơn giá', 'Chưa rõ']);

    for (const [label, val] of rows) {
      const box = document.createElement('div');
      box.className = 'pricing-item';
      box.innerHTML = `<span>${escapeHtml(label)}</span><strong>${escapeHtml(val)}</strong>`;
      el.balPricingGrid.appendChild(box);
    }
  }

  function updateBalanceUI() {
    ensureWalletDay();
    const rem = getRemainingBalance();

    // Remove state classes first
    el.topBalanceBtn.classList.remove('unset', 'low', 'empty');
    el.sidebarBalanceValue.classList.remove('unset', 'low', 'empty');
    el.balHeroAmount.classList.remove('unset', 'low', 'empty');

    if (rem === null) {
      el.topBalanceText.textContent = 'Ví';
      el.topBalanceBtn.classList.add('unset');
      el.sidebarBalanceValue.textContent = 'Chưa đặt';
      el.sidebarBalanceValue.classList.add('unset');
      el.balHeroAmount.textContent = 'Chưa đặt số dư';
      el.balHeroAmount.classList.add('unset');
    } else {
      const shortTxt = formatVnd(rem, { compact: true }).replace(/\s/g, '');
      const fullTxt = formatVnd(rem);
      el.topBalanceText.textContent = shortTxt;
      el.sidebarBalanceValue.textContent = fullTxt;
      el.balHeroAmount.textContent = fullTxt;

      if (rem <= 0) {
        el.topBalanceBtn.classList.add('empty');
        el.sidebarBalanceValue.classList.add('empty');
        el.balHeroAmount.classList.add('empty');
      } else if (rem < 5000) {
        el.topBalanceBtn.classList.add('low');
        el.sidebarBalanceValue.classList.add('low');
        el.balHeroAmount.classList.add('low');
      }
    }

    const todayTxt = formatVnd(wallet.todaySpent, { showDecimals: true });
    el.sidebarTodaySpent.textContent = `Hôm nay: ${todayTxt}`;
    el.balTodaySpent.textContent = todayTxt;
    el.balTotalSpent.textContent = formatVnd(wallet.totalSpent, { showDecimals: true });
    el.balRequestCount.textContent = String(Number(wallet.requestCount) || 0);

    if (wallet.mode === 'synced' && wallet.lastSyncedAt) {
      el.balModeLabel.textContent = wallet.username
        ? `Số dư CKEY · @${wallet.username}`
        : 'Số dư CKEY (đã đồng bộ)';
      el.balSyncMeta.textContent = `Đồng bộ ${formatRelativeTime(wallet.lastSyncedAt)}`;
    } else if (rem !== null) {
      el.balModeLabel.textContent = 'Số dư còn lại (ước tính theo giá CKEY)';
      el.balSyncMeta.textContent = wallet.lastSyncedAt
        ? `Cập nhật ${formatRelativeTime(wallet.lastSyncedAt)}`
        : 'Nhập tay';
    } else {
      el.balModeLabel.textContent = 'Số dư còn lại (ước tính theo giá CKEY)';
      el.balSyncMeta.textContent = 'Chưa đặt số dư';
    }

    renderModelPricingCard();
  }

  function openBalanceModal() {
    el.manualBalanceInput.value =
      typeof wallet.baseBalance === 'number' && !Number.isNaN(wallet.baseBalance)
        ? String(Math.max(0, Math.round(getRemainingBalance() ?? wallet.baseBalance)))
        : '';
    el.balanceProxyUrlInput.value = wallet.proxyUrl || '';
    el.profileApiKeyInput.value = wallet.profileApiKey || '';
    el.syncBalanceResult.textContent = '';
    el.syncBalanceResult.className = 'conn-result';
    updateBalanceUI();
    openModal('balanceModal');
  }

  async function syncBalanceFromProxy() {
    const proxyUrl = (el.balanceProxyUrlInput.value || wallet.proxyUrl || '').trim().replace(/\/+$/, '');
    const key = (el.profileApiKeyInput.value || wallet.profileApiKey || settings.apiKey || '').trim();

    if (!proxyUrl) {
      el.syncBalanceResult.textContent = 'Chưa nhập Proxy URL';
      el.syncBalanceResult.className = 'conn-result err';
      return;
    }
    if (!key) {
      el.syncBalanceResult.textContent = 'Chưa có API Key';
      el.syncBalanceResult.className = 'conn-result err';
      return;
    }

    el.syncBalanceNowBtn.disabled = true;
    el.syncBalanceResult.textContent = 'Đang đồng bộ...';
    el.syncBalanceResult.className = 'conn-result';

    try {
      const headers = { 'X-CKEY-Key': key, Accept: 'application/json' };
      if (security.sessionToken) {
        headers.Authorization = `Bearer ${security.sessionToken}`;
      }
      const res = await fetch(proxyUrl, {
        method: 'GET',
        headers,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json.success === false) {
        throw new Error(json.message || `HTTP ${res.status}`);
      }
      const profile = json?.data?.profile;
      const rawBal = Number(profile?.balance_raw);
      if (Number.isNaN(rawBal)) {
        throw new Error('Phản hồi không có balance_raw');
      }

      wallet.proxyUrl = proxyUrl;
      wallet.profileApiKey = el.profileApiKeyInput.value.trim();
      wallet.baseBalance = rawBal;
      wallet.spentSinceBase = 0;
      wallet.mode = 'synced';
      wallet.lastSyncedAt = Date.now();
      wallet.updatedAt = Date.now();
      wallet.username = profile?.username || '';
      saveJSON(STORAGE_KEYS.wallet, wallet);
      scheduleAutoSyncPush(400);
      updateBalanceUI();
      el.manualBalanceInput.value = String(Math.round(rawBal));
      el.syncBalanceResult.textContent = `Đã đồng bộ: ${formatVnd(rawBal)}`;
      el.syncBalanceResult.className = 'conn-result ok';
      showToast(`Số dư CKEY: ${formatVnd(rawBal)}`);
    } catch (err) {
      el.syncBalanceResult.textContent = `Lỗi: ${err.message}`;
      el.syncBalanceResult.className = 'conn-result err';
    } finally {
      el.syncBalanceNowBtn.disabled = false;
    }
  }

  // Chat helpers
  function getActiveChat() {
    return chats.find((c) => c.id === activeChatId) || null;
  }

  function ensureActiveChat() {
    let chat = getActiveChat();
    if (!chat) {
      chat = createChat(false);
    }
    return chat;
  }

  function createChat(render = true) {
    if (isStreaming) stopStreaming();
    const chat = {
      id: uid(),
      title: 'Đoạn chat mới',
      model: settings.model,
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    chats.unshift(chat);
    activeChatId = chat.id;
    saveJSON(STORAGE_KEYS.chats, chats);
    localStorage.setItem(STORAGE_KEYS.activeId, activeChatId);
    if (render) {
      renderChatList();
      renderMessages(true);
      closeSidebarMobile();
      el.messageInput.focus();
    }
    return chat;
  }

  function selectChat(id) {
    if (isStreaming) stopStreaming();
    activeChatId = id;
    localStorage.setItem(STORAGE_KEYS.activeId, activeChatId);
    renderChatList();
    renderMessages(true);
    closeSidebarMobile();
  }

  function renameChat(id) {
    const chat = chats.find((c) => c.id === id);
    if (!chat) return;
    const next = window.prompt('Đổi tên đoạn chat:', chat.title);
    if (next && next.trim()) {
      chat.title = next.trim().slice(0, 80);
      chat.updatedAt = Date.now();
      saveJSON(STORAGE_KEYS.chats, chats);
      renderChatList();
      scheduleAutoSyncPush();
    }
  }

  function deleteChat(id) {
    const chat = chats.find((c) => c.id === id);
    if (!chat) return;
    if (!window.confirm(`Xóa đoạn chat "${chat.title}"?`)) return;
    chats = chats.filter((c) => c.id !== id);
    if (!Array.isArray(security.deletedChatIds)) security.deletedChatIds = [];
    if (!security.deletedChatIds.includes(id)) {
      security.deletedChatIds.push(id);
      security.deletedChatIds = security.deletedChatIds.slice(-150);
      saveSecurity();
    }
    if (activeChatId === id) {
      activeChatId = chats[0]?.id || '';
      localStorage.setItem(STORAGE_KEYS.activeId, activeChatId);
    }
    saveJSON(STORAGE_KEYS.chats, chats);
    renderChatList();
    renderMessages(true);
    scheduleAutoSyncPush(400);
  }

  function formatRelativeTime(ts) {
    if (!ts) return '';
    const diff = Date.now() - ts;
    const min = Math.floor(diff / 60000);
    if (min < 1) return 'Vừa xong';
    if (min < 60) return `${min} phút trước`;
    const hr = Math.floor(min / 60);
    if (hr < 24) return `${hr} giờ trước`;
    const d = new Date(ts);
    return `${d.getDate()}/${d.getMonth() + 1}`;
  }

  function renderChatList() {
    const q = (el.chatSearchInput.value || '').trim().toLowerCase();
    const filtered = chats.filter((c) => {
      if (!q) return true;
      if ((c.title || '').toLowerCase().includes(q)) return true;
      return c.messages.some((m) =>
        typeof m.content === 'string' && m.content.toLowerCase().includes(q)
      );
    });

    el.chatList.innerHTML = '';
    if (filtered.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chat-list-empty';
      empty.textContent = q ? 'Không tìm thấy đoạn chat phù hợp.' : 'Chưa có lịch sử chat nào.';
      el.chatList.appendChild(empty);
      return;
    }

    for (const chat of filtered) {
      const item = document.createElement('div');
      item.className = `chat-item${chat.id === activeChatId ? ' active' : ''}`;
      item.setAttribute('role', 'listitem');

      const main = document.createElement('div');
      main.className = 'chat-item-main';
      const title = document.createElement('div');
      title.className = 'chat-item-title';
      title.textContent = chat.title || 'Đoạn chat mới';
      const meta = document.createElement('div');
      meta.className = 'chat-item-meta';
      meta.textContent = `${chat.messages.length} tin · ${formatRelativeTime(chat.updatedAt)}`;
      main.append(title, meta);

      const actions = document.createElement('div');
      actions.className = 'chat-item-actions';

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'chat-item-btn';
      renameBtn.title = 'Đổi tên';
      renameBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z"/></svg>';
      renameBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        renameChat(chat.id);
      });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'chat-item-btn danger';
      delBtn.title = 'Xóa';
      delBtn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>';
      delBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        deleteChat(chat.id);
      });

      actions.append(renameBtn, delBtn);
      item.append(main, actions);
      item.addEventListener('click', () => selectChat(chat.id));
      el.chatList.appendChild(item);
    }
  }

  // Safe HTML escaping & Markdown rendering
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(url) {
    const trimmed = String(url || '').trim();
    if (/^(https?:\/\/|mailto:)/i.test(trimmed)) return trimmed;
    return '#';
  }

  function formatInline(rawEscaped) {
    const codeTokens = [];
    let s = rawEscaped.replace(/`([^`\n]+)`/g, (_, code) => {
      const idx = codeTokens.push(`<code>${code}</code>`) - 1;
      return `\u0000CODE${idx}\u0000`;
    });

    // Links [text](url)
    s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (_, label, url) => {
      const href = escapeHtml(safeUrl(url.replace(/&amp;/g, '&')));
      return `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });

    // Bold & Italic
    s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
    s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');

    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_, idx) => codeTokens[Number(idx)] || '');
    return s;
  }

  function renderMarkdown(rawText) {
    if (!rawText) return '';
    const blocks = [];
    // Extract fenced code blocks first
    let text = String(rawText).replace(/\r\n/g, '\n');
    text = text.replace(/```([a-zA-Z0-9_+#.-]*)\n?([\s\S]*?)```/g, (_, lang, code) => {
      const rawLang = (lang || 'text').trim().toLowerCase();
      const cleanLang = escapeHtml(rawLang);
      const rawCode = code.replace(/\n$/, '');
      const cleanCode = escapeHtml(rawCode);
      const html =
        `<div class="code-block">` +
        `<div class="code-block-header"><span>${cleanLang}</span>` +
        `<div class="code-block-actions"><button type="button" class="copy-code-btn">Copy</button></div></div>` +
        `<pre><code class="code-block-code">${cleanCode}</code></pre>` +
        `</div>`;
      return `\n\u0000BLOCK${blocks.push(html) - 1}\u0000\n`;
    });

    // Handle unclosed fenced code block while streaming
    text = text.replace(/```([a-zA-Z0-9_+#.-]*)\n?([\s\S]*)$/, (_, lang, code) => {
      const cleanLang = escapeHtml((lang || 'text').trim());
      const cleanCode = escapeHtml(code);
      const html =
        `<div class="code-block">` +
        `<div class="code-block-header"><span>${cleanLang}</span>` +
        `<button type="button" class="copy-code-btn">Copy</button></div>` +
        `<pre><code class="code-block-code">${cleanCode}</code></pre>` +
        `</div>`;
      return `\n\u0000BLOCK${blocks.push(html) - 1}\u0000\n`;
    });

    const lines = text.split('\n');
    const out = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const trimmed = line.trim();

      if (!trimmed) {
        i++;
        continue;
      }

      // Placeholder code block
      const blockMatch = trimmed.match(/^\u0000BLOCK(\d+)\u0000$/);
      if (blockMatch) {
        out.push(blocks[Number(blockMatch[1])]);
        i++;
        continue;
      }

      // Heading
      const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        const lvl = hMatch[1].length;
        out.push(`<h${lvl}>${formatInline(escapeHtml(hMatch[2]))}</h${lvl}>`);
        i++;
        continue;
      }

      // Horizontal rule
      if (/^(---|\*\*\*|___)$/.test(trimmed)) {
        out.push('<hr>');
        i++;
        continue;
      }

      // Table
      if (
        trimmed.includes('|') &&
        i + 1 < lines.length &&
        /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/.test(lines[i + 1])
      ) {
        const parseRow = (r) =>
          r
            .trim()
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => formatInline(escapeHtml(cell.trim())));
        const headers = parseRow(line);
        i += 2;
        const rows = [];
        while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim() !== '') {
          rows.push(parseRow(lines[i]));
          i++;
        }
        out.push(
          `<div class="md-table-wrap"><table><thead><tr>${headers
            .map((h) => `<th>${h}</th>`)
            .join('')}</tr></thead><tbody>${rows
            .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`)
            .join('')}</tbody></table></div>`
        );
        continue;
      }

      // Blockquote
      if (trimmed.startsWith('>')) {
        const qLines = [];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          qLines.push(lines[i].trim().replace(/^>\s?/, ''));
          i++;
        }
        out.push(`<blockquote>${qLines.map((q) => formatInline(escapeHtml(q))).join('<br>')}</blockquote>`);
        continue;
      }

      // Unordered list
      if (/^[-*+]\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
          items.push(`<li>${formatInline(escapeHtml(lines[i].trim().replace(/^[-*+]\s+/, '')))}</li>`);
          i++;
        }
        out.push(`<ul>${items.join('')}</ul>`);
        continue;
      }

      // Ordered list
      if (/^\d+\.\s+/.test(trimmed)) {
        const items = [];
        while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
          items.push(`<li>${formatInline(escapeHtml(lines[i].trim().replace(/^\d+\.\s+/, '')))}</li>`);
          i++;
        }
        out.push(`<ol>${items.join('')}</ol>`);
        continue;
      }

      // Paragraph
      const pLines = [];
      while (
        i < lines.length &&
        lines[i].trim() !== '' &&
        !/^\u0000BLOCK\d+\u0000$/.test(lines[i].trim()) &&
        !/^(#{1,4}\s+|[-*+]\s+|\d+\.\s+|>\s?|---$|\*\*\*$)/.test(lines[i].trim())
      ) {
        pLines.push(formatInline(escapeHtml(lines[i])));
        i++;
      }
      out.push(`<p>${pLines.join('<br>')}</p>`);
    }

    return out.join('');
  }

  function extractThinkTags(text, existingReasoning) {
    let content = text || '';
    let reasoning = existingReasoning || '';
    const thinkMatches = [];

    content = content.replace(/<think>([\s\S]*?)<\/think>/gi, (_, inner) => {
      thinkMatches.push(inner.trim());
      return '';
    });

    // Unclosed <think> while streaming
    const openIdx = content.search(/<think>/i);
    if (openIdx !== -1) {
      thinkMatches.push(content.slice(openIdx + 7).trim());
      content = content.slice(0, openIdx);
    }

    if (thinkMatches.length > 0) {
      reasoning = [reasoning, ...thinkMatches].filter(Boolean).join('\n\n');
    }
    return { content: content.trimStart(), reasoning };
  }

  let pinsScope = 'current'; // 'current' | 'all'
  let pinsTagFilter = 'all';
  let openTagPickerMsgId = '';
  let ctxSelectedText = '';

  const DEFAULT_PIN_TAGS = [
    { name: 'Chính truyện', color: '#38bdf8' },
    { name: 'Ngoại truyện', color: '#c084fc' },
    { name: 'Hậu truyện', color: '#34d399' },
    { name: 'Quan trọng', color: '#fbbf24' },
    { name: 'Hài hước', color: '#f472b6' },
    { name: 'Cảnh hay', color: '#fb923c' },
  ];

  function getAvailablePinTags() {
    const map = new Map();
    for (const t of DEFAULT_PIN_TAGS) map.set(t.name.toLowerCase(), t);
    const custom = Array.isArray(settings.customPinTags) ? settings.customPinTags : [];
    for (const t of custom) {
      if (t && t.name && t.name.trim()) {
        map.set(t.name.trim().toLowerCase(), {
          name: t.name.trim(),
          color: t.color || CHAR_PALETTE[map.size % CHAR_PALETTE.length],
        });
      }
    }
    // Also include any tags already used on pinned messages so none go missing
    for (const c of chats) {
      for (const m of c.messages || []) {
        if (!Array.isArray(m.pinnedTags)) continue;
        for (const tagName of m.pinnedTags) {
          const clean = String(tagName || '').trim();
          if (clean && !map.has(clean.toLowerCase())) {
            map.set(clean.toLowerCase(), { name: clean, color: CHAR_PALETTE[map.size % CHAR_PALETTE.length] });
          }
        }
      }
    }
    return Array.from(map.values());
  }

  function getPinTagColor(tagName) {
    const lower = String(tagName || '').trim().toLowerCase();
    const found = getAvailablePinTags().find((t) => t.name.toLowerCase() === lower);
    return found ? found.color : '#38bdf8';
  }

  function togglePinTagOnMessage(chat, msg, tagName) {
    const clean = String(tagName || '').trim();
    if (!clean) return;
    if (!Array.isArray(msg.pinnedTags)) msg.pinnedTags = [];
    const idx = msg.pinnedTags.findIndex((t) => String(t).toLowerCase() === clean.toLowerCase());
    if (idx !== -1) {
      msg.pinnedTags.splice(idx, 1);
    } else {
      msg.pinnedTags.push(clean);
    }
    chat.updatedAt = Date.now();
    saveJSON(STORAGE_KEYS.chats, chats);
    if (chat.id === activeChatId) updateAssistantNode(msg);
    renderPinsTagFilters();
    renderPinsList();
    scheduleAutoSyncPush(400);
  }

  function addCustomPinTag(rawName) {
    const clean = String(rawName || '').trim().slice(0, 28);
    if (!clean) return null;
    if (!Array.isArray(settings.customPinTags)) settings.customPinTags = [];
    const all = getAvailablePinTags();
    const existing = all.find((t) => t.name.toLowerCase() === clean.toLowerCase());
    if (existing) return existing.name;
    const color = CHAR_PALETTE[all.length % CHAR_PALETTE.length];
    settings.customPinTags.push({ name: clean, color });
    saveJSON(STORAGE_KEYS.settings, settings);
    scheduleAutoSyncPush(500);
    return clean;
  }

  function renderPinsTagFilters() {
    if (!el.pinsTagFilterChips) return;
    const tags = getAvailablePinTags();
    el.pinsTagFilterChips.innerHTML = '';

    const allChip = document.createElement('button');
    allChip.type = 'button';
    allChip.className = `pin-tag-filter-chip${pinsTagFilter === 'all' ? ' active' : ''}`;
    allChip.textContent = 'Tất cả tag';
    allChip.addEventListener('click', () => {
      pinsTagFilter = 'all';
      renderPinsTagFilters();
      renderPinsList();
    });
    el.pinsTagFilterChips.appendChild(allChip);

    for (const tag of tags) {
      const chip = document.createElement('button');
      chip.type = 'button';
      const isActive = pinsTagFilter.toLowerCase() === tag.name.toLowerCase();
      chip.className = `pin-tag-filter-chip${isActive ? ' active' : ''}`;
      chip.style.setProperty('--pt-c', tag.color);
      chip.textContent = tag.name;
      chip.addEventListener('click', () => {
        pinsTagFilter = isActive ? 'all' : tag.name;
        renderPinsTagFilters();
        renderPinsList();
      });
      el.pinsTagFilterChips.appendChild(chip);
    }
  }

  function getEffectiveCharacterList() {
    return Array.isArray(settings.characterHighlights)
      ? settings.characterHighlights.filter((c) => c && c.name && c.name.trim())
      : [];
  }

  function applyHighlightColorForName(name, color) {
    const clean = String(name || '').trim();
    if (!clean) return;
    if (!Array.isArray(settings.characterHighlights)) settings.characterHighlights = [];
    const idx = settings.characterHighlights.findIndex((c) => c.name.toLowerCase() === clean.toLowerCase());
    if (idx !== -1) {
      settings.characterHighlights[idx].color = color;
    } else {
      settings.characterHighlights.push({ name: clean, color });
    }
    if (Array.isArray(settings.removedHighlights)) {
      settings.removedHighlights = settings.removedHighlights.filter((k) => k !== clean.toLowerCase());
    }
    settings.updatedAt = Date.now();
    saveJSON(STORAGE_KEYS.settings, settings);
    renderMessages(false);
    if (!el.pinReaderBox.hidden && el.pinReaderContent.innerHTML) {
      const plain = el.pinReaderContent.dataset.rawContent || '';
      if (plain) {
        el.pinReaderContent.innerHTML = renderMarkdown(plain);
        applyCharacterHighlights(el.pinReaderContent);
      }
    }
    if (!el.novelOverlay.hidden && el.novelPage.dataset.rawContent) {
      el.novelPage.innerHTML = renderMarkdown(el.novelPage.dataset.rawContent);
      applyCharacterHighlights(el.novelPage);
    }
    scheduleAutoSyncPush(400);
    showToast(`Đã tô màu "${clean}"`);
  }

  function removeHighlightForName(name) {
    const clean = String(name || '').trim().toLowerCase();
    if (!clean) return;
    settings.characterHighlights = (settings.characterHighlights || []).filter(
      (c) => c.name.toLowerCase() !== clean
    );
    if (!Array.isArray(settings.removedHighlights)) settings.removedHighlights = [];
    if (!settings.removedHighlights.includes(clean)) {
      settings.removedHighlights.push(clean);
      settings.removedHighlights = settings.removedHighlights.slice(-100);
    }
    settings.updatedAt = Date.now();
    saveJSON(STORAGE_KEYS.settings, settings);
    renderMessages(false);
    if (!el.pinReaderBox.hidden && el.pinReaderContent.dataset.rawContent) {
      el.pinReaderContent.innerHTML = renderMarkdown(el.pinReaderContent.dataset.rawContent);
      applyCharacterHighlights(el.pinReaderContent);
    }
    if (!el.novelOverlay.hidden && el.novelPage.dataset.rawContent) {
      el.novelPage.innerHTML = renderMarkdown(el.novelPage.dataset.rawContent);
      applyCharacterHighlights(el.novelPage);
    }
    scheduleAutoSyncPush(400);
    showToast(`Đã bỏ màu "${name.trim()}"`);
  }

  function hideHlContextMenu() {
    if (el.hlContextMenu) el.hlContextMenu.hidden = true;
    ctxSelectedText = '';
  }

  let ctxQuickColor = '#38bdf8';

  function hslToHex(h, s, l) {
    const sNorm = s / 100;
    const lNorm = l / 100;
    const k = (n) => (n + h / 30) % 12;
    const a = sNorm * Math.min(lNorm, 1 - lNorm);
    const f = (n) => lNorm - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    const toHex = (x) => Math.round(255 * x).toString(16).padStart(2, '0');
    return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
  }

  function pickRandomUnusedColor() {
    const used = new Set(
      (settings.characterHighlights || [])
        .map((c) => String(c?.color || '').toLowerCase())
        .filter(Boolean)
    );
    const unused = CHAR_PALETTE.filter((c) => !used.has(c.toLowerCase()));
    if (unused.length > 0) {
      return unused[Math.floor(Math.random() * unused.length)];
    }
    // All 16 palette colors are taken: generate a vibrant unused random hex color
    for (let i = 0; i < 40; i++) {
      const h = Math.floor(Math.random() * 360);
      const s = 72 + Math.floor(Math.random() * 18);
      const l = 60 + Math.floor(Math.random() * 14);
      const candidate = hslToHex(h, s, l);
      if (!used.has(candidate.toLowerCase())) return candidate;
    }
    return CHAR_PALETTE[Math.floor(Math.random() * CHAR_PALETTE.length)];
  }

  function getWordAtPoint(clientX, clientY, allowedContainer) {
    let node = null;
    let offset = 0;
    if (document.caretRangeFromPoint) {
      const range = document.caretRangeFromPoint(clientX, clientY);
      if (!range) return '';
      node = range.startContainer;
      offset = range.startOffset;
    } else if (document.caretPositionFromPoint) {
      const pos = document.caretPositionFromPoint(clientX, clientY);
      if (!pos) return '';
      node = pos.offsetNode;
      offset = pos.offset;
    } else {
      return '';
    }
    if (!node || node.nodeType !== 3) return '';
    if (!allowedContainer.contains(node)) return '';
    if (node.parentElement?.closest('pre, code, a, button')) return '';

    const text = node.nodeValue || '';
    if (!text.trim()) return '';

    const wordCharRe = /[\p{L}\p{N}_’'-]/u;
    let start = Math.min(offset, Math.max(0, text.length - 1));
    if (!wordCharRe.test(text[start]) && start > 0 && wordCharRe.test(text[start - 1])) {
      start -= 1;
    }
    if (!wordCharRe.test(text[start])) return '';

    let left = start;
    let right = start;
    while (left > 0 && wordCharRe.test(text[left - 1])) left--;
    while (right < text.length && wordCharRe.test(text[right])) right++;

    const word = text.slice(left, right).replace(/^['’-]+|['’-]+$/g, '').trim();
    if (!word || word.length > 60) return '';
    // Highlight selection visually for instant feedback of which word was picked
    try {
      const sel = window.getSelection();
      const range = document.createRange();
      range.setStart(node, left);
      range.setEnd(node, right);
      sel?.removeAllRanges();
      sel?.addRange(range);
    } catch {}
    return word;
  }

  function showHlContextMenu(selectedText, clientX, clientY) {
    const clean = String(selectedText || '').replace(/[\r\n]+/g, ' ').trim();
    if (!clean || clean.length > 60) return;
    ctxSelectedText = clean;

    const existing = (settings.characterHighlights || []).find(
      (c) => c.name.toLowerCase() === clean.toLowerCase()
    );
    ctxQuickColor = existing ? existing.color : pickRandomUnusedColor();

    el.hlCtxLabel.textContent = clean.length > 22 ? `"${clean.slice(0, 22)}…"` : `"${clean}"`;
    el.hlCtxCustomColor.value = ctxQuickColor;
    el.hlCtxQuickApplyBtn.style.setProperty('--qa-c', ctxQuickColor);
    el.hlCtxQuickText.textContent = existing
      ? 'Đổi sang màu ngẫu nhiên mới'
      : 'Tô màu ngẫu nhiên chưa trùng';
    el.hlCtxRemoveBtn.hidden = !existing;

    el.hlCtxSwatches.innerHTML = '';
    for (const color of CHAR_PALETTE) {
      const sw = document.createElement('button');
      sw.type = 'button';
      const isActive = existing
        ? existing.color.toLowerCase() === color.toLowerCase()
        : ctxQuickColor.toLowerCase() === color.toLowerCase();
      sw.className = `hl-swatch${isActive ? ' active' : ''}`;
      sw.style.setProperty('--sw-c', color);
      sw.title = `Tô màu ${color}`;
      sw.addEventListener('click', () => {
        const nameToApply = ctxSelectedText;
        hideHlContextMenu();
        window.getSelection()?.removeAllRanges();
        applyHighlightColorForName(nameToApply, color);
      });
      el.hlCtxSwatches.appendChild(sw);
    }

    el.hlContextMenu.hidden = false;
    const menuW = 248;
    const menuH = el.hlContextMenu.offsetHeight || 168;
    const left = Math.max(8, Math.min(window.innerWidth - menuW - 8, clientX));
    const top = Math.max(8, Math.min(window.innerHeight - menuH - 8, clientY));
    el.hlContextMenu.style.left = `${left}px`;
    el.hlContextMenu.style.top = `${top}px`;
  }

  // Safe DOM text-node highlighter for Character Names & Dialogue
  function escapeRegExp(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function applyCharacterHighlights(container) {
    if (!container) return;
    const list = getEffectiveCharacterList();
    const hlDialogue = Boolean(settings.highlightDialogue);
    if (list.length === 0 && !hlDialogue) return;

    // Map lowercase name -> color, match longest names first
    const colorMap = new Map();
    const sortedNames = list
      .map((c) => {
        const clean = c.name.trim();
        colorMap.set(clean.toLowerCase(), c.color || '#38bdf8');
        return clean;
      })
      .sort((a, b) => b.length - a.length);

    let charRegex = null;
    if (sortedNames.length > 0) {
      const pattern = sortedNames.map(escapeRegExp).join('|');
      try {
        charRegex = new RegExp(`(?<![\\p{L}\\p{N}_])(${pattern})(?![\\p{L}\\p{N}_])`, 'giu');
      } catch {
        charRegex = new RegExp(`(${pattern})`, 'gi');
      }
    }

    const dialogueRegex = hlDialogue ? /("[^"\n]+"|“[^”\n]+”)/g : null;

    function highlightCharsInto(frag, text) {
      if (!charRegex) {
        frag.appendChild(document.createTextNode(text));
        return;
      }
      charRegex.lastIndex = 0;
      let last = 0;
      let m;
      while ((m = charRegex.exec(text)) !== null) {
        if (m.index > last) frag.appendChild(document.createTextNode(text.slice(last, m.index)));
        const span = document.createElement('span');
        span.className = 'char-hl';
        const clr = colorMap.get(m[0].toLowerCase()) || '#38bdf8';
        span.style.setProperty('--char-color', clr);
        span.textContent = m[0];
        frag.appendChild(span);
        last = charRegex.lastIndex;
        if (m[0].length === 0) break;
      }
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    }

    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        if (p.closest('pre, code, a, button, .char-hl, .dialogue-hl')) {
          return NodeFilter.FILTER_REJECT;
        }
        return node.nodeValue && node.nodeValue.trim()
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });

    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);

    for (const node of nodes) {
      const text = node.nodeValue;
      const hasChar = charRegex ? ((charRegex.lastIndex = 0), charRegex.test(text)) : false;
      const hasDlg = dialogueRegex ? ((dialogueRegex.lastIndex = 0), dialogueRegex.test(text)) : false;
      if (!hasChar && !hasDlg) continue;

      const frag = document.createDocumentFragment();
      if (dialogueRegex && hasDlg) {
        dialogueRegex.lastIndex = 0;
        let last = 0;
        let m;
        while ((m = dialogueRegex.exec(text)) !== null) {
          if (m.index > last) highlightCharsInto(frag, text.slice(last, m.index));
          const dSpan = document.createElement('span');
          dSpan.className = 'dialogue-hl';
          highlightCharsInto(dSpan, m[0]);
          frag.appendChild(dSpan);
          last = dialogueRegex.lastIndex;
        }
        if (last < text.length) highlightCharsInto(frag, text.slice(last));
      } else {
        highlightCharsInto(frag, text);
      }
      node.parentNode.replaceChild(frag, node);
    }
  }

  let draftCharacterHighlights = [];

  function renderCharTagsEditor() {
    if (!el.charTagsList) return;
    el.charTagsList.innerHTML = '';
    if (draftCharacterHighlights.length === 0) {
      const hint = document.createElement('small');
      hint.className = 'field-hint';
      hint.textContent = 'Chưa thêm nhân vật nào.';
      el.charTagsList.appendChild(hint);
      return;
    }
    draftCharacterHighlights.forEach((item, idx) => {
      const tag = document.createElement('span');
      tag.className = 'char-tag';
      tag.style.setProperty('--tag-c', item.color || '#38bdf8');
      tag.innerHTML = `<span class="char-tag-color"></span><span>${escapeHtml(item.name)}</span>`;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'char-tag-remove';
      rm.textContent = '×';
      rm.title = 'Xóa';
      rm.addEventListener('click', () => {
        draftCharacterHighlights.splice(idx, 1);
        renderCharTagsEditor();
      });
      tag.appendChild(rm);
      el.charTagsList.appendChild(tag);
    });
  }

  // Pinned Stories Helpers
  function getAllPinnedItems(scope = 'current') {
    const active = getActiveChat();
    const targetChats = scope === 'all' ? chats : active ? [active] : [];
    const items = [];
    for (const c of targetChats) {
      if (!Array.isArray(c.messages)) continue;
      for (const m of c.messages) {
        if (m.role === 'assistant' && m.pinned) {
          items.push({ chat: c, msg: m });
        }
      }
    }
    items.sort((a, b) => (Number(b.msg.pinnedAt) || 0) - (Number(a.msg.pinnedAt) || 0));
    return items;
  }

  function updatePinsBadge() {
    if (!el.topPinsBtn || !el.topPinsCount) return;
    const count = getAllPinnedItems('current').length;
    el.topPinsCount.textContent = String(count);
    el.topPinsBtn.classList.toggle('has-pins', count > 0);
    el.topPinsBtn.title = count > 0
      ? `${count} mẩu truyện đã ghim (nhấn để đọc & xem nhân vật)`
      : 'Ghim mẩu truyện & nhân vật tự nhận diện';
  }

  function makePinTitleFromContent(content) {
    const clean = String(content || '').trim();
    const heading = clean.match(/^#{1,3}\s+(.+)$/m);
    if (heading) return heading[1].replace(/[*_`]/g, '').trim().slice(0, 64);
    const firstLine = clean.split('\n').find((l) => l.trim().length > 0) || 'Mẩu truyện đã ghim';
    return firstLine.replace(/[*_`>#]/g, '').trim().slice(0, 60);
  }

  function togglePinMessage(msgId) {
    const chat = getActiveChat();
    if (!chat) return;
    const msg = chat.messages.find((m) => m.id === msgId);
    if (!msg || msg.role !== 'assistant') return;
    if (msg.pinned) {
      msg.pinned = false;
      msg.pinnedAt = 0;
      showToast('Đã bỏ ghim mẩu truyện');
    } else {
      const { content } = extractThinkTags(msg.content, msg.reasoning);
      msg.pinned = true;
      msg.pinnedAt = Date.now();
      if (!msg.pinnedTitle) msg.pinnedTitle = makePinTitleFromContent(content);
      showToast('Đã ghim mẩu truyện (xem ở nút 📌 trên đầu)');
    }
    chat.updatedAt = Date.now();
    saveJSON(STORAGE_KEYS.chats, chats);
    updatePinsBadge();
    updateAssistantNode(msg);
    scheduleAutoSyncPush(400);
  }

  function jumpToMessage(chatId, msgId) {
    closeModal('pinsModal');
    if (activeChatId !== chatId) {
      activeChatId = chatId;
      localStorage.setItem(STORAGE_KEYS.activeId, activeChatId);
      renderChatList();
      renderMessages(false);
    }
    requestAnimationFrame(() => {
      const target = el.messagesInner.querySelector(`[data-msg-id="${msgId}"]`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        target.classList.remove('pin-flash');
        void target.offsetWidth;
        target.classList.add('pin-flash');
      }
    });
  }

  function switchPinsTab(tab) {
    document.querySelectorAll('[data-pins-tab]').forEach((b) => {
      b.classList.toggle('active', b.dataset.pinsTab === tab);
    });
    $('pinsTabPins').hidden = tab !== 'pins';
    $('pinsTabToc').hidden = tab !== 'toc';
    $('pinsTabChars').hidden = tab !== 'chars';
    if (tab === 'pins') {
      el.pinReaderBox.hidden = true;
      el.pinsList.hidden = false;
      el.pinsScopeChips.hidden = false;
      if (el.pinsTagFilterChips) el.pinsTagFilterChips.hidden = false;
      renderPinsTagFilters();
      renderPinsList();
    } else if (tab === 'toc') {
      renderStoryTocList();
    } else {
      renderQuickCharsTab();
    }
  }

  function extractHeadingsFromMarkdown(content) {
    const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
    const found = [];
    let inFence = false;
    const chapterRe = /^(?:\*\*)?((?:chương|phần|hồi|cảnh|ngoại truyện|mở đầu|kết thúc|epilogue|prologue|chapter|part)\b[^\n*]{0,70})(?:\*\*)?$/i;

    for (const raw of lines) {
      const t = raw.trim();
      if (t.startsWith('```')) { inFence = !inFence; continue; }
      if (inFence || !t) continue;
      const h = t.match(/^(#{1,4})\s+(.+)$/);
      if (h) {
        const title = h[2].replace(/[*_`]/g, '').trim();
        if (title) found.push({ level: Math.min(3, h[1].length), title, isMdHeading: true });
        continue;
      }
      const ch = t.match(chapterRe);
      if (ch) {
        const title = ch[1].replace(/[*_`]/g, '').trim();
        if (title) found.push({ level: 1, title, isMdHeading: false });
      }
    }
    return found;
  }

  function renderStoryTocList() {
    if (!el.tocList) return;
    const chat = getActiveChat();
    el.tocList.innerHTML = '';
    const aiMsgs = (chat?.messages || []).filter(
      (m) => m.role === 'assistant' && !m.pending && !m.error && !m.isPlotConfirm && m.content
    );
    if (aiMsgs.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chat-list-empty';
      empty.textContent = 'Chưa có mẩu truyện nào trong hội thoại này để tạo mục lục.';
      el.tocList.appendChild(empty);
      return;
    }

    aiMsgs.forEach((msg, idx) => {
      const { content } = extractThinkTags(msg.content, msg.reasoning);
      const headings = extractHeadingsFromMarkdown(content);
      const items = headings.length > 0
        ? headings
        : [{ level: 1, title: msg.pinnedTitle || makePinTitleFromContent(content), isMdHeading: false }];

      items.forEach((h, hIdx) => {
        const row = document.createElement('div');
        row.className = `toc-item lvl-${h.level}`;

        const main = document.createElement('div');
        main.className = 'toc-item-main';
        const title = document.createElement('div');
        title.className = 'toc-item-title';
        title.textContent = h.title;
        const meta = document.createElement('div');
        meta.className = 'toc-item-meta';
        meta.textContent = `Đoạn #${idx + 1}${msg.pinned ? ' · 📌 Đã ghim' : ''}`;
        main.append(title, meta);

        const readBtn = makeActionBtn('📖', (e) => {
          e.stopPropagation();
          closeModal('pinsModal');
          window.openNovelReaderForMessage?.(msg);
        });
        readBtn.title = 'Đọc tập trung đoạn này';

        row.append(main, readBtn);
        row.addEventListener('click', () => {
          closeModal('pinsModal');
          const msgNode = el.messagesInner.querySelector(`[data-msg-id="${msg.id}"]`);
          if (!msgNode) return;
          let scrollTarget = msgNode;
          if (h.isMdHeading) {
            const hs = msgNode.querySelectorAll('.md h1, .md h2, .md h3, .md h4');
            const matched = Array.from(hs).find((n) => n.textContent.trim() === h.title) || hs[hIdx];
            if (matched) scrollTarget = matched;
          }
          scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
          msgNode.classList.remove('pin-flash');
          void msgNode.offsetWidth;
          msgNode.classList.add('pin-flash');
        });
        el.tocList.appendChild(row);
      });
    });
  }

  function renderPinsList() {
    const rawItems = getAllPinnedItems(pinsScope);
    const items = pinsTagFilter === 'all'
      ? rawItems
      : rawItems.filter(({ msg }) =>
          Array.isArray(msg.pinnedTags) &&
          msg.pinnedTags.some((t) => String(t).toLowerCase() === pinsTagFilter.toLowerCase())
        );

    el.pinsList.innerHTML = '';
    if (items.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chat-list-empty';
      empty.textContent = pinsTagFilter !== 'all'
        ? `Chưa có mẩu truyện nào gắn tag "${pinsTagFilter}".`
        : pinsScope === 'current'
        ? 'Chưa có mẩu truyện nào được ghim trong hội thoại này. Nhấn nút "📌 Ghim" dưới tin nhắn của AI để lưu lại!'
        : 'Bạn chưa ghim mẩu truyện nào.';
      el.pinsList.appendChild(empty);
      return;
    }

    const availableTags = getAvailablePinTags();

    for (const { chat, msg } of items) {
      const { content } = extractThinkTags(msg.content, msg.reasoning);
      const card = document.createElement('div');
      card.className = 'pin-card';

      const head = document.createElement('div');
      head.className = 'pin-card-head';
      const titleWrap = document.createElement('div');
      const title = document.createElement('div');
      title.className = 'pin-card-title';
      title.textContent = msg.pinnedTitle || makePinTitleFromContent(content);
      const meta = document.createElement('div');
      meta.className = 'pin-card-meta';
      meta.textContent = `${chat.title || 'Hội thoại'} · ${formatRelativeTime(msg.pinnedAt)}`;
      titleWrap.append(title, meta);
      head.appendChild(titleWrap);

      // Attached tag badges
      const msgTags = Array.isArray(msg.pinnedTags) ? msg.pinnedTags : [];
      const tagsRow = document.createElement('div');
      tagsRow.className = 'pin-tags-row';
      for (const tName of msgTags) {
        const badge = document.createElement('span');
        badge.className = 'pin-tag-badge';
        badge.style.setProperty('--pt-c', getPinTagColor(tName));
        badge.textContent = tName;
        tagsRow.appendChild(badge);
      }

      const preview = document.createElement('div');
      preview.className = 'pin-card-preview';
      preview.textContent = content.replace(/[#*`>]/g, '').slice(0, 260);
      applyCharacterHighlights(preview);

      const actions = document.createElement('div');
      actions.className = 'pin-card-actions';

      const readBtn = makeActionBtn('Đọc đầy đủ', () => {
        el.pinsList.hidden = true;
        el.pinsScopeChips.hidden = true;
        if (el.pinsTagFilterChips) el.pinsTagFilterChips.hidden = true;
        el.pinReaderBox.hidden = false;
        el.pinReaderTitle.textContent = msg.pinnedTitle || makePinTitleFromContent(content);
        el.pinReaderContent.dataset.rawContent = content;
        el.pinReaderContent.innerHTML = renderMarkdown(content);
        applyCharacterHighlights(el.pinReaderContent);
      });
      readBtn.classList.add('continue-btn');

      const tagBtn = makeActionBtn(openTagPickerMsgId === msg.id ? 'Đóng tag' : '+ Tag', () => {
        openTagPickerMsgId = openTagPickerMsgId === msg.id ? '' : msg.id;
        renderPinsList();
      });

      const goBtn = makeActionBtn('Đi tới', () => jumpToMessage(chat.id, msg.id));
      const renameBtn = makeActionBtn('Đổi tên', () => {
        const next = window.prompt('Đặt tên cho mẩu truyện đã ghim:', msg.pinnedTitle || '');
        if (next && next.trim()) {
          msg.pinnedTitle = next.trim().slice(0, 80);
          chat.updatedAt = Date.now();
          saveJSON(STORAGE_KEYS.chats, chats);
          renderPinsList();
          scheduleAutoSyncPush(400);
        }
      });
      const copyBtn = makeActionBtn('Copy', () => copyText(content));
      const unpinBtn = makeActionBtn('Bỏ ghim', () => {
        msg.pinned = false;
        msg.pinnedAt = 0;
        chat.updatedAt = Date.now();
        saveJSON(STORAGE_KEYS.chats, chats);
        updatePinsBadge();
        renderPinsList();
        if (chat.id === activeChatId) updateAssistantNode(msg);
        scheduleAutoSyncPush(400);
      });

      actions.append(readBtn, tagBtn, goBtn, renameBtn, copyBtn, unpinBtn);
      card.append(head);
      if (msgTags.length > 0) card.appendChild(tagsRow);
      card.append(preview, actions);

      // Inline Tag Picker when toggled
      if (openTagPickerMsgId === msg.id) {
        const picker = document.createElement('div');
        picker.className = 'pin-tag-picker';

        const chips = document.createElement('div');
        chips.className = 'pin-tag-picker-chips';
        for (const tag of availableTags) {
          const opt = document.createElement('button');
          opt.type = 'button';
          const selected = msgTags.some((t) => String(t).toLowerCase() === tag.name.toLowerCase());
          opt.className = `pin-tag-opt${selected ? ' selected' : ''}`;
          opt.style.setProperty('--pt-c', tag.color);
          opt.textContent = selected ? `✓ ${tag.name}` : tag.name;
          opt.addEventListener('click', () => togglePinTagOnMessage(chat, msg, tag.name));
          chips.appendChild(opt);
        }

        const newRow = document.createElement('div');
        newRow.className = 'pin-tag-new-row';
        const newInput = document.createElement('input');
        newInput.type = 'text';
        newInput.placeholder = 'Tạo tag mới (vd: Flashback, Hồi ức)...';
        const addBtn = document.createElement('button');
        addBtn.type = 'button';
        addBtn.className = 'btn btn-secondary btn-sm';
        addBtn.textContent = 'Thêm';
        const createAndAttach = () => {
          const addedName = addCustomPinTag(newInput.value);
          if (!addedName) return;
          newInput.value = '';
          togglePinTagOnMessage(chat, msg, addedName);
        };
        addBtn.addEventListener('click', createAndAttach);
        newInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            createAndAttach();
          }
        });
        newRow.append(newInput, addBtn);
        picker.append(chips, newRow);
        card.appendChild(picker);
      }

      el.pinsList.appendChild(card);
    }
  }

  function renderQuickCharsTab() {
    el.quickDialogueToggle.checked = Boolean(settings.highlightDialogue);

    const list = getEffectiveCharacterList();
    el.quickCharsList.innerHTML = '';
    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chat-list-empty';
      empty.textContent = 'Chưa có tên nào. Bôi đen tên nhân vật trong truyện → nhấn chuột phải → chọn màu!';
      el.quickCharsList.appendChild(empty);
      return;
    }

    for (const item of list) {
      const row = document.createElement('div');
      row.className = 'char-quick-row';

      const left = document.createElement('div');
      left.className = 'char-quick-left';

      const picker = document.createElement('input');
      picker.type = 'color';
      picker.className = 'char-quick-color';
      picker.value = item.color || '#38bdf8';
      picker.title = 'Đổi màu nhân vật';
      picker.addEventListener('change', () => {
        applyHighlightColorForName(item.name, picker.value);
        nameEl.style.color = picker.value;
      });

      const info = document.createElement('div');
      info.style.minWidth = '0';
      const nameEl = document.createElement('div');
      nameEl.className = 'char-quick-name';
      nameEl.style.color = item.color || '#38bdf8';
      nameEl.textContent = item.name;
      info.append(nameEl);
      left.append(picker, info);

      const rmBtn = document.createElement('button');
      rmBtn.type = 'button';
      rmBtn.className = 'chat-item-btn danger';
      rmBtn.title = 'Bỏ highlight';
      rmBtn.textContent = '×';
      rmBtn.style.fontSize = '18px';
      rmBtn.addEventListener('click', () => {
        removeHighlightForName(item.name);
        renderQuickCharsTab();
      });

      row.append(left, rmBtn);
      el.quickCharsList.appendChild(row);
    }
  }

  function openPinsModal(tab = 'pins') {
    switchPinsTab(tab);
    openModal('pinsModal');
  }

  function addCharactersFromInput() {
    const raw = (el.charNameInput.value || '').trim();
    if (!raw) return;
    const names = raw.split(',').map((s) => s.trim()).filter(Boolean);
    const pickedColor = el.charColorInput.value || CHAR_PALETTE[0];
    names.forEach((name, i) => {
      const existsIdx = draftCharacterHighlights.findIndex((c) => c.name.toLowerCase() === name.toLowerCase());
      const clr = names.length === 1
        ? pickedColor
        : CHAR_PALETTE[(draftCharacterHighlights.length + i) % CHAR_PALETTE.length];
      if (existsIdx !== -1) {
        draftCharacterHighlights[existsIdx].color = clr;
      } else {
        draftCharacterHighlights.push({ name, color: clr });
      }
    });
    el.charNameInput.value = '';
    el.charColorInput.value = CHAR_PALETTE[draftCharacterHighlights.length % CHAR_PALETTE.length];
    renderCharTagsEditor();
  }

  // Rendering Messages
  function renderMessages(scrollToBottom = false) {
    const chat = getActiveChat();
    el.messagesInner.innerHTML = '';
    updatePinsBadge();

    if (!chat || chat.messages.length === 0) {
      const wrap = document.createElement('div');
      wrap.className = 'empty-state';
      wrap.innerHTML = `
        <img src="./icon.svg" alt="" class="empty-logo" />
        <h1>CKEY Chat UI</h1>
        <p>Giao diện web tối ưu cho điện thoại & máy tính, kết nối trực tiếp tới <strong>${escapeHtml(settings.model)}</strong> qua API CKEY.VN.</p>
        <div class="quick-grid" id="quickGrid"></div>
      `;
      const grid = wrap.querySelector('#quickGrid');
      for (const item of QUICK_STARTERS) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'quick-card';
        card.innerHTML = `<strong>${escapeHtml(item.title)}</strong><span>${escapeHtml(item.prompt)}</span>`;
        card.addEventListener('click', () => {
          el.messageInput.value = item.prompt;
          autoResizeTextarea();
          el.messageInput.focus();
        });
        grid.appendChild(card);
      }
      el.messagesInner.appendChild(wrap);
      return;
    }

    chat.messages.forEach((msg, index) => {
      el.messagesInner.appendChild(buildMessageElement(msg, index));
    });

    if (scrollToBottom) {
      requestAnimationFrame(() => scrollMessagesToBottom(false));
    } else {
      requestAnimationFrame(() => updateScrollButtons());
    }
  }

  function buildMessageElement(msg, index) {
    const row = document.createElement('div');
    row.className = `msg ${msg.role}${msg.pinned ? ' pinned' : ''}`;
    row.dataset.msgId = msg.id;

    if (msg.role === 'user') {
      const bubble = document.createElement('div');
      bubble.className = 'msg-bubble-user';

      if (Array.isArray(msg.images) && msg.images.length > 0) {
        const imgGrid = document.createElement('div');
        imgGrid.className = 'msg-images';
        for (const src of msg.images) {
          const im = document.createElement('img');
          im.src = src;
          im.alt = 'Ảnh đính kèm';
          im.loading = 'lazy';
          imgGrid.appendChild(im);
        }
        bubble.appendChild(imgGrid);
      }

      if (msg.content) {
        const txt = document.createElement('div');
        txt.textContent = msg.content;
        bubble.appendChild(txt);
      }

      const actions = document.createElement('div');
      actions.className = 'msg-actions';

      const copyBtn = makeActionBtn('Copy', () => copyText(msg.content || ''));
      const editBtn = makeActionBtn('Sửa', () => editAndResend(index));
      actions.append(copyBtn, editBtn);

      row.append(bubble, actions);
      return row;
    }

    // Assistant message
    const roleRow = document.createElement('div');
    roleRow.className = 'msg-role-row';
    const pinnedTagsHtml = msg.pinned && Array.isArray(msg.pinnedTags) && msg.pinnedTags.length > 0
      ? `<span class="msg-pinned-tags">${msg.pinnedTags
          .map((t) => `<span class="pin-tag-badge" style="--pt-c:${escapeHtml(getPinTagColor(t))}">${escapeHtml(t)}</span>`)
          .join('')}</span>`
      : '';
    roleRow.innerHTML =
      `<span class="msg-avatar">AI</span><span>${escapeHtml(msg.model || settings.model)}</span>` +
      (msg.pinned ? `${pinnedTagsHtml}<span class="msg-pinned-badge">📌 Đã ghim</span>` : '');

    const body = document.createElement('div');
    body.className = 'msg-assistant-body';

    const { content, reasoning } = extractThinkTags(msg.content, msg.reasoning);

    if (settings.showReasoning && reasoning) {
      const details = document.createElement('details');
      details.className = 'reasoning-box';
      if (msg.pending && !content) details.open = true;
      const summary = document.createElement('summary');
      summary.textContent = msg.pending && !content ? 'Đang suy nghĩ...' : 'Quá trình suy nghĩ';
      const rc = document.createElement('div');
      rc.className = 'reasoning-content';
      rc.textContent = reasoning;
      details.append(summary, rc);
      body.appendChild(details);
    }

    if (msg.error) {
      const errBox = document.createElement('div');
      errBox.className = 'msg-error';
      errBox.textContent = msg.error;
      body.appendChild(errBox);
    } else if (msg.pending && !content && !reasoning) {
      const dots = document.createElement('div');
      dots.className = 'typing-dots';
      dots.innerHTML = '<span></span><span></span><span></span>';
      body.appendChild(dots);
    } else {
      const md = document.createElement('div');
      md.className = 'md';
      md.innerHTML = renderMarkdown(content);
      applyCharacterHighlights(md);
      body.appendChild(md);
    }

    if (!msg.pending && msg.cutoffNote) {
      const note = document.createElement('div');
      note.className = 'msg-truncated-note';
      const txt = document.createElement('span');
      txt.textContent = msg.cutoffNote;
      note.appendChild(txt);
      if (index === (getActiveChat()?.messages.length || 0) - 1 && (msg.finishReason === 'length' || msg.finishReason === 'incomplete')) {
        const contBtn = document.createElement('button');
        contBtn.type = 'button';
        contBtn.className = 'btn btn-primary btn-sm';
        contBtn.textContent = 'Viết tiếp';
        contBtn.addEventListener('click', () => continueMessage(index));
        note.appendChild(contBtn);
      }
      body.appendChild(note);
    }

    const actions = document.createElement('div');
    actions.className = 'msg-actions';
    if (!msg.pending) {
      if (content) {
        const readBtn = makeActionBtn('📖 Đọc', () => window.openNovelReaderForMessage?.(msg));
        actions.appendChild(readBtn);
        const pinBtn = makeActionBtn(msg.pinned ? '📌 Đã ghim' : '📌 Ghim', () => togglePinMessage(msg.id));
        if (msg.pinned) pinBtn.classList.add('pinned-btn');
        actions.appendChild(pinBtn);
        actions.appendChild(makeActionBtn('Copy', () => copyText(content)));
      }
      const isLast = index === (getActiveChat()?.messages.length || 0) - 1;
      if (isLast && content && msg.isPlotConfirm) {
        const approveBtn = makeActionBtn('▶ Duyệt cốt truyện & Viết ngay', () => {
          settings.promptFirstMode = false;
          saveJSON(STORAGE_KEYS.settings, settings);
          updatePromptFirstUI();
          if (!isStreaming) {
            el.messageInput.value = 'Đồng ý cốt truyện này, hãy bắt đầu viết chi tiết ngay!';
            sendMessage();
          }
        });
        approveBtn.classList.add('continue-btn');
        actions.appendChild(approveBtn);
      }
      if (isLast && content && (msg.finishReason === 'length' || msg.finishReason === 'incomplete')) {
        const cb = makeActionBtn('▶ Viết tiếp', () => continueMessage(index));
        cb.classList.add('continue-btn');
        actions.appendChild(cb);
      }
      if (isLast) {
        actions.appendChild(makeActionBtn('Tạo lại', () => regenerateLast()));
      }
      if (msg.stats) {
        const st = document.createElement('span');
        st.className = 'msg-stats';
        st.textContent = msg.stats;
        actions.appendChild(st);
      }
    }

    row.append(roleRow, body, actions);
    return row;
  }

  function makeActionBtn(label, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'msg-action-btn';
    b.textContent = label;
    b.addEventListener('click', onClick);
    return b;
  }

  function updateAssistantNode(msg) {
    const node = el.messagesInner.querySelector(`[data-msg-id="${msg.id}"]`);
    const chat = getActiveChat();
    if (!node || !chat) return;
    const index = chat.messages.findIndex((m) => m.id === msg.id);
    if (index === -1) return;
    const nearBottom = isNearBottom();
    const fresh = buildMessageElement(msg, index);
    node.replaceWith(fresh);
    if (nearBottom) scrollMessagesToBottom(false);
  }

  function isNearBottom() {
    const v = el.messagesViewport;
    return v.scrollHeight - v.scrollTop - v.clientHeight < 140;
  }

  function updateScrollButtons() {
    el.scrollBottomBtn.hidden = isNearBottom();
    if (!el.scrollLatestTopBtn) return;
    const chat = getActiveChat();
    const hasMsgs = Boolean(chat && Array.isArray(chat.messages) && chat.messages.length > 0);
    if (!hasMsgs) {
      el.scrollLatestTopBtn.hidden = true;
      return;
    }
    const latestNode = getLatestMessageNode();
    if (!latestNode) {
      el.scrollLatestTopBtn.hidden = true;
      return;
    }
    // Show whenever the latest message top is scrolled above the visible viewport (or chat is scrollable)
    const vpRect = el.messagesViewport.getBoundingClientRect();
    const msgRect = latestNode.getBoundingClientRect();
    const isTopAboveView = msgRect.top < vpRect.top - 24;
    const isScrollable = el.messagesViewport.scrollHeight > el.messagesViewport.clientHeight + 60;
    el.scrollLatestTopBtn.hidden = !(isTopAboveView || isScrollable) || el.messagesViewport.scrollTop < 10;
  }

  function getLatestMessageNode() {
    const assistantNodes = el.messagesInner.querySelectorAll('.msg.assistant');
    if (assistantNodes.length > 0) return assistantNodes[assistantNodes.length - 1];
    const allNodes = el.messagesInner.querySelectorAll('.msg');
    return allNodes.length > 0 ? allNodes[allNodes.length - 1] : null;
  }

  function scrollToLatestMessageTop() {
    // Step upward: first press jumps to top of latest message, each further press jumps to top of the previous message
    const nodes = Array.from(el.messagesInner.querySelectorAll('.msg'));
    if (nodes.length === 0) return;
    const vpTop = el.messagesViewport.getBoundingClientRect().top;
    let target = null;
    for (let i = nodes.length - 1; i >= 0; i--) {
      const top = nodes[i].getBoundingClientRect().top;
      if (top < vpTop - 8) { target = nodes[i]; break; }
    }
    if (!target) target = nodes[0];
    target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    target.classList.remove('pin-flash');
    void target.offsetWidth;
    target.classList.add('pin-flash');
  }

  function scrollMessagesToBottom(smooth = true) {
    el.messagesViewport.scrollTo({
      top: el.messagesViewport.scrollHeight,
      behavior: smooth ? 'smooth' : 'auto',
    });
    updateScrollButtons();
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Đã copy vào clipboard');
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      showToast('Đã copy');
    }
  }

  function buildCrossChatMemoryText(currentChat) {
    if (settings.crossChatMemory === false) return '';
    const sections = [];

    const notes = String(settings.memoryNotes || '').trim();
    if (notes) {
      sections.push(`[Ghi nhớ lâu dài của người dùng]\n${notes.slice(0, 1200)}`);
    }

    const otherChats = chats
      .filter((c) => c && c.id !== currentChat?.id && Array.isArray(c.messages) && c.messages.length > 0)
      .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0));

    // Include pinned items from other chats (titles + tags + brief excerpt)
    const pinnedRefs = [];
    for (const c of otherChats) {
      for (const m of c.messages) {
        if (m.role === 'assistant' && m.pinned && m.content) {
          const { content } = extractThinkTags(m.content, m.reasoning);
          const tags = Array.isArray(m.pinnedTags) && m.pinnedTags.length > 0
            ? ` [${m.pinnedTags.join(', ')}]`
            : '';
          const title = m.pinnedTitle || makePinTitleFromContent(content);
          pinnedRefs.push(`- (${c.title || 'Chat'})${tags} ${title}: ${content.replace(/\s+/g, ' ').slice(0, 180)}`);
          if (pinnedRefs.length >= 6) break;
        }
      }
      if (pinnedRefs.length >= 6) break;
    }
    if (pinnedRefs.length > 0) {
      sections.push(`[Các mẩu truyện / ghi chú đã ghim ở đoạn chat khác]\n${pinnedRefs.join('\n')}`);
    }

    // Include compact summaries of up to 6 most recent other chats
    const chatRefs = [];
    for (const c of otherChats.slice(0, 6)) {
      const valid = c.messages.filter((m) => !m.pending && !m.error && m.content);
      if (valid.length === 0) continue;
      const lastUser = [...valid].reverse().find((m) => m.role === 'user');
      const lastAi = [...valid].reverse().find((m) => m.role === 'assistant');
      const uTxt = lastUser ? String(lastUser.content).replace(/\s+/g, ' ').slice(0, 140) : '';
      const aTxt = lastAi ? extractThinkTags(lastAi.content, '').content.replace(/\s+/g, ' ').slice(0, 220) : '';
      chatRefs.push(`- "${c.title || 'Đoạn chat'}":${uTxt ? ` Bạn: ${uTxt}` : ''}${aTxt ? ` | AI: ${aTxt}` : ''}`);
    }
    if (chatRefs.length > 0) {
      sections.push(`[Tóm tắt các đoạn chat gần đây khác để liên kết ngữ cảnh]\n${chatRefs.join('\n')}`);
    }

    if (sections.length === 0) return '';
    return (
      `=== BỘ NHỚ LIÊN KẾT GIỮA CÁC ĐOẠN CHAT ===\n` +
      `Sử dụng thông tin dưới đây làm bối cảnh nếu người dùng nhắc lại hoặc liên kết tới các đoạn chat cũ. Không cần lặp lại nếu không liên quan.\n\n` +
      sections.join('\n\n')
    ).slice(0, 4200);
  }

  function looksLikeStyleAdjustment(text) {
    const t = String(text || '').toLowerCase();
    if (!t || t.length > 500) return false;
    if (/viết luôn|viết ngay|bắt đầu viết|viết tiếp|tiếp tục viết|cứ viết đi|đồng ý cốt truyện/i.test(t)) return false;
    return /(cốt truyện|dàn ý|tình tiết|hướng truyện|sửa cốt|đổi cốt|giọng văn|cách viết|điều chỉnh.*(cốt|tình tiết|giọng|văn))/i.test(t);
  }

  function isPromptFirstTurn(chat, isContinue) {
    if (isContinue) return false;
    if (settings.promptFirstMode) return true;
    const lastUser = [...(chat?.messages || [])].reverse().find((m) => m.role === 'user');
    return Boolean(lastUser && looksLikeStyleAdjustment(lastUser.content));
  }

  // Send / Streaming logic
  function buildApiMessages(chat, promptFirstTurn = false) {
    const apiMsgs = [];

    // FAST & ULTRA-CHEAP PATH for Plot Confirmation turns:
    // NO system prompt rewriting, NO full history dump — just confirm plot bullets (<100 words, ~20 VND)!
    if (promptFirstTurn) {
      apiMsgs.push({
        role: 'system',
        content:
          `[CHẾ ĐỘ CHỐT CỐT TRUYỆN — CHƯA VIẾT TRUYỆN]\n` +
          `TUYỆT ĐỐI KHÔNG viết chương truyện, KHÔNG viết lại System Prompt, KHÔNG viết dài.\n` +
          `Chỉ trả lời CỰC NGẮN GỌN (dưới 100 từ):\n` +
          `- Tóm tắt lại 3–4 gạch đầu dòng cốt truyện / tình tiết / giọng văn bạn vừa hiểu theo ý người dùng.\n` +
          `- Kết bằng 1 câu hỏi ngắn: "Cốt truyện vậy ổn chưa, bạn muốn sửa chỗ nào hay để tôi viết luôn?"`,
      });

      const valid = (chat.messages || []).filter((m) => !m.pending && !m.error);
      const recent = valid.slice(-4);
      recent.forEach((m, idx) => {
        const isLast = idx === recent.length - 1;
        const limit = isLast ? 2500 : 600;
        let txt = String(m.content || '');
        if (txt.length > limit) txt = txt.slice(0, limit) + '...';
        if (isLast && m.role === 'user') {
          txt += `\n\n[LƯU Ý: Chưa viết truyện, không viết prompt. Chỉ gạch đầu dòng chốt lại cốt truyện thật ngắn gọn để tôi sửa hoặc duyệt trước.]`;
        }
        apiMsgs.push({ role: m.role, content: txt });
      });
      return apiMsgs;
    }

    // NORMAL CHAT PATH:
    // Keep messages[0] (system prompt) STABLE so CKEY/DeepSeek prefix cache hits (300 VND/1M instead of 11.500 VND/1M!)
    const sysParts = [];
    if (settings.systemPrompt && settings.systemPrompt.trim()) {
      sysParts.push(settings.systemPrompt.trim());
    }
    // Pin cross-chat memory snapshot once per chat so it never busts prefix cache on subsequent turns
    if (settings.crossChatMemory !== false) {
      if (typeof chat._cachedMemorySnapshot !== 'string') {
        chat._cachedMemorySnapshot = buildCrossChatMemoryText(chat);
      }
      if (chat._cachedMemorySnapshot) sysParts.push(chat._cachedMemorySnapshot);
    }
    if (sysParts.length > 0) {
      apiMsgs.push({ role: 'system', content: sysParts.join('\n\n') });
    }

    const validMsgs = (chat.messages || []).filter((m) => !m.pending && !m.error);
    // Cache-friendly FIXED-ANCHOR window:
    // A naive slice(-24) drops 1 message from the front on EVERY turn, shifting the prefix and causing 0% cache hit!
    // Instead, freeze chat._ctxStartIdx across turns so CKEY/DeepSeek prefix cache hits (300 VND/1M vs 11.500 VND/1M),
    // and only advance the anchor in a chunk when the window grows past 24 messages.
    const WINDOW_MAX = 24;
    const WINDOW_KEEP = 10;
    let startIdx = Number(chat._ctxStartIdx);
    if (!Number.isInteger(startIdx) || startIdx < 0 || startIdx >= validMsgs.length) {
      startIdx = validMsgs.length > WINDOW_MAX ? validMsgs.length - WINDOW_KEEP : 0;
      chat._ctxStartIdx = startIdx;
    } else if (validMsgs.length - startIdx > WINDOW_MAX) {
      startIdx = Math.max(0, validMsgs.length - WINDOW_KEEP);
      chat._ctxStartIdx = startIdx;
    }
    const windowMsgs = validMsgs.slice(startIdx);

    // Only attach raw images/video frames on the LATEST user message so old video frames aren't re-billed forever!
    let lastUserIdx = -1;
    for (let i = windowMsgs.length - 1; i >= 0; i--) {
      if (windowMsgs[i].role === 'user') { lastUserIdx = i; break; }
    }

    windowMsgs.forEach((m, i) => {
      if (m.role === 'user' && Array.isArray(m.images) && m.images.length > 0) {
        if (i === lastUserIdx) {
          const parts = [];
          if (m.content) parts.push({ type: 'text', text: m.content });
          for (const img of m.images) {
            parts.push({ type: 'image_url', image_url: { url: img } });
          }
          apiMsgs.push({ role: 'user', content: parts });
        } else {
          const note = `[Đã gửi ${m.images.length} ảnh/khung hình video ở lượt này]`;
          apiMsgs.push({ role: 'user', content: [m.content, note].filter(Boolean).join('\n') });
        }
      } else {
        apiMsgs.push({ role: m.role, content: m.content || '' });
      }
    });

    return apiMsgs;
  }

  function setStreamingUI(active) {
    isStreaming = active;
    el.sendBtn.classList.toggle('streaming', active);
    el.sendBtn.title = active ? 'Dừng trả lời' : 'Gửi tin nhắn';
    el.sendBtn.setAttribute('aria-label', el.sendBtn.title);
  }

  function stopStreaming() {
    userAborted = true;
    if (autoContinueTimerId) {
      clearTimeout(autoContinueTimerId);
      autoContinueTimerId = null;
    }
    if (abortController) {
      abortController.abort();
      abortController = null;
    }
    setStreamingUI(false);
  }

  async function sendMessage() {
    if (isStreaming) {
      stopStreaming();
      return;
    }

    const text = el.messageInput.value.trim();
    if (!text && pendingImages.length === 0) return;

    if (!settings.apiKey || !settings.apiKey.trim()) {
      showToast('Vui lòng nhập API Key trước khi gửi');
      openSettingsModal();
      return;
    }

    const chat = ensureActiveChat();
    const userMsg = {
      id: uid(),
      role: 'user',
      content: text,
      images: pendingImages.slice(),
      createdAt: Date.now(),
    };

    if (chat.messages.length === 0) {
      chat.title = (text || 'Ảnh đính kèm').replace(/\s+/g, ' ').slice(0, 48);
    }
    chat.messages.push(userMsg);
    chat.model = settings.model;
    chat.updatedAt = Date.now();

    el.messageInput.value = '';
    pendingImages = [];
    renderImagePreviews();
    autoResizeTextarea();

    saveJSON(STORAGE_KEYS.chats, chats);
    renderChatList();
    await runCompletion(chat);
  }

  async function regenerateLast() {
    if (isStreaming) return;
    const chat = getActiveChat();
    if (!chat || chat.messages.length === 0) return;
    while (chat.messages.length > 0 && chat.messages[chat.messages.length - 1].role === 'assistant') {
      chat.messages.pop();
    }
    if (chat.messages.length === 0) return;
    saveJSON(STORAGE_KEYS.chats, chats);
    await runCompletion(chat);
  }

  async function editAndResend(index) {
    if (isStreaming) return;
    const chat = getActiveChat();
    if (!chat) return;
    const msg = chat.messages[index];
    if (!msg || msg.role !== 'user') return;
    el.messageInput.value = msg.content || '';
    pendingImages = Array.isArray(msg.images) ? msg.images.slice() : [];
    renderImagePreviews();
    autoResizeTextarea();
    chat.messages = chat.messages.slice(0, index);
    saveJSON(STORAGE_KEYS.chats, chats);
    renderMessages(true);
    el.messageInput.focus();
  }

  async function continueMessage(index) {
    if (isStreaming) return;
    const chat = getActiveChat();
    if (!chat) return;
    const target = chat.messages[index];
    if (!target || target.role !== 'assistant') return;
    userAborted = false;
    await runCompletion(chat, target, 0);
  }

  async function runCompletion(chat, appendToMsg = null, autoContinueCount = 0) {
    const isContinue = Boolean(appendToMsg);
    if (!isContinue) userAborted = false;
    const promptFirstTurn = isPromptFirstTurn(chat, isContinue);
    const apiMessages = buildApiMessages(chat, promptFirstTurn);
    if (isContinue) {
      const tail = String(appendToMsg.content || '').slice(-120);
      apiMessages.push({
        role: 'user',
        content:
          `Câu trả lời trước bị cắt giữa chừng. Hãy viết TIẾP NGAY từ chỗ đang dừng (không lặp lại phần đã viết). Phần cuối vừa dừng là:\n"""${tail}"""`,
      });
    }

    const assistantMsg = appendToMsg || {
      id: uid(),
      role: 'assistant',
      model: settings.model,
      content: '',
      reasoning: '',
      pending: true,
      error: '',
      finishReason: '',
      cutoffNote: '',
      isPlotConfirm: promptFirstTurn,
      stats: '',
      createdAt: Date.now(),
    };

    if (isContinue) {
      assistantMsg.pending = true;
      assistantMsg.error = '';
      assistantMsg.finishReason = '';
      assistantMsg.cutoffNote = '';
      assistantMsg.model = settings.model;
    } else {
      chat.messages.push(assistantMsg);
    }

    renderMessages(true);
    setStreamingUI(true);

    const startedAt = performance.now();
    abortController = new AbortController();
    const baseUrl = normalizeBaseUrl(settings.baseUrl);
    const useStream = Boolean(settings.stream);
    const configuredMaxTokens = Number(settings.maxTokens);

    let finishReason = '';
    let sawDone = false;
    let streamError = '';
    let usage = null;
    let shouldAutoContinue = false;
    let billedThisRound = false;
    const initialContent = assistantMsg.content;
    const initialReasoning = assistantMsg.reasoning;

    function finalizeRoundBilling() {
      if (billedThisRound) return;
      const addedContent = assistantMsg.content.slice(initialContent.length);
      const addedReasoning = assistantMsg.reasoning.slice(initialReasoning.length);
      if (!usage && !addedContent && !addedReasoning) return;
      billedThisRound = true;

      const elapsedMs = performance.now() - startedAt;
      const costInfo = computeRequestCostVnd(
        assistantMsg.model,
        usage,
        apiMessages,
        addedContent,
        addedReasoning
      );
      const roundCost = costInfo?.cost || 0;
      const roundTokens = usage?.total_tokens || costInfo?.totalTokens || 0;
      recordRequestSpend(roundCost);

      // Accumulate across initial + all auto-continue / manual-continue rounds
      assistantMsg._cumElapsedMs = (Number(assistantMsg._cumElapsedMs) || 0) + elapsedMs;
      assistantMsg._cumTokens = (Number(assistantMsg._cumTokens) || 0) + roundTokens;
      assistantMsg._cumCost = (Number(assistantMsg._cumCost) || 0) + roundCost;
      assistantMsg._cumEstimated = Boolean(assistantMsg._cumEstimated || costInfo?.estimated || !costInfo);
      assistantMsg._cumRounds = (Number(assistantMsg._cumRounds) || 0) + 1;

      const statParts = [`${(assistantMsg._cumElapsedMs / 1000).toFixed(1)}s`];
      if (assistantMsg._cumTokens > 0) statParts.push(`${assistantMsg._cumTokens} tok`);
      if (assistantMsg._cumCost > 0) {
        const prefix = assistantMsg._cumEstimated ? '~' : '';
        statParts.push(`${prefix}${formatVnd(assistantMsg._cumCost, { showDecimals: true })}`);
      }
      if (assistantMsg._cumRounds > 1) {
        statParts.push(`${assistantMsg._cumRounds} lượt`);
      }
      assistantMsg.stats = statParts.join(' · ');
      return { addedContent, addedReasoning, costInfo };
    }

    function processSseLine(rawLine) {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) return;
      const dataStr = line.slice(5).trim();
      if (dataStr === '[DONE]') {
        sawDone = true;
        return;
      }

      let json;
      try {
        json = JSON.parse(dataStr);
      } catch {
        return;
      }
      if (json.error) {
        streamError = json.error?.message || JSON.stringify(json.error);
        return;
      }
      if (json.usage) usage = json.usage;
      const choice = json.choices?.[0];
      if (!choice) return;
      if (choice.finish_reason) finishReason = String(choice.finish_reason);
      const delta = choice.delta || {};
      if (typeof delta.reasoning_content === 'string') {
        assistantMsg.reasoning += delta.reasoning_content;
      } else if (typeof delta.reasoning === 'string') {
        assistantMsg.reasoning += delta.reasoning;
      }
      if (typeof delta.content === 'string') {
        assistantMsg.content += delta.content;
      } else if (Array.isArray(delta.content)) {
        for (const p of delta.content) {
          if (typeof p?.text === 'string') assistantMsg.content += p.text;
        }
      }
    }

    try {
      const payload = {
        model: settings.model,
        messages: apiMessages,
        temperature: Number(settings.temperature),
        stream: useStream,
      };
      // Hard low token cap during Plot Confirmation turns (~20-35 VND max)
      if (promptFirstTurn) {
        payload.max_tokens = 450;
      } else if (Number.isFinite(configuredMaxTokens) && configuredMaxTokens > 0) {
        payload.max_tokens = configuredMaxTokens;
      }
      if (useStream) payload.stream_options = { include_usage: true };

      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.apiKey.trim()}`,
        },
        body: JSON.stringify(payload),
        signal: abortController.signal,
      });

      if (!res.ok) {
        let errText = `HTTP ${res.status}`;
        try {
          const data = await res.json();
          errText = data?.error?.message || data?.message || JSON.stringify(data);
        } catch {
          const txt = await res.text().catch(() => '');
          if (txt) errText += `: ${txt.slice(0, 300)}`;
        }
        throw new Error(errText);
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();

      if (useStream && contentType.includes('text/event-stream') && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder('utf-8');
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            buffer += decoder.decode();
            if (buffer.trim()) {
              for (const tailLine of buffer.split('\n')) {
                processSseLine(tailLine);
              }
            }
            break;
          }
          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n');
          buffer = parts.pop() || '';

          for (const rawLine of parts) {
            processSseLine(rawLine);
          }

          const now = performance.now();
          if (now - lastStreamRenderAt > 45) {
            lastStreamRenderAt = now;
            updateAssistantNode(assistantMsg);
          }
        }
        if (streamError) {
          throw new Error(streamError);
        }
      } else {
        const json = await res.json();
        usage = json.usage || null;
        sawDone = true;
        const choice = json.choices?.[0];
        if (choice?.finish_reason) finishReason = String(choice.finish_reason);
        const m = choice?.message || {};
        if (typeof m.reasoning_content === 'string') assistantMsg.reasoning += m.reasoning_content;
        else if (typeof m.reasoning === 'string') assistantMsg.reasoning += m.reasoning;
        if (typeof m.content === 'string') assistantMsg.content += m.content;
        else if (Array.isArray(m.content)) {
          assistantMsg.content += m.content.map((p) => p?.text || '').join('');
        }
        if (!assistantMsg.content && !assistantMsg.reasoning) {
          throw new Error('API trả về phản hồi rỗng. Hãy thử đổi model khác.');
        }
      }

      // Detect why generation stopped prematurely
      if (finishReason === 'length') {
        assistantMsg.finishReason = 'length';
        assistantMsg.cutoffNote = configuredMaxTokens > 0
          ? `Đã chạm giới hạn Max Tokens (${configuredMaxTokens}). Model suy nghĩ tính cả phần thinking vào giới hạn này.`
          : 'Đã chạm giới hạn độ dài đầu ra của model.';
      } else if (finishReason === 'content_filter') {
        assistantMsg.finishReason = 'content_filter';
        assistantMsg.cutoffNote = 'Phản hồi bị dừng bởi bộ lọc nội dung từ upstream.';
      } else if (useStream && !sawDone && !finishReason && (assistantMsg.content || assistantMsg.reasoning)) {
        assistantMsg.finishReason = 'incomplete';
        assistantMsg.cutoffNote = 'Kết nối stream bị ngắt giữa chừng trước khi AI viết xong (do mạng hoặc proxy CKEY).';
      } else {
        assistantMsg.finishReason = finishReason || 'stop';
        assistantMsg.cutoffNote = '';
      }

      const billingRes = finalizeRoundBilling();
      const addedContent = billingRes?.addedContent ?? assistantMsg.content.slice(initialContent.length);

      // Auto-continue when hitting token limit if enabled and safe to continue (never during prompt-first turns)
      const maxAuto = Math.max(1, Math.min(20, Number(settings.maxAutoContinues) || 6));
      if (
        !promptFirstTurn &&
        settings.autoContinue &&
        !userAborted &&
        finishReason === 'length' &&
        autoContinueCount < maxAuto &&
        addedContent.trim().length > 0
      ) {
        shouldAutoContinue = true;
      }
    } catch (err) {
      // Still bill/deduct tokens already received before an abort or network cutoff
      finalizeRoundBilling();
      if (err.name === 'AbortError') {
        if (!assistantMsg.content && !assistantMsg.reasoning) {
          assistantMsg.error = 'Đã dừng tạo phản hồi.';
        } else {
          assistantMsg.finishReason = 'incomplete';
          assistantMsg.cutoffNote = 'Bạn đã dừng tạo phản hồi giữa chừng.';
        }
      } else {
        if (assistantMsg.content || assistantMsg.reasoning) {
          assistantMsg.finishReason = 'incomplete';
          assistantMsg.cutoffNote = `Bị ngắt giữa chừng (${err.message || err}). Bấm "Viết tiếp" để nối tiếp.`;
        } else {
          assistantMsg.error =
            `Lỗi gọi API (${err.message || err}).\n` +
            `Gợi ý: Kiểm tra lại API Key, số dư CKEY hoặc thử chuyển Base URL sang https://ckey.vn/v1 trong Cài đặt.`;
        }
      }
    } finally {
      if (shouldAutoContinue && !userAborted) {
        const nextRound = autoContinueCount + 1;
        const maxAuto = Math.max(1, Math.min(20, Number(settings.maxAutoContinues) || 6));
        assistantMsg.pending = true;
        assistantMsg.cutoffNote = '';
        saveJSON(STORAGE_KEYS.chats, chats);
        updateAssistantNode(assistantMsg);
        showToast(`Chạm giới hạn token — đang tự động viết tiếp (${nextRound}/${maxAuto})...`);
        abortController = null;
        autoContinueTimerId = setTimeout(() => {
          autoContinueTimerId = null;
          if (!userAborted) {
            runCompletion(chat, assistantMsg, nextRound);
          } else {
            assistantMsg.pending = false;
            setStreamingUI(false);
            updateAssistantNode(assistantMsg);
          }
        }, 450);
        return;
      }

      assistantMsg.pending = false;
      chat.updatedAt = Date.now();
      saveJSON(STORAGE_KEYS.chats, chats);
      setStreamingUI(false);
      abortController = null;
      renderChatList();
      updateAssistantNode(assistantMsg);
      if (security.syncBackendUrl && security.autoSync && security.sessionToken && activeVaultKey) {
        pushVaultToCloud(true).catch(() => {});
      }
    }
  }

  // Image attachment (compressed for localStorage & mobile bandwidth)
  function renderImagePreviews() {
    el.imagePreviewRow.innerHTML = '';
    el.imagePreviewRow.hidden = pendingImages.length === 0;
    pendingImages.forEach((src, i) => {
      const chip = document.createElement('div');
      chip.className = 'img-preview-chip';
      const img = document.createElement('img');
      img.src = src;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'img-preview-remove';
      rm.textContent = '×';
      rm.addEventListener('click', () => {
        pendingImages.splice(i, 1);
        renderImagePreviews();
      });
      chip.append(img, rm);
      el.imagePreviewRow.appendChild(chip);
    });
  }

  function compressImageFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Không đọc được ảnh'));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(String(reader.result));
        img.onload = () => {
          const maxDim = 1280;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  // Models Picker
  function formatPriceTag(pricing) {
    if (!pricing || typeof pricing !== 'object') return '';
    const unit = pricing.unit || 'VND';
    if (pricing.per_request) {
      return `${Number(pricing.per_request).toLocaleString('vi-VN')} ${unit}/req`;
    }
    if (pricing.input != null || pricing.output != null) {
      const inp = pricing.input != null ? Number(pricing.input).toLocaleString('vi-VN') : '?';
      const out = pricing.output != null ? Number(pricing.output).toLocaleString('vi-VN') : '?';
      return `${inp} / ${out} ${unit}`;
    }
    return '';
  }

  async function fetchModels(force = false) {
    const baseUrl = normalizeBaseUrl(settings.baseUrl);
    el.modelStatusText.textContent = 'Đang tải danh sách model từ API...';
    el.refreshModelsBtn.disabled = true;

    try {
      const headers = {};
      if (settings.apiKey && settings.apiKey.trim()) {
        headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
      }
      const res = await fetch(`${baseUrl}/models`, { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const data = Array.isArray(json?.data) ? json.data : [];
      if (data.length === 0) throw new Error('Danh sách trống');

      // Put pinned/default model first for easy access
      modelsList = data.sort((a, b) => {
        if (a.id === 'deepseek-v4-1-flash-1017-uncensored') return -1;
        if (b.id === 'deepseek-v4-1-flash-1017-uncensored') return 1;
        const aTop = !String(a.id).includes('/') ? 0 : 1;
        const bTop = !String(b.id).includes('/') ? 0 : 1;
        if (aTop !== bTop) return aTop - bTop;
        return String(a.id).localeCompare(String(b.id));
      });
      // Cache lightly (avoid blowing localStorage quota with huge lists)
      saveJSON(STORAGE_KEYS.modelsCache, modelsList.slice(0, 120));
      renderModelPricingCard();
      el.modelStatusText.textContent = `Đã tải ${modelsList.length} model từ ${new URL(baseUrl).host}`;
      if (force) showToast(`Đã tải ${modelsList.length} model`);
    } catch (err) {
      el.modelStatusText.textContent = `Không tải được trực tuyến (${err.message}). Đang hiện danh sách gợi ý.`;
    } finally {
      el.refreshModelsBtn.disabled = false;
      renderModelList();
    }
  }

  function renderModelList() {
    const q = (el.modelSearchInput.value || '').trim().toLowerCase();
    const filtered = modelsList.filter((m) => {
      const id = String(m.id || '').toLowerCase();
      const desc = String(m.description || '').toLowerCase();
      const hay = `${id} ${desc}`;
      if (q && !hay.includes(q)) return false;
      if (activeModelFilter === 'uncensored') return /uncensored|abliterated|nsfw|dolphin|venice|hermes/.test(hay);
      if (activeModelFilter === 'deepseek') return hay.includes('deepseek');
      if (activeModelFilter === 'gpt') return hay.includes('gpt');
      if (activeModelFilter === 'claude') return hay.includes('claude');
      if (activeModelFilter === 'gemini') return hay.includes('gemini');
      if (activeModelFilter === 'qwen') return hay.includes('qwen');
      return true;
    });

    const visible = filtered.slice(0, 150);
    el.modelList.innerHTML = '';

    if (visible.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'chat-list-empty';
      empty.textContent = 'Không có model khớp bộ lọc. Bạn có thể nhập thẳng Model ID ở ô bên trên.';
      el.modelList.appendChild(empty);
      return;
    }

    for (const m of visible) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `model-option${m.id === settings.model ? ' selected' : ''}`;
      const priceText = formatPriceTag(m.pricing);
      const isUnc = /uncensored|abliterated/i.test(`${m.id} ${m.description || ''}`);

      btn.innerHTML = `
        <div class="model-option-main">
          <div class="model-option-id">${escapeHtml(m.id)}</div>
          <div class="model-option-sub">
            ${isUnc ? '<span class="tag tag-uncensored">Uncensored</span>' : ''}
            ${priceText ? `<span class="tag tag-price">${escapeHtml(priceText)}</span>` : ''}
            ${m.context ? `<span class="tag">${Math.round(m.context / 1000)}K ctx</span>` : ''}
          </div>
        </div>
        <span class="tag">${m.id === settings.model ? 'Đang dùng' : 'Chọn'}</span>
      `;
      btn.addEventListener('click', () => {
        settings.model = m.id;
        el.settingsModelInput.value = m.id;
        saveJSON(STORAGE_KEYS.settings, settings);
        updateStatusUI();
        renderMessages(false);
        closeModal('modelModal');
        showToast(`Đã chọn model: ${m.id}`);
      });
      el.modelList.appendChild(btn);
    }

    if (filtered.length > visible.length) {
      const more = document.createElement('div');
      more.className = 'chat-list-empty';
      more.textContent = `Đang hiện ${visible.length}/${filtered.length} model. Gõ từ khóa tìm kiếm để lọc nhanh hơn.`;
      el.modelList.appendChild(more);
    }
  }

  // Modal helpers
  function openModal(id) {
    const m = $(id);
    if (!m) return;
    m.hidden = false;
    m.setAttribute('aria-hidden', 'false');
  }

  function closeModal(id) {
    const m = $(id);
    if (!m) return;
    m.hidden = true;
    m.setAttribute('aria-hidden', 'true');
  }

  function openSettingsModal() {
    el.baseUrlInput.value = settings.baseUrl;
    el.apiKeyInput.value = settings.apiKey;
    el.apiKeyInput.type = 'password';
    el.toggleKeyVisBtn.textContent = 'Hiện';
    el.settingsModelInput.value = settings.model;
    el.systemPromptInput.value = settings.systemPrompt;
    el.tempRange.value = String(settings.temperature);
    el.tempVal.textContent = String(settings.temperature);
    el.maxTokensInput.value = String(settings.maxTokens);
    el.streamToggle.checked = Boolean(settings.stream);
    el.reasoningToggle.checked = Boolean(settings.showReasoning);
    el.autoContinueToggle.checked = settings.autoContinue !== false;
    el.maxAutoContinuesInput.value = String(settings.maxAutoContinues ?? 6);
    draftCharacterHighlights = Array.isArray(settings.characterHighlights)
      ? settings.characterHighlights.map((c) => ({ ...c }))
      : [];
    el.highlightDialogueToggle.checked = Boolean(settings.highlightDialogue);
    el.charNameInput.value = '';
    el.charColorInput.value = CHAR_PALETTE[draftCharacterHighlights.length % CHAR_PALETTE.length];
    renderCharTagsEditor();
    el.enterToSendToggle.checked = Boolean(settings.enterToSend);
    el.crossChatMemoryToggle.checked = settings.crossChatMemory !== false;
    el.memoryNotesInput.value = settings.memoryNotes || '';
    el.connTestResult.textContent = '';
    el.connTestResult.className = 'conn-result';
    openModal('settingsModal');
  }

  function saveSettingsFromModal() {
    settings.baseUrl = normalizeBaseUrl(el.baseUrlInput.value);
    settings.apiKey = el.apiKeyInput.value.trim();
    settings.model = el.settingsModelInput.value.trim() || DEFAULT_SETTINGS.model;
    settings.systemPrompt = el.systemPromptInput.value;
    settings.temperature = Number(el.tempRange.value);
    settings.maxTokens = el.maxTokensInput.value === ''
      ? 0
      : Math.max(0, Number(el.maxTokensInput.value) || 0);
    settings.stream = el.streamToggle.checked;
    settings.showReasoning = el.reasoningToggle.checked;
    settings.autoContinue = el.autoContinueToggle.checked;
    settings.maxAutoContinues = Math.max(1, Math.min(20, Number(el.maxAutoContinuesInput.value) || 6));
    // If user typed a name and hit Save directly without clicking Thêm, add it too
    if (el.charNameInput.value.trim()) addCharactersFromInput();
    settings.characterHighlights = draftCharacterHighlights.slice();
    settings.highlightDialogue = el.highlightDialogueToggle.checked;
    settings.enterToSend = el.enterToSendToggle.checked;
    settings.crossChatMemory = el.crossChatMemoryToggle.checked;
    settings.memoryNotes = el.memoryNotesInput.value.trim();
    settings.updatedAt = Date.now();

    saveJSON(STORAGE_KEYS.settings, settings);
    updateStatusUI();
    renderMessages(false);
    closeModal('settingsModal');
    showToast('Đã lưu cài đặt');
    scheduleAutoSyncPush(600);
  }

  async function testConnection() {
    const baseUrl = normalizeBaseUrl(el.baseUrlInput.value);
    const key = el.apiKeyInput.value.trim();
    el.connTestResult.textContent = 'Đang kiểm tra...';
    el.connTestResult.className = 'conn-result';
    el.testConnectionBtn.disabled = true;

    try {
      const headers = {};
      if (key) headers.Authorization = `Bearer ${key}`;
      const res = await fetch(`${baseUrl}/models`, { headers });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const count = Array.isArray(json?.data) ? json.data.length : 0;
      el.connTestResult.textContent = `Kết nối OK (${count} models)`;
      el.connTestResult.className = 'conn-result ok';
    } catch (err) {
      el.connTestResult.textContent = `Lỗi: ${err.message}`;
      el.connTestResult.className = 'conn-result err';
    } finally {
      el.testConnectionBtn.disabled = false;
    }
  }

  function openModelModal() {
    openModal('modelModal');
    renderModelList();
    if (modelsList.length <= FALLBACK_MODELS.length) {
      fetchModels(false);
    }
  }

  // Sidebar toggling
  function toggleSidebar() {
    if (isMobileViewport()) {
      el.appShell.classList.toggle('sidebar-open');
    } else {
      el.appShell.classList.toggle('sidebar-collapsed');
    }
  }
  function closeSidebarMobile() {
    el.appShell.classList.remove('sidebar-open');
  }

  function autoResizeTextarea() {
    const ta = el.messageInput;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, 180)}px`;
  }

  // Export / Import
  function exportChats() {
    const payload = {
      app: 'ckey-web-chat',
      version: 1,
      exportedAt: new Date().toISOString(),
      systemPrompt: settings.systemPrompt,
      model: settings.model,
      chats,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ckey-chats-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file backup chat');
  }

  async function importChats(file) {
    try {
      const text = await file.text();
      const data = JSON.parse(text);
      if (!Array.isArray(data?.chats)) throw new Error('File JSON không đúng định dạng');
      const existingIds = new Set(chats.map((c) => c.id));
      let added = 0;
      for (const c of data.chats) {
        if (c && Array.isArray(c.messages) && !existingIds.has(c.id)) {
          chats.push(c);
          added++;
        }
      }
      chats.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      if (!activeChatId && chats[0]) activeChatId = chats[0].id;
      saveJSON(STORAGE_KEYS.chats, chats);
      renderChatList();
      renderMessages(true);
      showToast(`Đã nhập ${added} đoạn chat mới`);
    } catch (err) {
      showToast(`Lỗi nhập file: ${err.message}`);
    }
  }

  // Bind events
  function bindEvents() {
    el.toggleSidebarBtn.addEventListener('click', toggleSidebar);
    el.closeSidebarBtn.addEventListener('click', closeSidebarMobile);
    el.sidebarBackdrop.addEventListener('click', closeSidebarMobile);

    el.newChatBtn.addEventListener('click', () => createChat(true));
    el.topNewChatBtn.addEventListener('click', () => createChat(true));
    el.chatSearchInput.addEventListener('input', renderChatList);

    el.openSettingsBtn.addEventListener('click', () => { closeSidebarMobile(); openSettingsModal(); });
    el.topSettingsBtn.addEventListener('click', openSettingsModal);
    el.openSecurityBtn.addEventListener('click', () => { closeSidebarMobile(); openSecurityModal('lock'); });
    el.topLockBtn.addEventListener('click', () => {
      if (hasLockProtection()) lockApp(true);
      else openSecurityModal('lock');
    });
    el.topBalanceBtn.addEventListener('click', openBalanceModal);
    el.topPinsBtn.addEventListener('click', () => openPinsModal('pins'));
    el.sidebarBalanceBtn.addEventListener('click', () => { closeSidebarMobile(); openBalanceModal(); });
    el.apiStatusPill.addEventListener('click', () => { closeSidebarMobile(); openSettingsModal(); });
    el.bannerSetupBtn.addEventListener('click', openSettingsModal);
    el.quickPromptBtn.addEventListener('click', () => {
      openSettingsModal();
      setTimeout(() => el.systemPromptInput.focus(), 60);
    });
    el.promptFirstToggleBtn.addEventListener('click', () => {
      settings.promptFirstMode = !settings.promptFirstMode;
      saveJSON(STORAGE_KEYS.settings, settings);
      updatePromptFirstUI();
      showToast(
        settings.promptFirstMode
          ? 'Đã BẬT: AI chỉ gạch đầu dòng chốt cốt truyện trước (siêu tiết kiệm token)'
          : 'Đã TẮT: AI viết truyện trực tiếp ngay'
      );
    });

    el.themeToggleBtn.addEventListener('click', () => {
      settings.theme = settings.theme === 'light' ? 'dark' : 'light';
      applyTheme(settings.theme);
      saveJSON(STORAGE_KEYS.settings, settings);
    });

    el.openModelModalBtn.addEventListener('click', openModelModal);
    el.pickModelFromSettingsBtn.addEventListener('click', () => {
      settings.baseUrl = normalizeBaseUrl(el.baseUrlInput.value);
      settings.apiKey = el.apiKeyInput.value.trim();
      openModelModal();
    });

    el.composerForm.addEventListener('submit', (e) => {
      e.preventDefault();
      sendMessage();
    });

    el.messageInput.addEventListener('input', autoResizeTextarea);
    el.messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && settings.enterToSend && !isTouchDevice()) {
        e.preventDefault();
        sendMessage();
      }
    });

    el.attachImageBtn.addEventListener('click', () => el.imageFileInput.click());
    el.imageFileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []).slice(0, 4);
      for (const f of files) {
        try {
          const dataUrl = await compressImageFile(f);
          pendingImages.push(dataUrl);
        } catch {}
      }
      renderImagePreviews();
      e.target.value = '';
    });

    // Delegate code block actions (Copy)
    el.messagesInner.addEventListener('click', (e) => {
      const copyBtn = e.target.closest('.copy-code-btn');
      if (copyBtn) {
        const code = copyBtn.closest('.code-block')?.querySelector('code')?.textContent || '';
        copyText(code);
        copyBtn.textContent = 'Đã copy';
        setTimeout(() => { copyBtn.textContent = 'Copy'; }, 1400);
      }
    });

    el.messagesViewport.addEventListener('scroll', updateScrollButtons);
    el.scrollBottomBtn.addEventListener('click', () => scrollMessagesToBottom(true));
    el.scrollLatestTopBtn.addEventListener('click', scrollToLatestMessageTop);

    // Focus Novel Reader mode (for 1 specific AI message)
    const novelThemes = ['', 'paper', 'dark'];
    let activeNovelMsgId = '';
    const applyNovelPrefs = () => {
      el.novelPage.style.setProperty('--novel-fs', `${settings.novelFontSize || 19}px`);
      el.novelOverlay.classList.remove('paper', 'dark');
      if (settings.novelTheme) el.novelOverlay.classList.add(settings.novelTheme);
    };
    window.openNovelReaderForMessage = (msg) => {
      if (!msg || !msg.content) { showToast('Không có nội dung để đọc'); return; }
      const { content } = extractThinkTags(msg.content, msg.reasoning);
      if (!content.trim()) { showToast('Không có nội dung để đọc'); return; }
      activeNovelMsgId = msg.id || '';
      el.novelTitle.textContent = msg.pinnedTitle || makePinTitleFromContent(content);
      el.novelPage.dataset.rawContent = content;
      el.novelPage.innerHTML = renderMarkdown(content);
      applyCharacterHighlights(el.novelPage);
      applyNovelPrefs();
      // Build in-reader TOC for this story message
      el.novelTocPanel.hidden = true;
      el.novelTocPanel.innerHTML = '';
      const headings = Array.from(el.novelPage.querySelectorAll('h1, h2, h3, h4'));
      el.novelTocBtn.hidden = headings.length === 0;
      headings.forEach((h) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'novel-toc-link';
        b.textContent = h.textContent.trim();
        b.addEventListener('click', () => {
          el.novelTocPanel.hidden = true;
          h.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
        el.novelTocPanel.appendChild(b);
      });
      el.novelOverlay.hidden = false;
      requestAnimationFrame(() => {
        el.novelScroll.scrollTop = Number(msg._novelScroll) || 0;
        const s = el.novelScroll;
        const pct = s.scrollHeight > s.clientHeight ? (s.scrollTop / (s.scrollHeight - s.clientHeight)) * 100 : 100;
        el.novelProgressBar.style.width = `${pct}%`;
      });
    };
    const openNovelReaderForMessage = (msg) => window.openNovelReaderForMessage(msg);
    el.topReaderBtn.addEventListener('click', () => {
      const chat = getActiveChat();
      const latest = [...(chat?.messages || [])]
        .reverse()
        .find((m) => m.role === 'assistant' && !m.error && m.content);
      if (!latest) { showToast('Chưa có đoạn truyện nào để đọc'); return; }
      openNovelReaderForMessage(latest);
    });
    el.novelCloseBtn.addEventListener('click', () => {
      const chat = getActiveChat();
      const m = chat?.messages?.find((x) => x.id === activeNovelMsgId);
      if (m) { m._novelScroll = el.novelScroll.scrollTop; saveJSON(STORAGE_KEYS.chats, chats); }
      el.novelOverlay.hidden = true;
    });
    el.novelFontUp.addEventListener('click', () => {
      settings.novelFontSize = Math.min(30, (settings.novelFontSize || 19) + 1);
      saveJSON(STORAGE_KEYS.settings, settings); applyNovelPrefs();
    });
    el.novelFontDown.addEventListener('click', () => {
      settings.novelFontSize = Math.max(14, (settings.novelFontSize || 19) - 1);
      saveJSON(STORAGE_KEYS.settings, settings); applyNovelPrefs();
    });
    el.novelThemeBtn.addEventListener('click', () => {
      const i = novelThemes.indexOf(settings.novelTheme || '');
      settings.novelTheme = novelThemes[(i + 1) % novelThemes.length];
      saveJSON(STORAGE_KEYS.settings, settings); applyNovelPrefs();
    });
    el.novelTocBtn.addEventListener('click', () => {
      el.novelTocPanel.hidden = !el.novelTocPanel.hidden;
    });
    el.novelScroll.addEventListener('scroll', () => {
      const s = el.novelScroll;
      const pct = s.scrollHeight > s.clientHeight ? (s.scrollTop / (s.scrollHeight - s.clientHeight)) * 100 : 100;
      el.novelProgressBar.style.width = `${pct}%`;
    }, { passive: true });

    // Close modals
    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll('.modal-overlay').forEach((ov) => {
      ov.addEventListener('click', (e) => {
        if (e.target === ov) closeModal(ov.id);
      });
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeModal('settingsModal');
        closeModal('modelModal');
        closeModal('balanceModal');
        closeModal('securityModal');
        closeModal('pinsModal');
        if (!el.novelOverlay.hidden) el.novelCloseBtn.click();
        hideHlContextMenu();
        closeSidebarMobile();
      }
    });

    // Lock screen controls
    el.lockForm.addEventListener('submit', handleUnlockSubmit);
    el.toggleLockVisBtn.addEventListener('click', () => {
      const hidden = el.lockPasswordInput.type === 'password';
      el.lockPasswordInput.type = hidden ? 'text' : 'password';
      el.toggleLockVisBtn.textContent = hidden ? 'Ẩn' : 'Hiện';
    });
    el.botCheckSlider.addEventListener('input', () => {
      const ok = Number(el.botCheckSlider.value) >= 96;
      el.botCheckStatus.textContent = ok ? 'Đã xác minh ✓' : 'Chưa đạt';
      el.botCheckStatus.classList.toggle('verified', ok);
    });

    // Security & Sync modal controls
    document.querySelectorAll('[data-sec-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchSecurityTab(btn.dataset.secTab));
    });
    el.newMasterPwInput.addEventListener('input', () => {
      if (!window.VaultCrypto) return;
      const { score, label } = window.VaultCrypto.scorePassword(el.newMasterPwInput.value);
      const colors = ['#f87171', '#f87171', '#fbbf24', '#38bdf8', '#34d399'];
      el.pwStrengthFill.style.width = `${(score / 4) * 100}%`;
      el.pwStrengthFill.style.background = colors[score];
      el.pwStrengthLabel.textContent = label;
    });
    el.autoLockSelect.addEventListener('change', () => {
      security.autoLockMinutes = Number(el.autoLockSelect.value) || 0;
      saveSecurity();
    });
    el.saveMasterPwBtn.addEventListener('click', saveMasterPassword);
    el.disableMasterPwBtn.addEventListener('click', disableMasterPassword);
    el.lockNowBtn.addEventListener('click', () => lockApp(true));

    el.saveSyncBackendBtn.addEventListener('click', () => {
      security.syncBackendUrl = el.syncBackendUrlInput.value.trim().replace(/\/+$/, '');
      security.autoSync = el.autoSyncToggle.checked;
      security.syncIncludeKey = el.syncIncludeKeyToggle.checked;
      saveSecurity();
      // Mirror backend URL into wallet proxy field too for 1-click CKEY balance sync
      if (security.syncBackendUrl && !wallet.proxyUrl) {
        wallet.proxyUrl = `${security.syncBackendUrl}/api/balance`;
        saveJSON(STORAGE_KEYS.wallet, wallet);
      }
      updateSecurityIndicators();
      el.syncStatusResult.textContent = security.syncBackendUrl
        ? 'Đã lưu URL Backend (dùng chung cho Khóa, Sync & Số dư CKEY)'
        : 'Đã xóa URL Backend';
      el.syncStatusResult.className = 'conn-result ok';
    });
    el.autoSyncToggle.addEventListener('change', () => {
      security.autoSync = el.autoSyncToggle.checked;
      saveSecurity();
    });
    el.syncIncludeKeyToggle.addEventListener('change', () => {
      security.syncIncludeKey = el.syncIncludeKeyToggle.checked;
      saveSecurity();
    });
    el.syncPushBtn.addEventListener('click', () => pushVaultToCloud(false));
    el.syncPullBtn.addEventListener('click', () => pullVaultFromCloud(false));
    el.exportVaultBtn.addEventListener('click', exportEncryptedVaultFile);
    el.importVaultBtn.addEventListener('click', () => el.importVaultInput.click());
    el.importVaultInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) importEncryptedVaultFile(file);
      e.target.value = '';
    });

    // Resize cleanup (avoid stale mobile drawer when rotating/resizing)
    window.addEventListener('resize', () => {
      if (!isMobileViewport()) {
        el.appShell.classList.remove('sidebar-open');
      }
    });

    // Balance modal controls
    el.setBalanceBtn.addEventListener('click', () => {
      // Strip Vietnamese currency units & thousands separators (e.g. "9.999đ", "100.000 VND", "50,000")
      const digits = String(el.manualBalanceInput.value || '').replace(/[^\d]/g, '');
      if (!digits) {
        showToast('Vui lòng nhập số dư hợp lệ (vd: 9.999 hoặc 50000)');
        return;
      }
      const raw = Number(digits);
      if (!Number.isFinite(raw) || raw < 0) {
        showToast('Vui lòng nhập số dư hợp lệ (>= 0)');
        return;
      }
      wallet.baseBalance = raw;
      wallet.spentSinceBase = 0;
      wallet.mode = 'manual';
      wallet.lastSyncedAt = Date.now();
      wallet.updatedAt = Date.now();
      saveJSON(STORAGE_KEYS.wallet, wallet);
      el.manualBalanceInput.value = raw.toLocaleString('vi-VN');
      updateBalanceUI();
      showToast(`Đã cập nhật số dư: ${formatVnd(raw)}`);
      scheduleAutoSyncPush(250);
    });
    el.resetUsageStatsBtn.addEventListener('click', () => {
      if (!window.confirm('Reset bộ đếm chi phí hôm nay, tổng đã tiêu và số request?')) return;
      wallet.todaySpent = 0;
      wallet.totalSpent = 0;
      wallet.spentSinceBase = 0;
      wallet.requestCount = 0;
      wallet.updatedAt = Date.now();
      saveJSON(STORAGE_KEYS.wallet, wallet);
      updateBalanceUI();
      showToast('Đã reset thống kê chi phí');
      scheduleAutoSyncPush(250);
    });
    el.saveSyncConfigBtn.addEventListener('click', () => {
      wallet.proxyUrl = el.balanceProxyUrlInput.value.trim().replace(/\/+$/, '');
      wallet.profileApiKey = el.profileApiKeyInput.value.trim();
      saveJSON(STORAGE_KEYS.wallet, wallet);
      el.syncBalanceResult.textContent = 'Đã lưu cấu hình đồng bộ';
      el.syncBalanceResult.className = 'conn-result ok';
    });
    el.syncBalanceNowBtn.addEventListener('click', syncBalanceFromProxy);

    // Settings controls
    document.querySelectorAll('[data-baseurl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.baseUrlInput.value = btn.dataset.baseurl;
      });
    });
    document.querySelectorAll('[data-prompt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.prompt;
        el.systemPromptInput.value = PROMPT_PRESETS[key] ?? '';
      });
    });
    document.querySelectorAll('[data-maxtokens]').forEach((btn) => {
      btn.addEventListener('click', () => {
        el.maxTokensInput.value = btn.dataset.maxtokens;
      });
    });
    el.toggleKeyVisBtn.addEventListener('click', () => {
      const hidden = el.apiKeyInput.type === 'password';
      el.apiKeyInput.type = hidden ? 'text' : 'password';
      el.toggleKeyVisBtn.textContent = hidden ? 'Ẩn' : 'Hiện';
    });
    el.clearKeyBtn.addEventListener('click', () => {
      el.apiKeyInput.value = '';
      showToast('Đã xóa ô API Key (nhấn Lưu để áp dụng)');
    });
    el.testConnectionBtn.addEventListener('click', testConnection);
    el.tempRange.addEventListener('input', () => {
      el.tempVal.textContent = el.tempRange.value;
    });
    el.saveSettingsBtn.addEventListener('click', saveSettingsFromModal);
    el.addCharBtn.addEventListener('click', addCharactersFromInput);
    el.charNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addCharactersFromInput();
      }
    });

    // Right-click highlight menu: works on selection OR directly on any word (no selection needed!)
    document.addEventListener('contextmenu', (e) => {
      const insideReadable = e.target.closest('.md, .pin-reader-content, .novel-page');
      if (!insideReadable) return;
      const sel = window.getSelection();
      let text = sel ? sel.toString().replace(/[\r\n]+/g, ' ').trim() : '';
      if (!text) {
        text = getWordAtPoint(e.clientX, e.clientY, insideReadable);
      }
      if (!text || text.length > 60) return;
      e.preventDefault();
      showHlContextMenu(text, e.clientX, e.clientY);
    });

    // Mobile touch selection helper (shows highlight palette cleanly above selected word)
    let touchSelTimer = null;
    document.addEventListener('selectionchange', () => {
      if (!isTouchDevice()) return;
      clearTimeout(touchSelTimer);
      touchSelTimer = setTimeout(() => {
        const sel = window.getSelection();
        const text = sel ? sel.toString().replace(/[\r\n]+/g, ' ').trim() : '';
        if (!text || text.length > 60 || !sel.rangeCount) return;
        const anchorNode = sel.anchorNode?.nodeType === 3 ? sel.anchorNode.parentElement : sel.anchorNode;
        if (!anchorNode?.closest?.('.md, .pin-reader-content')) return;
        const rect = sel.getRangeAt(0).getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;
        showHlContextMenu(text, rect.left, Math.max(12, rect.top - 122));
      }, 350);
    });

    el.hlCtxCopyBtn.addEventListener('click', () => {
      if (ctxSelectedText) copyText(ctxSelectedText);
      hideHlContextMenu();
    });
    el.hlCtxQuickApplyBtn.addEventListener('click', () => {
      if (!ctxSelectedText) return;
      const nameToApply = ctxSelectedText;
      const existing = (settings.characterHighlights || []).find(
        (c) => c.name.toLowerCase() === nameToApply.toLowerCase()
      );
      const chosen = existing ? pickRandomUnusedColor() : ctxQuickColor;
      hideHlContextMenu();
      window.getSelection()?.removeAllRanges();
      applyHighlightColorForName(nameToApply, chosen);
    });
    el.hlCtxCustomColor.addEventListener('change', () => {
      if (ctxSelectedText) {
        const nameToApply = ctxSelectedText;
        const color = el.hlCtxCustomColor.value;
        hideHlContextMenu();
        window.getSelection()?.removeAllRanges();
        applyHighlightColorForName(nameToApply, color);
      }
    });
    el.hlCtxRemoveBtn.addEventListener('click', () => {
      if (ctxSelectedText) {
        const nameToRemove = ctxSelectedText;
        hideHlContextMenu();
        window.getSelection()?.removeAllRanges();
        removeHighlightForName(nameToRemove);
      }
    });
    document.addEventListener('pointerdown', (e) => {
      if (!el.hlContextMenu.hidden && !e.target.closest('#hlContextMenu')) {
        hideHlContextMenu();
      }
    });
    el.messagesViewport.addEventListener('scroll', hideHlContextMenu, { passive: true });

    // Pins & Quick Characters modal controls
    document.querySelectorAll('[data-pins-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchPinsTab(btn.dataset.pinsTab));
    });
    el.pinsScopeChips.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pin-scope]');
      if (!btn) return;
      el.pinsScopeChips.querySelectorAll('.chip-btn').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      pinsScope = btn.dataset.pinScope;
      renderPinsList();
    });
    el.closePinReaderBtn.addEventListener('click', () => {
      el.pinReaderBox.hidden = true;
      el.pinsScopeChips.hidden = false;
      if (el.pinsTagFilterChips) el.pinsTagFilterChips.hidden = false;
      el.pinsList.hidden = false;
    });
    el.quickDialogueToggle.addEventListener('change', () => {
      settings.highlightDialogue = el.quickDialogueToggle.checked;
      saveJSON(STORAGE_KEYS.settings, settings);
      renderMessages(false);
      scheduleAutoSyncPush(600);
    });
    const addQuickChar = () => {
      const raw = (el.quickCharNameInput.value || '').trim();
      if (!raw) return;
      if (!Array.isArray(settings.characterHighlights)) settings.characterHighlights = [];
      const names = raw.split(',').map((s) => s.trim()).filter(Boolean);
      const picked = el.quickCharColorInput.value || CHAR_PALETTE[0];
      names.forEach((name, i) => {
        const clr = names.length === 1
          ? picked
          : CHAR_PALETTE[(settings.characterHighlights.length + i) % CHAR_PALETTE.length];
        const idx = settings.characterHighlights.findIndex((c) => c.name.toLowerCase() === name.toLowerCase());
        if (idx !== -1) settings.characterHighlights[idx].color = clr;
        else settings.characterHighlights.push({ name, color: clr });
      });
      el.quickCharNameInput.value = '';
      el.quickCharColorInput.value = CHAR_PALETTE[settings.characterHighlights.length % CHAR_PALETTE.length];
      saveJSON(STORAGE_KEYS.settings, settings);
      renderQuickCharsTab();
      renderMessages(false);
      scheduleAutoSyncPush(600);
    };
    el.quickAddCharBtn.addEventListener('click', addQuickChar);
    el.quickCharNameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addQuickChar();
      }
    });

    el.exportDataBtn.addEventListener('click', exportChats);
    el.importDataBtn.addEventListener('click', () => el.importFileInput.click());
    el.importFileInput.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (file) importChats(file);
      e.target.value = '';
    });
    el.clearAllChatsBtn.addEventListener('click', () => {
      if (!window.confirm('Xóa toàn bộ lịch sử trò chuyện trên thiết bị này?')) return;
      chats = [];
      activeChatId = '';
      saveJSON(STORAGE_KEYS.chats, chats);
      localStorage.removeItem(STORAGE_KEYS.activeId);
      renderChatList();
      renderMessages(true);
      showToast('Đã xóa toàn bộ lịch sử chat');
    });

    // Model modal controls
    el.modelSearchInput.addEventListener('input', renderModelList);
    el.refreshModelsBtn.addEventListener('click', () => fetchModels(true));
    el.modelFilterChips.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      el.modelFilterChips.querySelectorAll('.chip-btn').forEach((c) => c.classList.remove('active'));
      btn.classList.add('active');
      activeModelFilter = btn.dataset.filter;
      renderModelList();
    });
    el.useCustomModelBtn.addEventListener('click', () => {
      const id = el.customModelInput.value.trim();
      if (!id) return;
      settings.model = id;
      el.settingsModelInput.value = id;
      saveJSON(STORAGE_KEYS.settings, settings);
      updateStatusUI();
      renderMessages(false);
      closeModal('modelModal');
      showToast(`Đã chọn model: ${id}`);
    });
  }

  // Register Service Worker (PWA) with automatic refresh on actual SW upgrade
  function registerSW() {
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (hadController && !reloaded && !isStreaming) {
          reloaded = true;
          window.location.reload();
        }
      });
      navigator.serviceWorker.register('./sw.js').then((reg) => {
        reg.update().catch(() => {});
      }).catch(() => {});
    }
  }

  // Periodic background sync every 45s while tab is visible & idle so PC <-> Phone stay linked automatically
  setInterval(() => {
    if (
      document.visibilityState === 'visible' &&
      !isAppLocked &&
      !isStreaming &&
      !syncPushTimerId &&
      security.syncBackendUrl &&
      security.autoSync &&
      security.sessionToken &&
      activeVaultKey
    ) {
      pullVaultFromCloud(true).catch(() => {});
    }
  }, 45000);

  // Pull latest cloud chats whenever switching back to the tab on PC or Phone
  document.addEventListener('visibilitychange', () => {
    if (
      document.visibilityState === 'visible' &&
      !isAppLocked &&
      !isStreaming &&
      security.syncBackendUrl &&
      security.autoSync &&
      security.sessionToken &&
      activeVaultKey
    ) {
      pullVaultFromCloud(true).catch(() => {});
    }
  });

  // Init: restore valid per-device session if unexpired, otherwise show lock gate (never leak DOM)
  async function initApp() {
    applyTheme(settings.theme);
    bindEvents();
    startAutoLockWatcher();

    const now = Date.now();
    const hasServerSession =
      Boolean(security.syncBackendUrl) &&
      Boolean(security.sessionToken) &&
      Number(security.sessionExpiresAt) > now &&
      Boolean(security.deviceVaultKeyB64);
    const hasLocalSession =
      !security.syncBackendUrl &&
      Boolean(security.enabled) &&
      Number(security.sessionExpiresAt) > now &&
      Boolean(security.deviceVaultKeyB64);

    if (!hasLockProtection()) {
      unlockAppUI();
    } else if (hasServerSession || hasLocalSession) {
      try {
        activeVaultKey = await window.VaultCrypto.importAesKeyBase64(security.deviceVaultKeyB64);
        unlockAppUI();
        if (hasServerSession && security.autoSync) {
          pullVaultFromCloud(true).catch(() => {});
        }
      } catch {
        lockApp(true);
      }
    } else {
      lockApp(false);
    }

    registerSW();
    // Silently refresh model pricing catalog in background if cache is small or missing current model
    if (modelsList.length <= FALLBACK_MODELS.length || !findModelPricing(settings.model)) {
      fetchModels(false);
    }
  }

  initApp();
})();
