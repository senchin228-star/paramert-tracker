import {
  compressImageBlob,
  fetchImageFromDrive,
  getConnectedEmail,
  getConnectedProfile,
  getLocalImageBlob,
  getSavedClientId,
  isDriveConnected,
  loadLocalData,
  pullFromDrive,
  pushToDrive,
  restoreGoogleSession,
  saveLocalData,
  saveLocalImage,
  setSavedClientId,
  signInWithGoogle,
  signOutGoogle,
  uploadImageToDrive,
} from "./drive.js";
import { getAiSettings, parseImageWithAi, saveAiSettings } from "./ai.js";

const STATUS_LABELS = {
  solved: "✅ Решено сам",
  with_hint: "💡 С подсказкой",
  in_progress: "⏳ В процессе",
  to_review: "🔁 Разобрать позже",
};

const TASK_LABELS = {
  13: "№13 · Уравнения",
  14: "№14 · Стереометрия",
  15: "№15 · Неравенства",
  16: "№16 · Экономическая",
  17: "№17 · Планиметрия",
  18: "№18 · Параметры",
  19: "№19 · Теория чисел",
};

const TASK_META = {
  18: {
    logo: "f(x, a)",
    title: "Трекер задач с параметрами",
    subtitle: "Учёт решённых задач, дат, методов и идей · подготовка к ЕГЭ №18",
    methods: [
      "Аналитический",
      "Графический (xOa)",
      "Графический (xOy)",
      "Симметрия / инвариантность",
      "Монотонность / производная",
      "Квадратичная функция",
      "Модули",
      "Другое",
    ],
  },
  13: {
    logo: "№13",
    title: "Уравнения (№13 ЕГЭ)",
    subtitle: "Тригонометрические, показательные, логарифмические уравнения и отбор корней",
    methods: ["Тригонометрия", "Замена переменной", "ОДЗ / отбор корней", "Группировка / разложение", "Другое"],
  },
  14: {
    logo: "№14",
    title: "Стереометрия (№14 ЕГЭ)",
    subtitle: "Доказательства, сечения, углы, расстояния и объёмы в пространстве",
    methods: ["Классическая геометрия", "Координатно-векторный", "Метод объёмов", "Построение сечений", "Другое"],
  },
  15: {
    logo: "№15",
    title: "Неравенства (№15 ЕГЭ)",
    subtitle: "Логарифмические, показательные и дробно-рациональные неравенства",
    methods: [
      "Метод интервалов / рационализация",
      "Замена переменной",
      "Обобщённый метод интервалов",
      "ОДЗ / равносильные переходы",
      "Другое",
    ],
  },
  16: {
    logo: "№16",
    title: "Экономическая задача (№16 ЕГЭ)",
    subtitle: "Кредиты, вклады и задачи на оптимизацию",
    methods: ["Кредиты / аннуитет / дифф.", "Вклады / таблица платежей", "Оптимизация", "Производная / исследование функции", "Другое"],
  },
  17: {
    logo: "№17",
    title: "Планиметрия (№17 ЕГЭ)",
    subtitle: "Окружности, треугольники, четырёхугольники, доказательства и вычисления",
    methods: ["Классическая геометрия", "Подобие / площади", "Теоремы Чевы / Менелая / синусов", "Метод координат", "Другое"],
  },
  19: {
    logo: "№19",
    title: "Теория чисел (№19 ЕГЭ)",
    subtitle: "Делимость, последовательности, оценка + пример (пункты а, б, в)",
    methods: ["Теория чисел / оценка + пример", "Делимость / остатки", "Инвариант / чётность", "Прогрессии и среднее", "Другое"],
  },
};

const state = {
  db: { problems: [], streak_days: [], updated_at: "" },
  editingId: null,
  activeTask: 18,
  selectedMethods: [],
  conditionImage: "",
  solutionImages: [],
  objectUrlCache: new Map(),
};

const els = {
  logoBadge: document.getElementById("logoBadge"),
  pageTitle: document.getElementById("pageTitle"),
  pageSubtitle: document.getElementById("pageSubtitle"),
  sectionTabs: document.querySelectorAll(".section-tab"),
  profileView: document.getElementById("profileView"),
  taskWorkspace: document.getElementById("taskWorkspace"),
  profileBtn: document.getElementById("profileBtn"),
  headerAvatarImg: document.getElementById("headerAvatarImg"),
  headerAvatarFallback: document.getElementById("headerAvatarFallback"),
  googleAuthBtn: document.getElementById("googleAuthBtn"),
  driveSyncBar: document.getElementById("driveSyncBar"),
  themeToggle: document.getElementById("themeToggle"),
  importBtn: document.getElementById("importBtn"),
  importFileInput: document.getElementById("importFileInput"),
  exportBtn: document.getElementById("exportBtn"),
  photoBtn: document.getElementById("photoBtn"),
  addBtn: document.getElementById("addBtn"),
  emptyAddBtn: document.getElementById("emptyAddBtn"),
  demoBtn: document.getElementById("demoBtn"),
  statTotal: document.getElementById("statTotal"),
  statSolved: document.getElementById("statSolved"),
  statWeek: document.getElementById("statWeek"),
  statStreak: document.getElementById("statStreak"),
  methodsChips: document.getElementById("methodsChips"),
  clearMethodFilter: document.getElementById("clearMethodFilter"),
  searchInput: document.getElementById("searchInput"),
  statusFilter: document.getElementById("statusFilter"),
  methodFilter: document.getElementById("methodFilter"),
  sortSelect: document.getElementById("sortSelect"),
  problemsList: document.getElementById("problemsList"),
  emptyState: document.getElementById("emptyState"),
  modalBackdrop: document.getElementById("modalBackdrop"),
  modalTitle: document.getElementById("modalTitle"),
  closeModalBtn: document.getElementById("closeModalBtn"),
  cancelModalBtn: document.getElementById("cancelModalBtn"),
  problemForm: document.getElementById("problemForm"),
  taskNumberInput: document.getElementById("taskNumberInput"),
  titleInput: document.getElementById("titleInput"),
  solvedDateInput: document.getElementById("solvedDateInput"),
  statusInput: document.getElementById("statusInput"),
  methodPicker: document.getElementById("methodPicker"),
  difficultyInput: document.getElementById("difficultyInput"),
  sourceInput: document.getElementById("sourceInput"),
  conditionInput: document.getElementById("conditionInput"),
  conditionImgInput: document.getElementById("conditionImgInput"),
  chooseConditionImgBtn: document.getElementById("chooseConditionImgBtn"),
  conditionImgStatus: document.getElementById("conditionImgStatus"),
  removeConditionImgBtn: document.getElementById("removeConditionImgBtn"),
  conditionImgPreview: document.getElementById("conditionImgPreview"),
  answerInput: document.getElementById("answerInput"),
  answerLines: document.getElementById("answerLines"),
  addAnswerLineBtn: document.getElementById("addAnswerLineBtn"),
  notesInput: document.getElementById("notesInput"),
  linkInput: document.getElementById("linkInput"),
  formError: document.getElementById("formError"),
  photoDropzone: document.getElementById("photoDropzone"),
  photoFileInput: document.getElementById("photoFileInput"),
  choosePhotoBtn: document.getElementById("choosePhotoBtn"),
  toggleApiKeyBtn: document.getElementById("toggleApiKeyBtn"),
  apiKeyBox: document.getElementById("apiKeyBox"),
  aiProviderSelect: document.getElementById("aiProviderSelect"),
  apiKeyInput: document.getElementById("apiKeyInput"),
  customEndpointFields: document.getElementById("customEndpointFields"),
  customBaseUrlInput: document.getElementById("customBaseUrlInput"),
  customModelInput: document.getElementById("customModelInput"),
  apiKeyHint: document.getElementById("apiKeyHint"),
  saveApiKeyBtn: document.getElementById("saveApiKeyBtn"),
  dropzoneStatus: document.getElementById("dropzoneStatus"),
  solutionUploadBox: document.getElementById("solutionUploadBox"),
  solutionFileInput: document.getElementById("solutionFileInput"),
  chooseSolutionBtn: document.getElementById("chooseSolutionBtn"),
  solutionUploadStatus: document.getElementById("solutionUploadStatus"),
  solutionPreviewsGrid: document.getElementById("solutionPreviewsGrid"),
  detailModalBackdrop: document.getElementById("detailModalBackdrop"),
  detailTitle: document.getElementById("detailTitle"),
  detailStatus: document.getElementById("detailStatus"),
  detailEditBtn: document.getElementById("detailEditBtn"),
  closeDetailBtn: document.getElementById("closeDetailBtn"),
  detailMeta: document.getElementById("detailMeta"),
  detailBody: document.getElementById("detailBody"),
  googleSetupModalBackdrop: document.getElementById("googleSetupModalBackdrop"),
  closeGoogleSetupBtn: document.getElementById("closeGoogleSetupBtn"),
  cancelGoogleSetupBtn: document.getElementById("cancelGoogleSetupBtn"),
  googleClientIdInput: document.getElementById("googleClientIdInput"),
  saveGoogleClientIdBtn: document.getElementById("saveGoogleClientIdBtn"),
};

