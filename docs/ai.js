/**
 * Распознавание скриншота задачи прямо из браузера (пользователь использует свой API-ключ).
 */

const ALLOWED_METHODS = [
  "Аналитический",
  "Графический (xOa)",
  "Графический (xOy)",
  "Симметрия / инвариантность",
  "Монотонность / производная",
  "Квадратичная функция",
  "Модули",
  "Тригонометрия",
  "Замена переменной",
  "Метод интервалов / рационализация",
  "Классическая геометрия",
  "Координатно-векторный",
  "Кредиты / аннуитет / дифф.",
  "Оптимизация",
  "Теория чисел / оценка + пример",
  "Другое",
];

const VALID_TASKS = new Set([13, 14, 15, 16, 17, 18, 19]);

export function getAiSettings() {
  return {
    provider: localStorage.getItem("ege_ai_provider") || "gemini",
    apiKey: localStorage.getItem("ege_ai_key") || "",
    customBaseUrl: localStorage.getItem("ege_ai_base_url") || "",
    customModel: localStorage.getItem("ege_ai_model") || "",
  };
}

export function saveAiSettings({ provider, apiKey, customBaseUrl, customModel }) {
  localStorage.setItem("ege_ai_provider", provider || "gemini");
  if (apiKey !== undefined) {
    localStorage.setItem("ege_ai_key", apiKey);
  }
  localStorage.setItem("ege_ai_base_url", customBaseUrl || "");
  localStorage.setItem("ege_ai_model", customModel || "");
}

function buildPrompt() {
  return (
    "Ты распознаёшь скриншоты математических задач второй части ЕГЭ по профильной математике " +
    "(№13 уравнения, №14 стереометрия, №15 неравенства, №16 экономическая, №17 планиметрия, " +
    "№18 параметры, №19 теория чисел). Верни ТОЛЬКО валидный JSON-объект без пояснений со следующими полями:\n" +
    "- task_number: целое число из [13, 14, 15, 16, 17, 18, 19] (определи по 'Тип 13..19' или по смыслу задачи, по умолчанию 18).\n" +
    "- title: краткое название или номер задачи (например, 'Тип 18 № 500411').\n" +
    "- source: источник, если виден (например, 'РешуЕГЭ', 'ФИПИ', 'Ященко', 'Ларин', 'Школково', иначе '').\n" +
    `- methods: массив из 1–3 наиболее подходящих методов из списка: ${ALLOWED_METHODS.join(", ")}.\n` +
    "- difficulty: целое число от 1 до 5.\n" +
    "- condition: точный текст условия на русском языке (склей переносы слов). Все математические формулы оборачивай в LaTeX $...$.\n" +
    "- answer: ответ, если он есть на картинке (в формате $...$ если формула), иначе ''.\n" +
    "- link: если виден номер задания РешуЕГЭ (например '№ 500411'), сформируй 'https://ege.sdamgia.ru/problem?id=500411', иначе ''."
  );
}

function extractJson(text) {
  let cleaned = String(text || "").trim();
  if (cleaned.startsWith("```")) {
    const lines = cleaned.split("\n");
    if (lines[0].startsWith("```")) lines.shift();
    if (lines.length && lines[lines.length - 1].trim() === "```") lines.pop();
    cleaned = lines.join("\n").trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const s = cleaned.indexOf("{");
    const e = cleaned.lastIndexOf("}");
    if (s !== -1 && e > s) {
      return JSON.parse(cleaned.slice(s, e + 1));
    }
    throw new Error("Не удалось разобрать JSON из ответа нейросети.");
  }
}

async function postJson(url, body, headers, label) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || data?.error || `HTTP ${res.status}`;
    const err = new Error(`Ошибка ${label} (${res.status}): ${msg}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function parseImageWithAi(dataUrl, mimeType) {
  const { provider, apiKey, customBaseUrl, customModel } = getAiSettings();
  if (!apiKey && provider !== "custom") {
    throw new Error("Не задан API-ключ нейросети. Нажми 🔑 и вставь свой ключ.");
  }

  const base64 = dataUrl.includes(",") ? dataUrl.split(",", 2)[1] : dataUrl;
  const prompt = buildPrompt();
  let parsed = null;

  if (provider === "gemini") {
    const body = {
      contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: mimeType, data: base64 } }] }],
      generationConfig: { temperature: 0.1, responseMimeType: "application/json" },
    };
    const models = ["gemini-3.5-flash-lite", "gemini-3.5-flash"];
    let lastErr = null;
    for (const model of models) {
      try {
        const resp = await postJson(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
          body,
          {},
          "Gemini API"
        );
        parsed = extractJson(resp.candidates?.[0]?.content?.parts?.[0]?.text || "");
        break;
      } catch (err) {
        lastErr = err;
        if (err.status === 404) continue;
        throw err;
      }
    }
    if (!parsed) throw lastErr || new Error("Не удалось получить ответ от Gemini API.");
  } else if (provider === "anthropic") {
    const model = customModel || "claude-3-5-haiku-latest";
    const resp = await postJson(
      "https://api.anthropic.com/v1/messages",
      {
        model,
        max_tokens: 1500,
        temperature: 0.1,
        messages: [
          {
            role: "user",
            content: [
              { type: "image", source: { type: "base64", media_type: mimeType, data: base64 } },
              { type: "text", text: prompt },
            ],
          },
        ],
      },
      {
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      "Anthropic API"
    );
    const txt = (resp.content || []).filter((b) => b.type === "text").map((b) => b.text).join("");
    parsed = extractJson(txt);
  } else {
    let baseUrl = "https://api.openai.com/v1";
    let model = customModel || "gpt-4o-mini";
    let label = "OpenAI API";
    if (provider === "openrouter") {
      baseUrl = "https://openrouter.ai/api/v1";
      model = customModel || "google/gemini-2.5-flash";
      label = "OpenRouter API";
    } else if (provider === "custom") {
      if (!customBaseUrl || !customModel) {
        throw new Error("Для своего провайдера укажи Base URL и модель.");
      }
      baseUrl = customBaseUrl;
      model = customModel;
      label = "Custom AI API";
    }
    const endpoint = baseUrl.replace(/\/+$/, "").endsWith("/chat/completions")
      ? baseUrl.replace(/\/+$/, "")
      : `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
    const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
    const resp = await postJson(
      endpoint,
      {
        model,
        temperature: 0.1,
        messages: [
          {
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: `data:${mimeType};base64,${base64}` } },
            ],
          },
        ],
      },
      headers,
      label
    );
    parsed = extractJson(resp.choices?.[0]?.message?.content || "");
  }

  let methods = Array.isArray(parsed.methods)
    ? parsed.methods.map((m) => String(m).trim()).filter((m) => ALLOWED_METHODS.includes(m))
    : [];
  if (methods.length === 0) methods = ["Аналитический"];

  let tNum = Number(parsed.task_number || 18);
  if (!VALID_TASKS.has(tNum)) tNum = 18;

  let diff = Number(parsed.difficulty || 3);
  diff = Math.max(1, Math.min(5, Number.isFinite(diff) ? Math.round(diff) : 3));

  return {
    task_number: tNum,
    title: String(parsed.title || "").trim(),
    source: String(parsed.source || "").trim(),
    methods,
    difficulty: diff,
    condition: String(parsed.condition || "").trim(),
    answer: String(parsed.answer || "").trim(),
    link: String(parsed.link || "").trim(),
  };
}
