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
    methods: [
      "Тригонометрия",
      "Замена переменной",
      "ОДЗ / отбор корней",
      "Группировка / разложение",
      "Другое",
    ],
  },
  14: {
    logo: "№14",
    title: "Стереометрия (№14 ЕГЭ)",
    subtitle: "Доказательства, сечения, углы, расстояния и объёмы в пространстве",
    methods: [
      "Классическая геометрия",
      "Координатно-векторный",
      "Метод объёмов",
      "Построение сечений",
      "Другое",
    ],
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
    methods: [
      "Кредиты / аннуитет / дифф.",
      "Вклады / таблица платежей",
      "Оптимизация",
      "Производная / исследование функции",
      "Другое",
    ],
  },
  17: {
    logo: "№17",
    title: "Планиметрия (№17 ЕГЭ)",
    subtitle: "Окружности, треугольники, четырёхугольники, доказательства и вычисления",
    methods: [
      "Классическая геометрия",
      "Подобие / площади",
      "Теоремы Чевы / Менелая / синусов",
      "Метод координат",
      "Другое",
    ],
  },
  19: {
    logo: "№19",
    title: "Теория чисел (№19 ЕГЭ)",
    subtitle: "Делимость, последовательности, оценка + пример (пункты а, б, в)",
    methods: [
      "Теория чисел / оценка + пример",
      "Делимость / остатки",
      "Инвариант / чётность",
      "Прогрессии и среднее",
      "Другое",
    ],
  },
};

const state = {
  problems: [],
  stats: null,
  editingId: null,
  hasApiKey: false,
  activeTask: 18,
  selectedMethods: [],
  solutionImages: [],
};

const els = {
  logoBadge: document.getElementById("logoBadge"),
  pageTitle: document.getElementById("pageTitle"),
  pageSubtitle: document.getElementById("pageSubtitle"),
  sectionTabs: document.querySelectorAll(".section-tab"),
  themeToggle: document.getElementById("themeToggle"),
  photoBtn: document.getElementById("photoBtn"),
  addBtn: document.getElementById("addBtn"),
  emptyAddBtn: document.getElementById("emptyAddBtn"),
  demoBtn: document.getElementById("demoBtn"),
  statTotal: document.getElementById("statTotal"),
  statSolved: document.getElementById("statSolved"),
  statWeek: document.getElementById("statWeek"),
  statStreak: document.getElementById("statStreak"),
  methodsPanel: document.getElementById("methodsPanel"),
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
  problemId: document.getElementById("problemId"),
  taskNumberInput: document.getElementById("taskNumberInput"),
  titleInput: document.getElementById("titleInput"),
  solvedDateInput: document.getElementById("solvedDateInput"),
  statusInput: document.getElementById("statusInput"),
  methodPicker: document.getElementById("methodPicker"),
  difficultyInput: document.getElementById("difficultyInput"),
  sourceInput: document.getElementById("sourceInput"),
  conditionInput: document.getElementById("conditionInput"),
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
};