function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function formatDateRu(isoDate) {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  return parts.length === 3 ? `${parts[2]}.${parts[1]}.${parts[0]}` : isoDate;
}

function renderStars(level) {
  const n = Math.max(1, Math.min(5, Number(level) || 3));
  return "★".repeat(n) + "☆".repeat(5 - n);
}

function setSyncStatus(msg, show = true) {
  els.driveSyncBar.textContent = msg;
  els.driveSyncBar.classList.toggle("hidden", !show || !msg);
}

function updateDriveButton() {
  const profile = getConnectedProfile();
  if (profile.avatar && isDriveConnected()) {
    els.headerAvatarImg.src = profile.avatar;
    els.headerAvatarImg.classList.remove("hidden");
    els.headerAvatarFallback.classList.add("hidden");
  } else {
    els.headerAvatarImg.src = "";
    els.headerAvatarImg.classList.add("hidden");
    els.headerAvatarFallback.classList.remove("hidden");
  }

  if (isDriveConnected()) {
    const email = getConnectedEmail();
    els.googleAuthBtn.textContent = email ? `☁️ ${email}` : "☁️ Google Drive подключён";
    els.googleAuthBtn.classList.add("connected");
  } else {
    els.googleAuthBtn.textContent = "☁️ Войти через Google";
    els.googleAuthBtn.classList.remove("connected");
  }
}

async function resolveImageSrc(ref) {
  if (!ref) return "";
  if (ref.startsWith("data:") || ref.startsWith("http://") || ref.startsWith("https://")) {
    return ref;
  }
  if (state.objectUrlCache.has(ref)) {
    return state.objectUrlCache.get(ref);
  }
  let blob = await getLocalImageBlob(ref);
  if (!blob && ref.startsWith("gdrive:") && isDriveConnected()) {
    try {
      blob = await fetchImageFromDrive(ref.slice("gdrive:".length));
      if (blob) await saveLocalImage(ref, blob);
    } catch {
      return "";
    }
  }
  if (!blob) return "";
  const url = URL.createObjectURL(blob);
  state.objectUrlCache.set(ref, url);
  return url;
}

async function persistDb(syncDrive = true) {
  state.db.updated_at = new Date().toISOString();
  await saveLocalData(state.db);
  if (syncDrive && isDriveConnected()) {
    try {
      setSyncStatus("☁️ Синхронизирую с Google Drive...");
      await uploadPendingLocalImages();
      await pushToDrive(state.db);
      setSyncStatus(`☁️ Сохранено в Google Drive (${new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })})`);
    } catch (err) {
      setSyncStatus(`⚠️ Ошибка синхронизации: ${err.message}`);
    }
  }
}

async function uploadPendingLocalImages() {
  if (!isDriveConnected()) return;
  for (const p of state.db.problems) {
    const imgs = Array.isArray(p.solution_images) ? p.solution_images : [];
    let changed = false;
    for (let i = 0; i < imgs.length; i++) {
      if (imgs[i].startsWith("local:")) {
        const blob = await getLocalImageBlob(imgs[i]);
        if (blob) {
          const driveId = await uploadImageToDrive(`${imgs[i].slice(6)}.jpg`, blob);
          const newRef = `gdrive:${driveId}`;
          await saveLocalImage(newRef, blob);
          imgs[i] = newRef;
          changed = true;
        }
      }
    }
    if (changed) p.solution_images = imgs;
    if (p.condition_image && p.condition_image.startsWith("local:")) {
      const blob = await getLocalImageBlob(p.condition_image);
      if (blob) {
        const driveId = await uploadImageToDrive(`cond_${p.condition_image.slice(6)}.jpg`, blob);
        const newRef = `gdrive:${driveId}`;
        await saveLocalImage(newRef, blob);
        p.condition_image = newRef;
      }
    }
  }
}

function mergeDatabases(localDb, remoteDb) {
  if (!remoteDb) return localDb;
  const byId = new Map();
  for (const p of remoteDb.problems || []) byId.set(String(p.id), p);
  for (const p of localDb.problems || []) {
    const existing = byId.get(String(p.id));
    if (!existing || String(p.updated_at || "") > String(existing.updated_at || "")) {
      byId.set(String(p.id), p);
    }
  }
  const streakSet = new Set([...(remoteDb.streak_days || []), ...(localDb.streak_days || [])]);
  return {
    problems: Array.from(byId.values()),
    streak_days: Array.from(streakSet),
    updated_at: new Date().toISOString(),
  };
}

async function handleGoogleAuthClick() {
  if (isDriveConnected()) {
    if (confirm("Отключить синхронизацию с Google Drive?")) {
      signOutGoogle();
      updateDriveButton();
      setSyncStatus("", false);
    }
    return;
  }

  const clientId = getSavedClientId();
  if (!clientId) {
    els.googleClientIdInput.value = "";
    els.googleSetupModalBackdrop.classList.remove("hidden");
    return;
  }

  try {
    setSyncStatus("☁️ Вход в Google...");
    await signInWithGoogle(clientId);
    updateDriveButton();
    setSyncStatus("☁️ Загружаю задачи из Google Drive...");
    const remote = await pullFromDrive();
    state.db = mergeDatabases(state.db, remote);
    await uploadPendingLocalImages();
    await saveLocalData(state.db);
    await pushToDrive(state.db);
    setSyncStatus("☁️ Синхронизировано с Google Drive");
    renderAll();
  } catch (err) {
    setSyncStatus(`⚠️ ${err.message}`);
    alert(err.message);
  }
}

function initTheme() {
  const saved = localStorage.getItem("param_tracker_theme") || "dark";
  document.documentElement.setAttribute("data-theme", saved);
  els.themeToggle.textContent = saved === "light" ? "🌙 Тёмная" : "☀️ Светлая";
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("param_tracker_theme", next);
  els.themeToggle.textContent = next === "light" ? "🌙 Тёмная" : "☀️ Светлая";
}

function getMethodsForTask(taskNum) {
  return TASK_META[Number(taskNum)]?.methods || TASK_META[18].methods;
}

function populateMethodSelect(selectEl, methods, includeAllOption = false) {
  const current = selectEl.value;
  selectEl.innerHTML = "";
  if (includeAllOption) {
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Все методы";
    selectEl.appendChild(opt);
  }
  for (const m of methods) {
    const opt = document.createElement("option");
    opt.value = m;
    opt.textContent = m;
    selectEl.appendChild(opt);
  }
  selectEl.value = methods.includes(current) ? current : includeAllOption ? "" : methods[0];
}

function switchTask(taskOrProfile) {
  if (taskOrProfile === "profile") {
    state.activeTask = "profile";
    els.sectionTabs.forEach((tab) => tab.classList.remove("active"));
    els.profileBtn.classList.add("active");
    els.logoBadge.textContent = "👤";
    els.pageTitle.textContent = "Профиль ученика";
    els.pageSubtitle.textContent = "Общий прогресс по всем заданиям 2 части, серия дней и график активности";
    els.taskWorkspace.classList.add("hidden");
    els.profileView.classList.remove("hidden");
    renderProfileView();
    return;
  }

  const num = Number(taskOrProfile) || 18;
  state.activeTask = num;
  els.methodFilter.value = "";
  els.profileBtn.classList.remove("active");
  els.sectionTabs.forEach((tab) => tab.classList.toggle("active", Number(tab.dataset.task) === num));

  els.profileView.classList.add("hidden");
  els.taskWorkspace.classList.remove("hidden");

  const meta = TASK_META[num] || TASK_META[18];
  els.logoBadge.textContent = meta.logo;
  els.pageTitle.textContent = meta.title;
  els.pageSubtitle.textContent = meta.subtitle;
  populateMethodSelect(els.methodFilter, meta.methods, true);
  renderAll();
}

function computeStatsForTask(taskNum) {
  const rows = state.db.problems.filter((p) => Number(p.task_number || 18) === taskNum);
  const byMethod = {};
  const solvedDates = new Set(state.db.streak_days || []);
  let solvedCount = 0;
  let last7 = 0;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekAgo = new Date(today.getTime() - 6 * 86400000);

  for (const p of rows) {
    if (p.status === "solved") solvedCount++;
    const methods = Array.isArray(p.methods) && p.methods.length ? p.methods : ["Другое"];
    for (const m of methods) byMethod[m] = (byMethod[m] || 0) + 1;

    if ((p.status === "solved" || p.status === "with_hint") && p.solved_date) {
      solvedDates.add(p.solved_date);
      const d = new Date(p.solved_date + "T00:00:00");
      if (!isNaN(d) && d >= weekAgo && d <= today) last7++;
    }
  }

  let streak = 0;
  let check = new Date(today);
  const fmt = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };
  if (!solvedDates.has(fmt(check))) {
    check.setDate(check.getDate() - 1);
  }
  while (solvedDates.has(fmt(check))) {
    streak++;
    check.setDate(check.getDate() - 1);
  }

  return { total: rows.length, solvedCount, last7, streak, byMethod };
}

function getFilteredProblems() {
  const q = els.searchInput.value.trim().toLowerCase();
  const status = els.statusFilter.value;
  const method = els.methodFilter.value;
  const sort = els.sortSelect.value;

  let list = state.db.problems.filter((p) => Number(p.task_number || 18) === state.activeTask);
  if (status) list = list.filter((p) => p.status === status);
  if (method) list = list.filter((p) => (p.methods || []).includes(method));
  if (q) {
    list = list.filter((p) =>
      [p.title, p.source, ...(p.methods || []), p.condition, p.answer, p.notes]
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }

  list.sort((a, b) => {
    if (sort === "date_asc") return String(a.solved_date).localeCompare(String(b.solved_date));
    if (sort === "diff_desc") return (b.difficulty || 3) - (a.difficulty || 3);
    if (sort === "diff_asc") return (a.difficulty || 3) - (b.difficulty || 3);
    return String(b.solved_date).localeCompare(String(a.solved_date));
  });
  return list;
}

function renderAll() {
  if (state.activeTask === "profile") {
    renderProfileView();
    return;
  }
  const stats = computeStatsForTask(state.activeTask);
  els.statTotal.textContent = stats.total;
  els.statSolved.textContent = stats.solvedCount;
  els.statWeek.textContent = stats.last7;
  els.statStreak.textContent = `${stats.streak} дн.`;

  renderMethods(stats.byMethod);
  renderProblems(stats.total, getFilteredProblems());
}

function renderProfileView() {
  const allProblems = state.db.problems || [];
  const profile = getConnectedProfile();
  const displayName = profile.name || "Ученик ЕГЭ";
  const displayHandle = profile.email || "Локальный профиль (войди через Google для синхронизации)";

  // Подсчёт активности по датам (за последний год)
  const countsByDate = new Map();
  const activeDates = new Set(state.db.streak_days || []);
  for (const d of activeDates) {
    countsByDate.set(d, (countsByDate.get(d) || 0) + 1);
  }
  let totalSolvedAll = 0;
  let hasPhotoCount = 0;
  const uniqueMethods = new Set();
  for (const p of allProblems) {
    if (p.status === "solved" || p.status === "with_hint") {
      totalSolvedAll++;
      if (p.solved_date) {
        activeDates.add(p.solved_date);
        countsByDate.set(p.solved_date, (countsByDate.get(p.solved_date) || 0) + 1);
      }
    }
    if ((p.solution_images || []).length > 0) hasPhotoCount++;
    for (const m of p.methods || []) uniqueMethods.add(m);
  }

  const fmtDate = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  // Текущий стрик
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  let currentStreak = 0;
  let chk = new Date(today);
  if (!activeDates.has(fmtDate(chk))) chk.setDate(chk.getDate() - 1);
  while (activeDates.has(fmtDate(chk))) {
    currentStreak++;
    chk.setDate(chk.getDate() - 1);
  }

  // Лучший стрик
  const sortedDates = Array.from(activeDates).sort();
  let bestStreak = 0;
  let run = 0;
  let prevTime = null;
  for (const ds of sortedDates) {
    const t = new Date(ds + "T00:00:00").getTime();
    if (prevTime !== null && Math.round((t - prevTime) / 86400000) === 1) {
      run++;
    } else {
      run = 1;
    }
    if (run > bestStreak) bestStreak = run;
    prevTime = t;
  }

  const achievements = [
    { icon: "🚀", label: "Первая задача", unlocked: allProblems.length >= 1 },
    { icon: "🔥", label: "Стрик 7 дней", unlocked: bestStreak >= 7 },
    { icon: "📐", label: "5 параметров", unlocked: allProblems.filter((p) => Number(p.task_number) === 18).length >= 5 },
    { icon: "🏆", label: "10+ задач 2 части", unlocked: allProblems.length >= 10 },
    { icon: "🧭", label: "3+ метода", unlocked: uniqueMethods.size >= 3 },
    { icon: "📸", label: "Фото тетради", unlocked: hasPhotoCount >= 1 },
  ];

  // Построение 53-недельной сетки как на GitHub
  const startSunday = new Date(today);
  startSunday.setDate(today.getDate() - 52 * 7 - today.getDay());
  const monthNames = ["Янв", "Фев", "Мар", "Апр", "Май", "Июн", "Июл", "Авг", "Сен", "Окт", "Ноя", "Дек"];
  const cells = [];
  const monthLabels = [];
  let lastMonth = -1;
  let totalLastYear = 0;

  for (let w = 0; w < 53; w++) {
    const weekStart = new Date(startSunday);
    weekStart.setDate(startSunday.getDate() + w * 7);
    const m = weekStart.getMonth();
    if (m !== lastMonth) {
      monthLabels.push(monthNames[m]);
      lastMonth = m;
    } else {
      monthLabels.push("");
    }
    for (let d = 0; d < 7; d++) {
      const cur = new Date(weekStart);
      cur.setDate(weekStart.getDate() + d);
      const iso = fmtDate(cur);
      const count = cur <= today ? countsByDate.get(iso) || 0 : -1;
      if (count > 0) totalLastYear += count;
      const level = count <= 0 ? 0 : count === 1 ? 1 : count === 2 ? 2 : count === 3 ? 3 : 4;
      cells.push({ iso, count, level });
    }
  }

  const taskOrder = [18, 13, 14, 15, 16, 17, 19];

  els.profileView.innerHTML = "";
  const layout = document.createElement("div");
  layout.className = "profile-layout";

  // Sidebar
  const sidebar = document.createElement("aside");
  sidebar.className = "profile-sidebar";

  if (profile.avatar) {
    const img = document.createElement("img");
    img.className = "profile-avatar";
    img.src = profile.avatar;
    img.alt = displayName;
    sidebar.appendChild(img);
  } else {
    const mono = document.createElement("div");
    mono.className = "profile-avatar";
    mono.textContent = displayName.slice(0, 1).toUpperCase();
    sidebar.appendChild(mono);
  }

  const nameBlock = document.createElement("div");
  const h2 = document.createElement("h2");
  h2.className = "profile-name";
  h2.textContent = displayName;
  const handle = document.createElement("p");
  handle.className = "profile-handle";
  handle.textContent = displayHandle;
  nameBlock.append(h2, handle);
  sidebar.appendChild(nameBlock);

  const statsBlock = document.createElement("div");
  statsBlock.className = "profile-divider";
  statsBlock.innerHTML = `
    <div class="profile-section-title">Сводка</div>
    <div style="display:flex; flex-direction:column; gap:6px; font-size:13.5px;">
      <div>✅ Решено задач: <strong>${totalSolvedAll}</strong> (всего ${allProblems.length})</div>
      <div>🔥 Текущая серия: <strong>${currentStreak} дн.</strong></div>
      <div>🏅 Лучшая серия: <strong>${bestStreak} дн.</strong></div>
    </div>
  `;
  sidebar.appendChild(statsBlock);

  const achBlock = document.createElement("div");
  achBlock.className = "profile-divider";
  const achTitle = document.createElement("div");
  achTitle.className = "profile-section-title";
  achTitle.textContent = "Достижения";
  const achGrid = document.createElement("div");
  achGrid.className = "achievements-grid";
  for (const a of achievements) {
    const b = document.createElement("span");
    b.className = "achievement-badge " + (a.unlocked ? "unlocked" : "locked");
    b.textContent = `${a.icon} ${a.label}`;
    achGrid.appendChild(b);
  }
  achBlock.append(achTitle, achGrid);
  sidebar.appendChild(achBlock);

  // Main column
  const main = document.createElement("div");
  main.className = "profile-main";

  const pinnedTitle = document.createElement("div");
  pinnedTitle.className = "profile-section-title";
  pinnedTitle.textContent = "Прогресс по заданиям 2 части";
  main.appendChild(pinnedTitle);

  const pinnedGrid = document.createElement("div");
  pinnedGrid.className = "pinned-grid";
  for (const tNum of taskOrder) {
    const meta = TASK_META[tNum];
    const list = allProblems.filter((p) => Number(p.task_number || 18) === tNum);
    const solved = list.filter((p) => p.status === "solved").length;

    const card = document.createElement("div");
    card.className = "pinned-card";
    card.addEventListener("click", () => switchTask(tNum));
    card.innerHTML = `
      <div class="pinned-top">
        <span class="pinned-title">${TASK_LABELS[tNum]}</span>
        <span class="pinned-tag">ЕГЭ №${tNum}</span>
      </div>
      <div class="pinned-desc">${meta.subtitle}</div>
      <div class="pinned-stats">
        <span>📚 Всего: <strong>${list.length}</strong></span>
        <span>✅ Решено сам: <strong>${solved}</strong></span>
      </div>
    `;
    pinnedGrid.appendChild(card);
  }
  main.appendChild(pinnedGrid);

  // Contribution graph
  const contribBox = document.createElement("div");
  contribBox.className = "contrib-box";
  const cHeader = document.createElement("div");
  cHeader.className = "contrib-header";
  cHeader.innerHTML = `<h3>${totalLastYear} активностей за последний год</h3>`;

  const cScroll = document.createElement("div");
  cScroll.className = "contrib-scroll";

  const monthsRow = document.createElement("div");
  monthsRow.className = "contrib-months";
  for (const ml of monthLabels) {
    const sp = document.createElement("span");
    sp.textContent = ml;
    monthsRow.appendChild(sp);
  }

  const cBody = document.createElement("div");
  cBody.className = "contrib-body";

  const daysLabels = document.createElement("div");
  daysLabels.className = "contrib-days-labels";
  ["", "Пн", "", "Ср", "", "Пт", ""].forEach((lbl) => {
    const sp = document.createElement("span");
    sp.textContent = lbl;
    daysLabels.appendChild(sp);
  });

  const problemsByDate = new Map();
  for (const p of allProblems) {
    const d = p.solved_date || (p.created_at ? String(p.created_at).slice(0, 10) : "");
    if (!d) continue;
    if (!problemsByDate.has(d)) problemsByDate.set(d, []);
    problemsByDate.get(d).push(p);
  }

  let tooltip = document.getElementById("contribTooltip");
  if (!tooltip) {
    tooltip = document.createElement("div");
    tooltip.id = "contribTooltip";
    tooltip.className = "contrib-tooltip hidden";
    document.body.appendChild(tooltip);
  }

  const pluralTasks = (n) => {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return `${n} задача`;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} задачи`;
    return `${n} задач`;
  };

  const dayPanel = document.createElement("div");
  dayPanel.className = "contrib-day-panel hidden";

  function showDayProblems(iso, clickedEl) {
    grid.querySelectorAll(".contrib-cell.selected").forEach((c) => c.classList.remove("selected"));
    if (clickedEl) clickedEl.classList.add("selected");

    const dayProblems = problemsByDate.get(iso) || [];
    dayPanel.innerHTML = "";
    dayPanel.classList.remove("hidden");

    const header = document.createElement("div");
    header.className = "contrib-day-header";
    const h3 = document.createElement("h3");
    h3.textContent = `Задачи за ${formatDateRu(iso)} (${dayProblems.length})`;
    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "icon-btn";
    closeBtn.textContent = "✕";
    closeBtn.addEventListener("click", () => {
      dayPanel.classList.add("hidden");
      grid.querySelectorAll(".contrib-cell.selected").forEach((c) => c.classList.remove("selected"));
    });
    header.append(h3, closeBtn);
    dayPanel.appendChild(header);

    if (dayProblems.length === 0) {
      const info = document.createElement("div");
      info.style.color = "var(--text-muted)";
      info.style.fontSize = "14px";
      info.textContent = (state.db.streak_days || []).includes(iso)
        ? "В этот день была продлена серия (заморозка стрика без добавления задачи)."
        : "За этот день нет добавленных задач.";
      dayPanel.appendChild(info);
      return;
    }

    const listWrap = document.createElement("div");
    listWrap.className = "problems-list";
    for (const p of dayProblems) {
      const card = document.createElement("article");
      card.className = "problem-card";
      card.addEventListener("click", (e) => {
        if (e.target.closest("button, a")) return;
        openDetailModal(p);
      });

      const top = document.createElement("div");
      top.className = "card-top";
      const titleRow = document.createElement("div");
      titleRow.className = "card-title-row";

      const numBadge = document.createElement("span");
      numBadge.className = "task-num-badge";
      numBadge.textContent = TASK_LABELS[p.task_number] || `№${p.task_number || 18}`;

      const title = document.createElement("h3");
      title.className = "card-title";
      title.textContent = p.title;

      const statusBadge = document.createElement("span");
      statusBadge.className = `status-badge status-${p.status}`;
      statusBadge.textContent = STATUS_LABELS[p.status] || p.status;
      titleRow.append(numBadge, title, statusBadge);

      const jumpBtn = document.createElement("button");
      jumpBtn.type = "button";
      jumpBtn.className = "btn btn-ghost btn-sm";
      jumpBtn.textContent = `В раздел №${p.task_number || 18} →`;
      jumpBtn.addEventListener("click", () => switchTask(Number(p.task_number || 18)));

      top.append(titleRow, jumpBtn);

      const meta = document.createElement("div");
      meta.className = "card-meta";
      for (const m of p.methods || ["Другое"]) {
        const pill = document.createElement("span");
        pill.className = "meta-item meta-method-pill";
        pill.textContent = `🧭 ${m}`;
        meta.appendChild(pill);
      }
      if ((p.solution_images || []).length > 0) {
        const photoItem = document.createElement("span");
        photoItem.className = "meta-item has-photo-badge";
        photoItem.textContent = `🖼️ Фото решения (${p.solution_images.length})`;
        meta.appendChild(photoItem);
      }
      card.append(top, meta);
      if (p.answer) {
        const body = document.createElement("div");
        body.className = "card-body";
        body.appendChild(createTextBlock("Ответ", p.answer, "answer"));
        card.appendChild(body);
      }
      listWrap.appendChild(card);
    }
    dayPanel.appendChild(listWrap);

    if (typeof window.renderMathInElement === "function") {
      window.renderMathInElement(dayPanel, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false },
          { left: "\\[", right: "\\]", display: true },
        ],
        throwOnError: false,
      });
    }
    dayPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  const grid = document.createElement("div");
  grid.className = "contrib-grid";
  for (const cell of cells) {
    const el = document.createElement("div");
    el.className = "contrib-cell";
    if (cell.count < 0) {
      el.style.opacity = "0";
    } else {
      const dayCount = (problemsByDate.get(cell.iso) || []).length;
      const shownCount = dayCount > 0 ? dayCount : cell.count;
      el.dataset.level = String(cell.level);
      if (shownCount > 0) el.dataset.clickable = "true";

      el.addEventListener("mouseenter", (e) => {
        tooltip.textContent =
          dayCount > 0
            ? `${formatDateRu(cell.iso)} — ${pluralTasks(dayCount)} (нажми, чтобы открыть)`
            : cell.count > 0
              ? `${formatDateRu(cell.iso)} — стрик продлён`
              : `${formatDateRu(cell.iso)} — нет задач`;
        tooltip.classList.remove("hidden");
        tooltip.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 12)}px`;
        tooltip.style.top = `${e.clientY - 36}px`;
      });
      el.addEventListener("mousemove", (e) => {
        tooltip.style.left = `${Math.min(window.innerWidth - 260, e.clientX + 12)}px`;
        tooltip.style.top = `${e.clientY - 36}px`;
      });
      el.addEventListener("mouseleave", () => {
        tooltip.classList.add("hidden");
      });
      el.addEventListener("click", () => showDayProblems(cell.iso, el));
    }
    grid.appendChild(el);
  }

  cBody.append(daysLabels, grid);
  cScroll.append(monthsRow, cBody);

  const legend = document.createElement("div");
  legend.className = "contrib-legend";
  legend.innerHTML = `
    <span>Наведи на квадратик или нажми, чтобы открыть задачи за этот день</span>
    <span class="contrib-legend-scale">
      Меньше
      <span class="contrib-cell" data-level="0"></span>
      <span class="contrib-cell" data-level="1"></span>
      <span class="contrib-cell" data-level="2"></span>
      <span class="contrib-cell" data-level="3"></span>
      <span class="contrib-cell" data-level="4"></span>
      Больше
    </span>
  `;

  contribBox.append(cHeader, cScroll, legend);
  main.append(contribBox, dayPanel);

  layout.append(sidebar, main);
  els.profileView.appendChild(layout);
  requestAnimationFrame(() => {
    cScroll.scrollLeft = cScroll.scrollWidth;
  });
}