function todayISO() {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function formatDateRu(isoDate) {
  if (!isoDate) return "—";
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

function renderStars(level) {
  const n = Math.max(1, Math.min(5, Number(level) || 3));
  return "★".repeat(n) + "☆".repeat(5 - n);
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

async function apiRequest(url, options = {}) {
  const res = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Ошибка сервера (${res.status})`);
  }
  return data;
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
  if (methods.includes(current)) {
    selectEl.value = current;
  } else if (includeAllOption) {
    selectEl.value = "";
  }
}

function getMethodsForTask(taskNum) {
  return TASK_META[Number(taskNum)]?.methods || TASK_META[18].methods;
}

function switchTask(taskNum) {
  const num = Number(taskNum) || 18;
  state.activeTask = num;
  els.methodFilter.value = "";

  els.sectionTabs.forEach((tab) => {
    tab.classList.toggle("active", Number(tab.dataset.task) === num);
  });

  const meta = TASK_META[num] || TASK_META[18];
  els.logoBadge.textContent = meta.logo;
  els.pageTitle.textContent = meta.title;
  els.pageSubtitle.textContent = meta.subtitle;
  populateMethodSelect(els.methodFilter, meta.methods, true);

  loadData();
}

async function loadData() {
  const params = new URLSearchParams();
  const q = els.searchInput.value.trim();
  const status = els.statusFilter.value;
  const method = els.methodFilter.value;
  const sort = els.sortSelect.value;

  params.set("task_number", String(state.activeTask));
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  if (method) params.set("method", method);
  if (sort) params.set("sort", sort);

  const [problemsData, statsData] = await Promise.all([
    apiRequest(`/api/problems?${params.toString()}`),
    apiRequest(`/api/stats?task_number=${state.activeTask}`),
  ]);

  state.problems = problemsData.problems || [];
  state.stats = statsData;

  renderStats();
  renderMethods();
  renderProblems();
}

function renderStats() {
  const s = state.stats;
  if (!s) return;
  els.statTotal.textContent = s.total;
  els.statSolved.textContent = s.by_status?.solved ?? 0;
  els.statWeek.textContent = s.last_7_days ?? 0;
  els.statStreak.textContent = `${s.streak ?? 0} дн.`;
}

function renderMethods() {
  const byMethod = state.stats?.by_method || {};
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
      loadData();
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
  let prepared = text.replace(/\\frac\b/g, "\\dfrac");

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

function renderProblems() {
  els.problemsList.innerHTML = "";
  const totalInDb = state.stats?.total ?? 0;

  if (totalInDb === 0) {
    els.emptyState.classList.remove("hidden");
    return;
  }
  els.emptyState.classList.add("hidden");

  if (state.problems.length === 0) {
    const noMatch = document.createElement("div");
    noMatch.className = "empty-state";
    noMatch.innerHTML = `
      <div class="empty-icon">🔍</div>
      <h2>Ничего не найдено</h2>
      <p>Попробуйте изменить строку поиска или сбросить фильтры.</p>
    `;
    els.problemsList.appendChild(noMatch);
    return;
  }

  for (const p of state.problems) {
    const card = document.createElement("article");
    card.className = "problem-card";

    const top = document.createElement("div");
    top.className = "card-top";

    const titleRow = document.createElement("div");
    titleRow.className = "card-title-row";

    if (state.section === "part2") {
      const numBadge = document.createElement("span");
      numBadge.className = "task-num-badge";
      numBadge.textContent = TASK_LABELS[p.task_number] || `№${p.task_number}`;
      titleRow.appendChild(numBadge);
    }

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

    const methodsList = Array.isArray(p.methods) && p.methods.length
      ? p.methods
      : String(p.method || "Другое").split(",").map((s) => s.trim()).filter(Boolean);
    for (const m of methodsList) {
      const pill = document.createElement("span");
      pill.className = "meta-item meta-method-pill";
      pill.textContent = `🧭 ${m}`;
      meta.appendChild(pill);
    }

    if (p.source) {
      const sourceItem = document.createElement("span");
      sourceItem.className = "meta-item";
      sourceItem.textContent = `📚 ${p.source}`;
      meta.appendChild(sourceItem);
    }

    const diffItem = document.createElement("span");
    diffItem.className = "meta-item";
    const stars = document.createElement("span");
    stars.className = "stars";
    stars.textContent = renderStars(p.difficulty);
    diffItem.appendChild(stars);
    meta.appendChild(diffItem);

    const imgs = Array.isArray(p.solution_images) && p.solution_images.length
      ? p.solution_images
      : p.solution_image
        ? [p.solution_image]
        : [];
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

    if (p.condition || p.answer || p.notes || p.link) {
      const body = document.createElement("div");
      body.className = "card-body";

      if (p.condition) body.appendChild(createTextBlock("Условие", p.condition, "condition"));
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
    if (m && !allMethods.includes(m)) {
      allMethods.push(m);
    }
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
  let s = String(raw).trim();
  // Если в строке есть $...$ или \(...\), превращаем текст снаружи в \text{...}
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

let activeMathField = null;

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
  if (initialLatex) {
    mf.value = initialLatex;
  }

  mf.addEventListener("focus", () => {
    activeMathField = mf;
    if (window.mathVirtualKeyboard) {
      window.mathVirtualKeyboard.show();
    }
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
        const prevMf = prevRow?.querySelector("math-field");
        if (prevMf) {
          activeMathField = prevMf;
          prevMf.focus();
        }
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
  if (afterRow && afterRow.parentNode === els.answerLines) {
    afterRow.after(row);
  } else {
    els.answerLines.appendChild(row);
  }
  updateRemoveLineButtons();
  activeMathField = mf;
  if (focusIt) {
    requestAnimationFrame(() => mf.focus());
  }
  return mf;
}

function getAnswerValue() {
  const fields = [...els.answerLines.querySelectorAll("math-field")];
  if (fields.length > 0) {
    const lines = fields
      .map((mf) => (typeof mf.getValue === "function" ? mf.getValue("latex") : mf.value || "").trim())
      .filter(Boolean);
    return lines.join("\n");
  }
  return els.answerInput.value.trim();
}

function setAnswerValue(raw) {
  els.answerLines.innerHTML = "";
  const text = String(raw || "").trim();
  if (!text) {
    addAnswerLine("", false);
    els.answerInput.value = "";
    return;
  }
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) {
    addAnswerLine("", false);
  } else {
    lines.forEach((line) => addAnswerLine(toMathLiveValue(line), false));
  }
  els.answerInput.value = text;
}

function openModal(problem = null) {
  els.formError.classList.add("hidden");
  els.formError.textContent = "";

  if (problem) {
    state.editingId = problem.id;
    const tNum = Number(problem.task_number || 18);
    els.modalTitle.textContent = "Редактировать задачу";
    els.taskNumberInput.value = String(tNum);
    const methodsList = Array.isArray(problem.methods) && problem.methods.length
      ? problem.methods
      : String(problem.method || "").split(",").map((s) => s.trim()).filter(Boolean);
    renderMethodPicker(tNum, methodsList);
    els.titleInput.value = problem.title || "";
    els.solvedDateInput.value = problem.solved_date || todayISO();
    els.statusInput.value = problem.status || "solved";
    els.difficultyInput.value = String(problem.difficulty || 3);
    els.sourceInput.value = problem.source || "";
    els.conditionInput.value = problem.condition || "";
    setAnswerValue(problem.answer || "");
    els.notesInput.value = problem.notes || "";
    els.linkInput.value = problem.link || "";
    const imgs = Array.isArray(problem.solution_images) && problem.solution_images.length
      ? problem.solution_images
      : problem.solution_image
        ? [problem.solution_image]
        : [];
    setSolutionPreviews(imgs);
  } else {
    state.editingId = null;
    const defaultTask = state.activeTask;
    els.modalTitle.textContent = `Новая задача (${TASK_LABELS[defaultTask] || `№${defaultTask}`})`;
    els.problemForm.reset();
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

function setSolutionPreviews(paths) {
  state.solutionImages = Array.isArray(paths) ? paths.filter(Boolean) : [];
  els.solutionPreviewsGrid.innerHTML = "";

  if (state.solutionImages.length === 0) {
    els.solutionPreviewsGrid.classList.add("hidden");
    els.solutionUploadStatus.textContent = "Можно выбрать или перетащить сразу несколько фото";
    return;
  }

  els.solutionPreviewsGrid.classList.remove("hidden");
  els.solutionUploadStatus.textContent = `Прикреплено фото: ${state.solutionImages.length}`;

  state.solutionImages.forEach((src, idx) => {
    const wrap = document.createElement("div");
    wrap.className = "solution-thumb-wrap";

    const img = document.createElement("img");
    img.className = "solution-form-preview";
    img.src = src;
    img.alt = `Фото решения ${idx + 1}`;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "solution-thumb-remove";
    removeBtn.title = "Удалить фото";
    removeBtn.textContent = "✕";
    removeBtn.addEventListener("click", () => {
      const next = state.solutionImages.filter((_, i) => i !== idx);
      setSolutionPreviews(next);
    });

    wrap.append(img, removeBtn);
    els.solutionPreviewsGrid.appendChild(wrap);
  });
}

let currentDetailProblem = null;

function openDetailModal(p) {
  currentDetailProblem = p;
  els.detailTitle.textContent = p.title;
  els.detailStatus.className = `status-badge status-${p.status}`;
  els.detailStatus.textContent = STATUS_LABELS[p.status] || p.status;

  els.detailMeta.innerHTML = "";
  const dateItem = document.createElement("span");
  dateItem.className = "meta-item";
  dateItem.textContent = `📅 ${formatDateRu(p.solved_date)}`;
  els.detailMeta.appendChild(dateItem);

  const methodsList = Array.isArray(p.methods) && p.methods.length
    ? p.methods
    : String(p.method || "Другое").split(",").map((s) => s.trim()).filter(Boolean);
  for (const m of methodsList) {
    const pill = document.createElement("span");
    pill.className = "meta-item meta-method-pill";
    pill.textContent = `🧭 ${m}`;
    els.detailMeta.appendChild(pill);
  }

  if (p.source) {
    const sourceItem = document.createElement("span");
    sourceItem.className = "meta-item";
    sourceItem.textContent = `📚 ${p.source}`;
    els.detailMeta.appendChild(sourceItem);
  }

  const diffItem = document.createElement("span");
  diffItem.className = "meta-item";
  const stars = document.createElement("span");
  stars.className = "stars";
  stars.textContent = renderStars(p.difficulty);
  diffItem.appendChild(stars);
  els.detailMeta.appendChild(diffItem);

  els.detailBody.innerHTML = "";
  if (p.condition) els.detailBody.appendChild(createTextBlock("Условие", p.condition, "condition"));
  if (p.answer) els.detailBody.appendChild(createTextBlock("Ответ", p.answer, "answer"));
  if (p.notes) els.detailBody.appendChild(createTextBlock("Идея решения и заметки", p.notes, "notes"));

  const detailImgs = Array.isArray(p.solution_images) && p.solution_images.length
    ? p.solution_images
    : p.solution_image
      ? [p.solution_image]
      : [];

  if (detailImgs.length > 0) {
    const wrap = document.createElement("div");
    wrap.className = "card-block detail-solution-wrap";
    const lbl = document.createElement("span");
    lbl.className = "card-block-label";
    lbl.textContent = detailImgs.length > 1 ? `Фото решения (${detailImgs.length})` : "Фото решения";
    wrap.appendChild(lbl);

    detailImgs.forEach((src, idx) => {
      const imgLink = document.createElement("a");
      imgLink.href = src;
      imgLink.target = "_blank";
      imgLink.rel = "noopener noreferrer";
      imgLink.title = "Открыть фото в полном размере";

      const img = document.createElement("img");
      img.className = "detail-solution-img";
      img.src = src;
      img.alt = `Фото решения ${idx + 1}`;

      imgLink.appendChild(img);
      wrap.appendChild(imgLink);
    });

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

function closeModal() {
  els.modalBackdrop.classList.add("hidden");
  state.editingId = null;
  if (window.mathVirtualKeyboard) {
    window.mathVirtualKeyboard.hide();
  }
}

async function handleFormSubmit(event) {
  event.preventDefault();
  els.formError.classList.add("hidden");

  const taskNumber = Number(els.taskNumberInput.value || 18);
  const methods = state.selectedMethods.length
    ? state.selectedMethods
    : [getMethodsForTask(taskNumber)[0]];

  const payload = {
    task_number: taskNumber,
    title: els.titleInput.value.trim(),
    solved_date: els.solvedDateInput.value,
    status: els.statusInput.value,
    methods,
    difficulty: Number(els.difficultyInput.value),
    source: els.sourceInput.value.trim(),
    condition: els.conditionInput.value.trim(),
    answer: getAnswerValue(),
    notes: els.notesInput.value.trim(),
    link: els.linkInput.value.trim(),
    solution_images: state.solutionImages,
  };

  try {
    if (state.editingId) {
      await apiRequest(`/api/problems/${state.editingId}`, {
        method: "PUT",
        body: JSON.stringify(payload),
      });
    } else {
      await apiRequest("/api/problems", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }
    closeModal();
    if (taskNumber !== state.activeTask) {
      switchTask(taskNumber);
    } else {
      await loadData();
    }
  } catch (err) {
    els.formError.textContent = err.message;
    els.formError.classList.remove("hidden");
  }
}

async function deleteProblem(problem) {
  if (!confirm(`Удалить задачу «${problem.title}»?`)) return;
  try {
    await apiRequest(`/api/problems/${problem.id}`, { method: "DELETE" });
    await loadData();
  } catch (err) {
    alert(err.message);
  }
}

async function loadDemo() {
  try {
    const section = state.activeTask === 18 ? "params" : "part2";
    await apiRequest(`/api/demo?section=${section}`, { method: "POST" });
    await loadData();
  } catch (err) {
    alert(err.message);
  }
}

let searchTimer = null;
els.searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadData, 180);
});

els.statusFilter.addEventListener("change", loadData);
els.methodFilter.addEventListener("change", loadData);
els.sortSelect.addEventListener("change", loadData);
els.clearMethodFilter.addEventListener("click", () => {
  els.methodFilter.value = "";
  loadData();
});

els.themeToggle.addEventListener("click", toggleTheme);
els.photoBtn.addEventListener("click", () => {
  openModal();
  if (!state.hasApiKey) {
    els.apiKeyBox.classList.remove("hidden");
  }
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

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !els.modalBackdrop.classList.contains("hidden")) {
    closeModal();
  }
});

document.getElementById("sourceQuickTags").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-source]");
  if (!btn) return;
  els.sourceInput.value = btn.getAttribute("data-source");
});

function updateProviderFields() {
  const provider = els.aiProviderSelect.value;
  const showCustom = provider === "custom" || provider === "openrouter" || provider === "openai" || provider === "anthropic";
  els.customEndpointFields.classList.toggle("hidden", !showCustom);
  els.customBaseUrlInput.classList.toggle("hidden", provider !== "custom");

  const placeholders = {
    gemini: "Вставь Gemini API-ключ (AIza...)",
    openai: "Вставь OpenAI API-ключ (sk-...)",
    openrouter: "Вставь OpenRouter API-ключ (sk-or-...)",
    anthropic: "Вставь Anthropic API-ключ (sk-ant-...)",
    custom: "API-ключ (если нужен для сервиса)",
  };
  els.apiKeyInput.placeholder = placeholders[provider] || "Вставь API-ключ...";

  const modelPlaceholders = {
    openai: "Модель (по умолчанию: gpt-4o-mini)",
    openrouter: "Модель (по умолчанию: google/gemini-2.5-flash)",
    anthropic: "Модель (по умолчанию: claude-3-5-haiku-latest)",
    custom: "Модель (например: llama-3.2-11b-vision-preview)",
  };
  els.customModelInput.placeholder = modelPlaceholders[provider] || "Модель";

  const hints = {
    gemini: 'Бесплатный ключ можно получить в <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>.',
    openai: 'Ключ из <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer">OpenAI Platform</a> (по умолчанию используется gpt-4o-mini).',
    openrouter: 'Ключ из <a href="https://openrouter.ai/keys" target="_blank" rel="noopener noreferrer">OpenRouter</a> — можно указать любую vision-модель.',
    anthropic: 'Ключ из <a href="https://console.anthropic.com/" target="_blank" rel="noopener noreferrer">Anthropic Console</a>.',
    custom: 'Подходит для ProxyAPI, Groq, Together, локальной Ollama (http://localhost:11434/v1) и др.',
  };
  els.apiKeyHint.innerHTML = (hints[provider] || "") + " Всё хранится только локально у тебя на компьютере.";
}

els.aiProviderSelect.addEventListener("change", updateProviderFields);

async function loadSettings() {
  try {
    const res = await apiRequest("/api/settings");
    state.hasApiKey = Boolean(res.has_api_key);
    if (res.provider) els.aiProviderSelect.value = res.provider;
    if (res.custom_base_url) els.customBaseUrlInput.value = res.custom_base_url;
    if (res.custom_model) els.customModelInput.value = res.custom_model;
    updateProviderFields();
  } catch {
    state.hasApiKey = false;
  }
}

async function saveApiKey() {
  const provider = els.aiProviderSelect.value;
  const key = els.apiKeyInput.value.trim();
  const custom_base_url = els.customBaseUrlInput.value.trim();
  const custom_model = els.customModelInput.value.trim();

  const body = { provider, custom_base_url, custom_model };
  if (key) {
    body.api_key = key;
  }

  try {
    const res = await apiRequest("/api/settings", {
      method: "POST",
      body: JSON.stringify(body),
    });
    state.hasApiKey = Boolean(res.has_api_key);
    els.apiKeyBox.classList.add("hidden");
    els.dropzoneStatus.textContent = state.hasApiKey
      ? "Настройки сохранены! Теперь вставь скриншот (Ctrl+V) или выбери файл."
      : "Настройки сохранены, но ключ не задан.";
  } catch (err) {
    els.formError.textContent = err.message;
    els.formError.classList.remove("hidden");
  }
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
  if (!file || !file.type.startsWith("image/")) {
    els.formError.textContent = "Пожалуйста, выберите или вставьте изображение (PNG, JPG, WebP).";
    els.formError.classList.remove("hidden");
    return;
  }

  if (!state.hasApiKey) {
    els.apiKeyBox.classList.remove("hidden");
    els.dropzoneStatus.textContent = "Сначала вставь бесплатный Gemini API-ключ (кнопка 🔑), затем повтори.";
    els.apiKeyInput.focus();
    return;
  }

  els.formError.classList.add("hidden");
  els.photoDropzone.classList.add("loading");
  els.dropzoneStatus.textContent = "⏳ Распознаю текст и формулы с картинки...";

  try {
    const dataUrl = await fileToDataURL(file);
    const res = await apiRequest("/api/parse-image", {
      method: "POST",
      body: JSON.stringify({
        image_base64: dataUrl,
        mime_type: file.type || "image/png",
      }),
    });

    const p = res.parsed || {};
    const targetTask = Number(p.task_number || els.taskNumberInput.value || state.activeTask);
    if (p.task_number) {
      els.taskNumberInput.value = String(p.task_number);
    }
    if (p.title) els.titleInput.value = p.title;
    if (p.source) els.sourceInput.value = p.source;
    const parsedMethods = Array.isArray(p.methods) && p.methods.length
      ? p.methods
      : p.method
        ? [p.method]
        : [getMethodsForTask(targetTask)[0]];
    renderMethodPicker(targetTask, parsedMethods);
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

els.choosePhotoBtn.addEventListener("click", () => els.photoFileInput.click());
els.photoFileInput.addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (file) parseImageFile(file);
  els.photoFileInput.value = "";
});

els.toggleApiKeyBtn.addEventListener("click", () => {
  els.apiKeyBox.classList.toggle("hidden");
});
els.saveApiKeyBtn.addEventListener("click", saveApiKey);

els.photoDropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  els.photoDropzone.classList.add("drag-over");
});
els.photoDropzone.addEventListener("dragleave", () => {
  els.photoDropzone.classList.remove("drag-over");
});
els.photoDropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  els.photoDropzone.classList.remove("drag-over");
  const file = e.dataTransfer?.files?.[0];
  if (file) parseImageFile(file);
});

document.addEventListener("paste", (e) => {
  const items = Array.from(e.clipboardData?.items || []);
  const imgItem = items.find((item) => item.type.startsWith("image/"));
  if (!imgItem) return;

  const file = imgItem.getAsFile();
  if (!file) return;

  e.preventDefault();
  if (els.modalBackdrop.classList.contains("hidden")) {
    openModal();
  }
  parseImageFile(file);
});

els.sectionTabs.forEach((tab) => {
  tab.addEventListener("click", () => switchTask(Number(tab.dataset.task)));
});

els.taskNumberInput.addEventListener("change", () => {
  const tNum = Number(els.taskNumberInput.value || 18);
  const valid = getMethodsForTask(tNum);
  const kept = state.selectedMethods.filter((m) => valid.includes(m));
  renderMethodPicker(tNum, kept.length ? kept : [valid[0]]);
});

els.addAnswerLineBtn.addEventListener("click", () => {
  addAnswerLine("", true);
});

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
        [
          "\\pi",
          "\\in",
          "\\cup",
          "\\infty",
          "(",
          ")",
          "[",
          "]",
          "4",
          "5",
          "6",
        ],
        [
          "\\le",
          "\\ge",
          "\\ne",
          "\\pm",
          "+",
          "-",
          "=",
          ";",
          "1",
          "2",
          "3",
        ],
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
        [
          "\\cap",
          "\\mathbb{R}",
          "[left]",
          "[right]",
          { class: "action", label: "⌫", command: "deleteBackward" },
        ],
      ],
    },
  ];
}

if (window.customElements && typeof window.customElements.whenDefined === "function") {
  window.customElements.whenDefined("math-field").then(setupEgeMathKeyboard);
}
window.addEventListener("load", setupEgeMathKeyboard);

async function uploadSolutionFiles(fileList) {
  const files = Array.from(fileList || []).filter((f) => f && f.type.startsWith("image/"));
  if (files.length === 0) {
    els.formError.textContent = "Для фото решения выберите изображения (PNG, JPG, WebP).";
    els.formError.classList.remove("hidden");
    return;
  }
  els.formError.classList.add("hidden");
  els.solutionUploadStatus.textContent = `⏳ Загружаю фото (${files.length})...`;
  try {
    const uploaded = [];
    for (const file of files) {
      const dataUrl = await fileToDataURL(file);
      const res = await apiRequest("/api/upload-solution", {
        method: "POST",
        body: JSON.stringify({
          image_base64: dataUrl,
          mime_type: file.type || "image/png",
        }),
      });
      uploaded.push(res.path);
    }
    setSolutionPreviews([...state.solutionImages, ...uploaded]);
  } catch (err) {
    els.solutionUploadStatus.textContent = "❌ Ошибка загрузки.";
    els.formError.textContent = err.message;
    els.formError.classList.remove("hidden");
  }
}

els.chooseSolutionBtn.addEventListener("click", () => els.solutionFileInput.click());
els.solutionFileInput.addEventListener("change", (e) => {
  if (e.target.files?.length) uploadSolutionFiles(e.target.files);
  els.solutionFileInput.value = "";
});

els.solutionUploadBox.addEventListener("dragover", (e) => {
  e.preventDefault();
  els.solutionUploadBox.classList.add("drag-over");
});
els.solutionUploadBox.addEventListener("dragleave", () => {
  els.solutionUploadBox.classList.remove("drag-over");
});
els.solutionUploadBox.addEventListener("drop", (e) => {
  e.preventDefault();
  els.solutionUploadBox.classList.remove("drag-over");
  if (e.dataTransfer?.files?.length) uploadSolutionFiles(e.dataTransfer.files);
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
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !els.detailModalBackdrop.classList.contains("hidden")) {
    closeDetailModal();
  }
});

initTheme();
loadSettings();
switchTask(18);