function renderMethods(byMethod) {
  const entries = Object.entries(byMethod).sort((a, b) => b[1] - a[1]);
  const activeMethod = els.methodFilter.value;
  els.clearMethodFilter.classList.toggle("hidden", !activeMethod);
  els.methodsChips.innerHTML = "";

  if (entries.length === 0) {
    const muted = document.createElement("span");
    muted.style.color = "var(--text-muted)";
    muted.style.fontSize = "13px";
    muted.textContent = "Статистика по методам появится после добавления первой задачи.";
    els.methodsChips.appendChild(muted);
    return;
  }

  for (const [method, count] of entries) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "method-chip" + (activeMethod === method ? " active" : "");
    chip.addEventListener("click", () => {
      els.methodFilter.value = activeMethod === method ? "" : method;
      renderAll();
    });
    const nameSpan = document.createElement("span");
    nameSpan.textContent = method;
    const countSpan = document.createElement("span");
    countSpan.className = "method-count";
    countSpan.textContent = count;
    chip.append(nameSpan, countSpan);
    els.methodsChips.appendChild(chip);
  }
}

function createTextBlock(label, text, kind = "notes") {
  const block = document.createElement("div");
  block.className = "card-block" + (kind === "condition" ? " block-condition" : kind === "answer" ? " block-answer" : "");
  const lbl = document.createElement("span");
  lbl.className = "card-block-label";
  lbl.textContent = label;
  const content = document.createElement("div");
  let prepared = String(text || "").replace(/\\frac\b/g, "\\dfrac");

  if (kind === "answer") {
    content.className = "answer-text";
    const latexRegex = /\\(in|cup|cap|frac|dfrac|sqrt|pi|le|ge|ne|infty|pm|cdot|left|right|mathbb|text|operatorname|sin|cos|log)\b|[^{]\^|_{/;
    prepared = prepared
      .split("\n")
      .map((line) => {
        const trimmed = line.trim();
        if (!trimmed) return "";
        const hasDelimiters = /\$|\\\(|\\\[/.test(trimmed);
        return !hasDelimiters && latexRegex.test(trimmed) ? `$${trimmed}$` : line;
      })
      .join("\n");
  }
  content.textContent = prepared;
  block.append(lbl, content);
  return block;
}

function renderProblems(totalInTask, problems) {
  els.problemsList.innerHTML = "";
  if (totalInTask === 0) {
    els.emptyState.classList.remove("hidden");
    return;
  }
  els.emptyState.classList.add("hidden");

  if (problems.length === 0) {
    const noMatch = document.createElement("div");
    noMatch.className = "empty-state";
    noMatch.innerHTML = `<div class="empty-icon">🔍</div><h2>Ничего не найдено</h2><p>Попробуйте изменить строку поиска или сбросить фильтры.</p>`;
    els.problemsList.appendChild(noMatch);
    return;
  }

  for (const p of problems) {
    const card = document.createElement("article");
    card.className = "problem-card";

    const top = document.createElement("div");
    top.className = "card-top";
    const titleRow = document.createElement("div");
    titleRow.className = "card-title-row";

    const title = document.createElement("h3");
    title.className = "card-title";
    title.textContent = p.title;
    const badge = document.createElement("span");
    badge.className = `status-badge status-${p.status}`;
    badge.textContent = STATUS_LABELS[p.status] || p.status;
    titleRow.append(title, badge);

    const actions = document.createElement("div");
    actions.className = "card-actions";
    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "btn btn-ghost btn-sm";
    editBtn.textContent = "✏️ Изменить";
    editBtn.addEventListener("click", () => openModal(p));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-danger btn-sm";
    delBtn.textContent = "Удалить";
    delBtn.addEventListener("click", () => deleteProblem(p));
    actions.append(editBtn, delBtn);
    top.append(titleRow, actions);

    const meta = document.createElement("div");
    meta.className = "card-meta";
    const dateItem = document.createElement("span");
    dateItem.className = "meta-item";
    dateItem.textContent = `📅 ${formatDateRu(p.solved_date)}`;
    meta.appendChild(dateItem);

    for (const m of p.methods || ["Другое"]) {
      const pill = document.createElement("span");
      pill.className = "meta-item meta-method-pill";
      pill.textContent = `🧭 ${m}`;
      meta.appendChild(pill);
    }

    if (p.source) {
      const sItem = document.createElement("span");
      sItem.className = "meta-item";
      sItem.textContent = `📚 ${p.source}`;
      meta.appendChild(sItem);
    }

    const diffItem = document.createElement("span");
    diffItem.className = "meta-item";
    const stars = document.createElement("span");
    stars.className = "stars";
    stars.textContent = renderStars(p.difficulty);
    diffItem.appendChild(stars);
    meta.appendChild(diffItem);

    const imgs = p.solution_images || [];
    if (imgs.length > 0) {
      const photoItem = document.createElement("span");
      photoItem.className = "meta-item has-photo-badge";
      photoItem.textContent = imgs.length > 1 ? `🖼️ Фото решения (${imgs.length})` : "🖼️ Фото решения";
      meta.appendChild(photoItem);
    }

    card.addEventListener("click", (e) => {
      if (e.target.closest("button, a")) return;
      openDetailModal(p);
    });

    card.append(top, meta);
    if (p.condition || p.condition_image || p.answer || p.notes || p.link) {
      const body = document.createElement("div");
      body.className = "card-body";
      if (p.condition || p.condition_image) {
        body.appendChild(createConditionBlock(p));
      }
      if (p.answer) body.appendChild(createTextBlock("Ответ", p.answer, "answer"));
      if (p.notes) body.appendChild(createTextBlock("Идея решения и заметки", p.notes, "notes"));
      if (p.link) {
        const link = document.createElement("a");
        link.className = "card-link";
        link.href = p.link;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "🔗 Открыть источник задачи";
        body.appendChild(link);
      }
      card.appendChild(body);
    }

    els.problemsList.appendChild(card);
  }

  if (typeof window.renderMathInElement === "function") {
    window.renderMathInElement(els.problemsList, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false },
        { left: "\\[", right: "\\]", display: true },
      ],
      throwOnError: false,
    });
  }
}

function renderMethodPicker(taskNum, selectedList) {
  const baseMethods = getMethodsForTask(taskNum);
  const allMethods = [...baseMethods];
  for (const m of selectedList) {
    if (m && !allMethods.includes(m)) allMethods.push(m);
  }
  state.selectedMethods = [...selectedList];
  els.methodPicker.innerHTML = "";
  for (const m of allMethods) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "method-pick-btn" + (state.selectedMethods.includes(m) ? " active" : "");
    btn.textContent = m;
    btn.addEventListener("click", () => {
      if (state.selectedMethods.includes(m)) {
        state.selectedMethods = state.selectedMethods.filter((x) => x !== m);
      } else {
        state.selectedMethods.push(m);
      }
      btn.classList.toggle("active", state.selectedMethods.includes(m));
    });
    els.methodPicker.appendChild(btn);
  }
}

function toMathLiveValue(raw) {
  if (!raw) return "";
  const s = String(raw).trim();
  if (/\$|\\\(|\\\[/.test(s)) {
    const parts = s.split(/(\$\$[\s\S]*?\$\$|\$[^$]*?\$|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/g);
    return parts
      .map((part) => {
        if (!part) return "";
        if (part.startsWith("$$") && part.endsWith("$$")) return part.slice(2, -2);
        if (part.startsWith("$") && part.endsWith("$")) return part.slice(1, -1);
        if (part.startsWith("\\(") && part.endsWith("\\)")) return part.slice(2, -2);
        if (part.startsWith("\\[") && part.endsWith("\\]")) return part.slice(2, -2);
        return `\\text{${part.replace(/\n/g, " ")}}`;
      })
      .join(" ");
  }
  return s;
}

function updateRemoveLineButtons() {
  const rows = els.answerLines.querySelectorAll(".answer-line-row");
  rows.forEach((row) => {
    const btn = row.querySelector(".remove-line-btn");
    if (btn) btn.classList.toggle("hidden", rows.length <= 1);
  });
}

function addAnswerLine(initialLatex = "", focusIt = false, afterRow = null) {
  const row = document.createElement("div");
  row.className = "answer-line-row";

  const mf = document.createElement("math-field");
  mf.className = "math-field-box";
  mf.setAttribute("math-virtual-keyboard-policy", "auto");
  if (initialLatex) mf.value = initialLatex;

  mf.addEventListener("focus", () => {
    if (window.mathVirtualKeyboard) window.mathVirtualKeyboard.show();
  });

  mf.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      addAnswerLine("", true, row);
      return;
    }
    if (e.key === "Backspace") {
      const val = (typeof mf.getValue === "function" ? mf.getValue("latex") : mf.value || "").trim();
      const rows = [...els.answerLines.querySelectorAll(".answer-line-row")];
      if (!val && rows.length > 1) {
        e.preventDefault();
        const idx = rows.indexOf(row);
        const prevRow = rows[idx - 1] || rows[idx + 1];
        row.remove();
        updateRemoveLineButtons();
        prevRow?.querySelector("math-field")?.focus();
      }
    }
  });

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "icon-btn remove-line-btn";
  removeBtn.title = "Удалить строку";
  removeBtn.textContent = "✕";
  removeBtn.addEventListener("click", () => {
    row.remove();
    updateRemoveLineButtons();
  });

  row.append(mf, removeBtn);
  if (afterRow && afterRow.parentNode === els.answerLines) afterRow.after(row);
  else els.answerLines.appendChild(row);
  updateRemoveLineButtons();
  if (focusIt) requestAnimationFrame(() => mf.focus());
  return mf;
}

function getAnswerValue() {
  const fields = [...els.answerLines.querySelectorAll("math-field")];
  if (fields.length > 0) {
    return fields
      .map((mf) => (typeof mf.getValue === "function" ? mf.getValue("latex") : mf.value || "").trim())
      .filter(Boolean)
      .join("\n");
  }
  return els.answerInput.value.trim();
}

function setAnswerValue(raw) {
  els.answerLines.innerHTML = "";
  const text = String(raw || "").trim();
  if (!text) {
    addAnswerLine("", false);
    return;
  }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) addAnswerLine("", false);
  else lines.forEach((line) => addAnswerLine(toMathLiveValue(line), false));
}

function createConditionBlock(p) {
  const block = createTextBlock("Условие", p.condition || "", "condition");
  if (p.condition_image) {
    const img = document.createElement("img");
    img.className = "condition-card-img hidden";
    img.alt = "Условие задачи";
    resolveImageSrc(p.condition_image).then((src) => {
      if (src) {
        img.src = src;
        img.classList.remove("hidden");
      }
    });
    block.appendChild(img);
  }
  return block;
}

async function setConditionImagePreview(ref) {
  state.conditionImage = ref || "";
  if (state.conditionImage) {
    const src = await resolveImageSrc(state.conditionImage);
    els.conditionImgPreview.src = src;
    els.conditionImgPreview.classList.remove("hidden");
    els.removeConditionImgBtn.classList.remove("hidden");
    els.conditionImgStatus.textContent = "Картинка условия прикреплена";
  } else {
    els.conditionImgPreview.src = "";
    els.conditionImgPreview.classList.add("hidden");
    els.removeConditionImgBtn.classList.add("hidden");
    els.conditionImgStatus.textContent = "Если лень переписывать или есть чертёж";
  }
}

async function setSolutionPreviews(refs) {
  state.solutionImages = Array.isArray(refs) ? refs.filter(Boolean) : [];
  els.solutionPreviewsGrid.innerHTML = "";
  if (state.solutionImages.length === 0) {
    els.solutionPreviewsGrid.classList.add("hidden");
    els.solutionUploadStatus.textContent = "Фото автоматически сожмутся и сохранятся в твой Google Drive";
    return;
  }
  els.solutionPreviewsGrid.classList.remove("hidden");
  els.solutionUploadStatus.textContent = `Прикреплено фото: ${state.solutionImages.length}`;

  for (let idx = 0; idx < state.solutionImages.length; idx++) {
    const ref = state.solutionImages[idx];
    const wrap = document.createElement("div");
    wrap.className = "solution-thumb-wrap";
    const img = document.createElement("img");
    img.className = "solution-form-preview";
    img.alt = `Фото решения ${idx + 1}`;
    img.src = await resolveImageSrc(ref);

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "solution-thumb-remove";
    removeBtn.textContent = "✕";
    removeBtn.addEventListener("click", () => {
      setSolutionPreviews(state.solutionImages.filter((_, i) => i !== idx));
    });
    wrap.append(img, removeBtn);
    els.solutionPreviewsGrid.appendChild(wrap);
  }
}

function openModal(problem = null) {
  els.formError.classList.add("hidden");
  els.formError.textContent = "";
  if (problem) {
    state.editingId = problem.id;
    const tNum = Number(problem.task_number || 18);
    els.modalTitle.textContent = "Редактировать задачу";
    els.taskNumberInput.value = String(tNum);
    renderMethodPicker(tNum, problem.methods || []);
    els.titleInput.value = problem.title || "";
    els.solvedDateInput.value = problem.solved_date || todayISO();
    els.statusInput.value = problem.status || "solved";
    els.difficultyInput.value = String(problem.difficulty || 3);
    els.sourceInput.value = problem.source || "";
    els.conditionInput.value = problem.condition || "";
    setConditionImagePreview(problem.condition_image || "");
    setAnswerValue(problem.answer || "");
    els.notesInput.value = problem.notes || "";
    els.linkInput.value = problem.link || "";
    setSolutionPreviews(problem.solution_images || []);
  } else {
    state.editingId = null;
    const defaultTask = state.activeTask === "profile" ? 18 : Number(state.activeTask || 18);
    els.modalTitle.textContent = `Новая задача (${TASK_LABELS[defaultTask] || `№${defaultTask}`})`;
    els.problemForm.reset();
    setConditionImagePreview("");
    setAnswerValue("");
    setSolutionPreviews([]);
    els.taskNumberInput.value = String(defaultTask);
    renderMethodPicker(defaultTask, [getMethodsForTask(defaultTask)[0]]);
    els.solvedDateInput.value = todayISO();
    els.statusInput.value = "solved";
    els.difficultyInput.value = "3";
  }
  els.modalBackdrop.classList.remove("hidden");
  els.titleInput.focus();
}

function closeModal() {
  els.modalBackdrop.classList.add("hidden");
  state.editingId = null;
  if (window.mathVirtualKeyboard) window.mathVirtualKeyboard.hide();
}

let currentDetailProblem = null;

async function openDetailModal(p) {
  currentDetailProblem = p;
  els.detailTitle.textContent = p.title;
  els.detailStatus.className = `status-badge status-${p.status}`;
  els.detailStatus.textContent = STATUS_LABELS[p.status] || p.status;

  els.detailMeta.innerHTML = "";
  const dateItem = document.createElement("span");
  dateItem.className = "meta-item";
  dateItem.textContent = `📅 ${formatDateRu(p.solved_date)}`;
  els.detailMeta.appendChild(dateItem);
  for (const m of p.methods || ["Другое"]) {
    const pill = document.createElement("span");
    pill.className = "meta-item meta-method-pill";
    pill.textContent = `🧭 ${m}`;
    els.detailMeta.appendChild(pill);
  }
  if (p.source) {
    const sItem = document.createElement("span");
    sItem.className = "meta-item";
    sItem.textContent = `📚 ${p.source}`;
    els.detailMeta.appendChild(sItem);
  }
  const diffItem = document.createElement("span");
  diffItem.className = "meta-item";
  const stars = document.createElement("span");
  stars.className = "stars";
  stars.textContent = renderStars(p.difficulty);
  diffItem.appendChild(stars);
  els.detailMeta.appendChild(diffItem);

  els.detailBody.innerHTML = "";
  if (p.condition || p.condition_image) els.detailBody.appendChild(createConditionBlock(p));
  if (p.answer) els.detailBody.appendChild(createTextBlock("Ответ", p.answer, "answer"));
  if (p.notes) els.detailBody.appendChild(createTextBlock("Идея решения и заметки", p.notes, "notes"));

  const detailImgs = p.solution_images || [];
  if (detailImgs.length > 0) {
    const wrap = document.createElement("div");
    wrap.className = "card-block detail-solution-wrap";
    const lbl = document.createElement("span");
    lbl.className = "card-block-label";
    lbl.textContent = detailImgs.length > 1 ? `Фото решения (${detailImgs.length})` : "Фото решения";
    wrap.appendChild(lbl);

    for (let idx = 0; idx < detailImgs.length; idx++) {
      const src = await resolveImageSrc(detailImgs[idx]);
      if (!src) continue;
      const imgLink = document.createElement("a");
      imgLink.href = src;
      imgLink.target = "_blank";
      imgLink.rel = "noopener noreferrer";
      const img = document.createElement("img");
      img.className = "detail-solution-img";
      img.src = src;
      img.alt = `Фото решения ${idx + 1}`;
      imgLink.appendChild(img);
      wrap.appendChild(imgLink);
    }
    els.detailBody.appendChild(wrap);
  }

  if (p.link) {
    const link = document.createElement("a");
    link.className = "card-link";
    link.href = p.link;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = "🔗 Открыть источник задачи";
    els.detailBody.appendChild(link);
  }

  if (typeof window.renderMathInElement === "function") {
    window.renderMathInElement(els.detailBody, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false },
        { left: "\\[", right: "\\]", display: true },
      ],
      throwOnError: false,
    });
  }
  els.detailModalBackdrop.classList.remove("hidden");
}

function closeDetailModal() {
  els.detailModalBackdrop.classList.add("hidden");
  currentDetailProblem = null;
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const title = els.titleInput.value.trim();
  if (!title) {
    els.formError.textContent = "Название задачи обязательно.";
    els.formError.classList.remove("hidden");
    return;
  }

  const taskNumber = Number(els.taskNumberInput.value || 18);
  const methods = state.selectedMethods.length ? state.selectedMethods : [getMethodsForTask(taskNumber)[0]];
  const now = new Date().toISOString();

  if (state.editingId) {
    const idx = state.db.problems.findIndex((p) => String(p.id) === String(state.editingId));
    if (idx !== -1) {
      state.db.problems[idx] = {
        ...state.db.problems[idx],
        task_number: taskNumber,
        title,
        solved_date: els.solvedDateInput.value || todayISO(),
        status: els.statusInput.value,
        methods,
        difficulty: Number(els.difficultyInput.value || 3),
        source: els.sourceInput.value.trim(),
        condition: els.conditionInput.value.trim(),
        condition_image: state.conditionImage,
        answer: getAnswerValue(),
        notes: els.notesInput.value.trim(),
        link: els.linkInput.value.trim(),
        solution_images: [...state.solutionImages],
        updated_at: now,
      };
    }
  } else {
    state.db.problems.push({
      id: Date.now() + "-" + Math.random().toString(36).slice(2, 6),
      task_number: taskNumber,
      title,
      solved_date: els.solvedDateInput.value || todayISO(),
      status: els.statusInput.value,
      methods,
      difficulty: Number(els.difficultyInput.value || 3),
      source: els.sourceInput.value.trim(),
      condition: els.conditionInput.value.trim(),
      condition_image: state.conditionImage,
      answer: getAnswerValue(),
      notes: els.notesInput.value.trim(),
      link: els.linkInput.value.trim(),
      solution_images: [...state.solutionImages],
      created_at: now,
      updated_at: now,
    });
  }

  closeModal();
  await persistDb(true);
  if (taskNumber !== state.activeTask) switchTask(taskNumber);
  else renderAll();
}

async function deleteProblem(p) {
  if (!confirm(`Удалить задачу «${p.title}»?`)) return;
  state.db.problems = state.db.problems.filter((item) => String(item.id) !== String(p.id));
  await persistDb(true);
  renderAll();
}

async function loadDemo() {
  const today = todayISO();
  const now = new Date().toISOString();
  state.db.problems.push({
    id: "demo-" + Date.now(),
    task_number: state.activeTask,
    title: state.activeTask === 18 ? "№18 ЕГЭ: Два различных корня с модулем" : "Пример задачи 2 части",
    source: "ФИПИ / РешуЕГЭ",
    methods: [getMethodsForTask(state.activeTask)[0]],
    difficulty: 3,
    status: "solved",
    solved_date: today,
    condition:
      state.activeTask === 18
        ? "Найдите все значения параметра $a$, при каждом из которых уравнение $|x^2 - 4| = a(x - 2)$ имеет ровно два различных корня."
        : "Решите уравнение $2\\cos^2 x - \\sin x - 1 = 0$.",
    answer: state.activeTask === 18 ? "$a \\in (-4; 0) \\cup (4; +\\infty)$" : "",
    notes: "Пример задачи — можешь изменить или удалить.",
    link: "",
    solution_images: [],
    created_at: now,
    updated_at: now,
  });
  await persistDb(true);
  renderAll();
}

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Не удалось прочитать изображение."));
    reader.readAsDataURL(file);
  });
}

async function parseImageFile(file) {
  if (!file || !file.type.startsWith("image/")) return;
  const s = getAiSettings();
  if (!s.apiKey && s.provider !== "custom") {
    els.apiKeyBox.classList.remove("hidden");
    els.dropzoneStatus.textContent = "Сначала вставь свой API-ключ (кнопка 🔑), затем повтори.";
    els.apiKeyInput.focus();
    return;
  }
  els.formError.classList.add("hidden");
  els.photoDropzone.classList.add("loading");
  els.dropzoneStatus.textContent = "⏳ Распознаю текст и формулы с картинки...";

  try {
    const dataUrl = await fileToDataURL(file);
    const p = await parseImageWithAi(dataUrl, file.type || "image/png");
    if (p.task_number) els.taskNumberInput.value = String(p.task_number);
    if (p.title) els.titleInput.value = p.title;
    if (p.source) els.sourceInput.value = p.source;
    renderMethodPicker(p.task_number || state.activeTask, p.methods);
    if (p.difficulty) els.difficultyInput.value = String(p.difficulty);
    if (p.condition) els.conditionInput.value = p.condition;
    if (p.answer && !getAnswerValue()) setAnswerValue(p.answer);
    if (p.link && !els.linkInput.value) els.linkInput.value = p.link;
    els.dropzoneStatus.textContent = "✅ Готово! Проверь распознанные поля и нажми «Сохранить».";
  } catch (err) {
    els.dropzoneStatus.textContent = "❌ Не удалось распознать фото.";
    els.formError.textContent = err.message;
    els.formError.classList.remove("hidden");
  } finally {
    els.photoDropzone.classList.remove("loading");
  }
}

async function saveCompressedImage(file, prefix = "") {
  const compressed = await compressImageBlob(file);
  let ref = `local:${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  await saveLocalImage(ref, compressed);
  if (isDriveConnected()) {
    const driveId = await uploadImageToDrive(`${prefix}${ref.slice(6)}.jpg`, compressed);
    ref = `gdrive:${driveId}`;
    await saveLocalImage(ref, compressed);
  }
  return ref;
}

async function uploadConditionImage(file) {
  if (!file || !file.type.startsWith("image/")) return;
  els.conditionImgStatus.textContent = "⏳ Сжимаю и сохраняю...";
  try {
    const ref = await saveCompressedImage(file, "cond_");
    await setConditionImagePreview(ref);
  } catch (err) {
    els.conditionImgStatus.textContent = "❌ Ошибка загрузки.";
    els.formError.textContent = err.message;
    els.formError.classList.remove("hidden");
  }
}

async function uploadSolutionFiles(fileList) {
  const files = Array.from(fileList || []).filter((f) => f && f.type.startsWith("image/"));
  if (files.length === 0) return;
  els.solutionUploadStatus.textContent = `⏳ Сжимаю и сохраняю (${files.length})...`;

  try {
    const newRefs = [];
    for (const file of files) {
      newRefs.push(await saveCompressedImage(file, ""));
    }
    await setSolutionPreviews([...state.solutionImages, ...newRefs]);
  } catch (err) {
    els.solutionUploadStatus.textContent = "❌ Ошибка сохранения фото.";
    els.formError.textContent = err.message;
    els.formError.classList.remove("hidden");
  }
}

function updateProviderFields() {
  const provider = els.aiProviderSelect.value;
  const showCustom = provider !== "gemini";
  els.customEndpointFields.classList.toggle("hidden", !showCustom);
  els.customBaseUrlInput.classList.toggle("hidden", provider !== "custom");
  const hints = {
    gemini: 'Бесплатный ключ — в <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>.',
    openai: 'Ключ из <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">OpenAI Platform</a>.',
    openrouter: 'Ключ из <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer">OpenRouter</a>.',
    anthropic: 'Ключ из <a href="https://console.anthropic.com/" target="_blank" rel="noopener noreferrer">Anthropic Console</a>.',
    custom: "ProxyAPI, Groq, Together или локальная Ollama.",
  };
  els.apiKeyHint.innerHTML = (hints[provider] || "") + " Ключ хранится только в твоём браузере.";
}

function setupEgeMathKeyboard() {
  if (!window.mathVirtualKeyboard) return;
  window.mathVirtualKeyboard.layouts = [
    {
      label: "ЕГЭ",
      rows: [
        [
          "x",
          "a",
          "k",
          "n",
          { latex: "\\frac{\\placeholder{}}{\\placeholder{}}", insert: "\\frac{#@}{#?}" },
          { latex: "\\sqrt{\\placeholder{}}", insert: "\\sqrt{#0}" },
          { latex: "\\placeholder{}^{\\placeholder{}}", insert: "^{#0}" },
          { latex: "\\left|\\placeholder{}\\right|", insert: "\\left|#0\\right|" },
          "7",
          "8",
          "9",
        ],
        ["\\pi", "\\in", "\\cup", "\\infty", "(", ")", "[", "]", "4", "5", "6"],
        ["\\le", "\\ge", "\\ne", "\\pm", "+", "-", "=", ";", "1", "2", "3"],
        [
          { label: "а)", insert: "\\text{а) }" },
          { label: "б)", insert: "\\text{б) }" },
          "\\mathbb{Z}",
          { latex: "\\left\\{\\placeholder{}\\right\\}", insert: "\\left\\{#0\\right\\}" },
          "0",
          ",",
          ".",
          "[left]",
          "[right]",
          { class: "action", label: "⌫", command: "deleteBackward" },
        ],
      ],
    },
    {
      label: "Функции",
      rows: [
        [
          { latex: "\\sin(\\placeholder{})", insert: "\\sin\\left(#0\\right)" },
          { latex: "\\cos(\\placeholder{})", insert: "\\cos\\left(#0\\right)" },
          { latex: "\\operatorname{tg}(\\placeholder{})", insert: "\\operatorname{tg}\\left(#0\\right)" },
          { latex: "\\operatorname{ctg}(\\placeholder{})", insert: "\\operatorname{ctg}\\left(#0\\right)" },
        ],
        [
          { latex: "\\log_{\\placeholder{}}(\\placeholder{})", insert: "\\log_{#0}\\left(#?\\right)" },
          { latex: "\\ln(\\placeholder{})", insert: "\\ln\\left(#0\\right)" },
          { latex: "\\placeholder{}_{\\placeholder{}}", insert: "_{#0}" },
          "\\cdot",
        ],
        ["\\cap", "\\mathbb{R}", "[left]", "[right]", { class: "action", label: "⌫", command: "deleteBackward" }],
      ],
    },
  ];
}

// --- События ---
els.googleAuthBtn.addEventListener("click", handleGoogleAuthClick);
els.themeToggle.addEventListener("click", toggleTheme);
els.exportBtn.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state.db, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `ege-tracker-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
});
els.importBtn.addEventListener("click", () => els.importFileInput.click());
els.importFileInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const imported = JSON.parse(await file.text());
    const normalized = {
      problems: (imported.problems || []).map((p) => ({
        ...p,
        task_number: Number(p.task_number || 18),
        methods: Array.isArray(p.methods) ? p.methods : String(p.method || "Аналитический").split(",").map((s) => s.trim()).filter(Boolean),
        solution_images: Array.isArray(p.solution_images) ? p.solution_images : [],
      })),
      streak_days: imported.streak_days || [],
    };
    state.db = mergeDatabases(state.db, normalized);
    await persistDb(true);
    renderAll();
    alert(`Импортировано задач: ${normalized.problems.length}`);
  } catch {
    alert("Не удалось прочитать JSON-файл.");
  }
  els.importFileInput.value = "";
});

els.photoBtn.addEventListener("click", () => {
  openModal();
  const s = getAiSettings();
  if (!s.apiKey && s.provider !== "custom") els.apiKeyBox.classList.remove("hidden");
});
els.addBtn.addEventListener("click", () => openModal());
els.emptyAddBtn.addEventListener("click", () => openModal());
els.demoBtn.addEventListener("click", loadDemo);
els.closeModalBtn.addEventListener("click", closeModal);
els.cancelModalBtn.addEventListener("click", closeModal);
els.problemForm.addEventListener("submit", handleFormSubmit);
els.modalBackdrop.addEventListener("click", (e) => {
  if (e.target === els.modalBackdrop) closeModal();
});

els.searchInput.addEventListener("input", renderAll);
els.statusFilter.addEventListener("change", renderAll);
els.methodFilter.addEventListener("change", renderAll);
els.sortSelect.addEventListener("change", renderAll);
els.clearMethodFilter.addEventListener("click", () => {
  els.methodFilter.value = "";
  renderAll();
});

els.profileBtn.addEventListener("click", () => {
  switchTask(state.activeTask === "profile" ? 18 : "profile");
});
els.sectionTabs.forEach((tab) => tab.addEventListener("click", () => switchTask(Number(tab.dataset.task))));
els.taskNumberInput.addEventListener("change", () => {
  const tNum = Number(els.taskNumberInput.value || 18);
  const valid = getMethodsForTask(tNum);
  const kept = state.selectedMethods.filter((m) => valid.includes(m));
  renderMethodPicker(tNum, kept.length ? kept : [valid[0]]);
});
els.addAnswerLineBtn.addEventListener("click", () => addAnswerLine("", true));

els.choosePhotoBtn.addEventListener("click", () => els.photoFileInput.click());
els.photoFileInput.addEventListener("change", (e) => {
  if (e.target.files?.[0]) parseImageFile(e.target.files[0]);
  els.photoFileInput.value = "";
});
els.toggleApiKeyBtn.addEventListener("click", () => els.apiKeyBox.classList.toggle("hidden"));
els.aiProviderSelect.addEventListener("change", updateProviderFields);
els.saveApiKeyBtn.addEventListener("click", () => {
  saveAiSettings({
    provider: els.aiProviderSelect.value,
    apiKey: els.apiKeyInput.value.trim() || undefined,
    customBaseUrl: els.customBaseUrlInput.value.trim(),
    customModel: els.customModelInput.value.trim(),
  });
  els.apiKeyBox.classList.add("hidden");
  els.dropzoneStatus.textContent = "Настройки сохранены! Вставь скриншот (Ctrl+V).";
});

els.chooseConditionImgBtn.addEventListener("click", () => els.conditionImgInput.click());
els.conditionImgInput.addEventListener("change", (e) => {
  if (e.target.files?.[0]) uploadConditionImage(e.target.files[0]);
  els.conditionImgInput.value = "";
});
els.removeConditionImgBtn.addEventListener("click", () => setConditionImagePreview(""));

els.chooseSolutionBtn.addEventListener("click", () => els.solutionFileInput.click());
els.solutionFileInput.addEventListener("change", (e) => {
  if (e.target.files?.length) uploadSolutionFiles(e.target.files);
  els.solutionFileInput.value = "";
});

els.closeDetailBtn.addEventListener("click", closeDetailModal);
els.detailModalBackdrop.addEventListener("click", (e) => {
  if (e.target === els.detailModalBackdrop) closeDetailModal();
});
els.detailEditBtn.addEventListener("click", () => {
  const p = currentDetailProblem;
  closeDetailModal();
  if (p) openModal(p);
});

els.closeGoogleSetupBtn.addEventListener("click", () => els.googleSetupModalBackdrop.classList.add("hidden"));
els.cancelGoogleSetupBtn.addEventListener("click", () => els.googleSetupModalBackdrop.classList.add("hidden"));
els.saveGoogleClientIdBtn.addEventListener("click", () => {
  const id = els.googleClientIdInput.value.trim();
  if (!id) return;
  setSavedClientId(id);
  els.googleSetupModalBackdrop.classList.add("hidden");
  handleGoogleAuthClick();
});

document.getElementById("sourceQuickTags").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-source]");
  if (btn) els.sourceInput.value = btn.getAttribute("data-source");
});

document.addEventListener("paste", (e) => {
  const imgItem = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith("image/"));
  if (!imgItem) return;
  const file = imgItem.getAsFile();
  if (!file) return;
  e.preventDefault();
  if (els.modalBackdrop.classList.contains("hidden")) openModal();
  parseImageFile(file);
});

if (window.customElements?.whenDefined) {
  window.customElements.whenDefined("math-field").then(setupEgeMathKeyboard);
}
window.addEventListener("load", setupEgeMathKeyboard);

(async function init() {
  initTheme();
  const ai = getAiSettings();
  els.aiProviderSelect.value = ai.provider;
  els.customBaseUrlInput.value = ai.customBaseUrl;
  els.customModelInput.value = ai.customModel;
  updateProviderFields();

  state.db = await loadLocalData();
  const restored = restoreGoogleSession();
  updateDriveButton();
  switchTask(18);

  if (restored) {
    try {
      setSyncStatus("☁️ Синхронизирую с Google Drive...");
      const remote = await pullFromDrive();
      state.db = mergeDatabases(state.db, remote);
      await uploadPendingLocalImages();
      await saveLocalData(state.db);
      await pushToDrive(state.db);
      setSyncStatus(
        `☁️ Синхронизировано с Google Drive (${new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })})`
      );
      renderAll();
    } catch (err) {
      updateDriveButton();
      setSyncStatus(`⚠️ ${err.message}`);
    }
  } else if (getConnectedEmail()) {
    setSyncStatus(`☁️ Сессия для ${getConnectedEmail()} истекла — нажми «Войти через Google» для синхронизации.`);
  }
})();
