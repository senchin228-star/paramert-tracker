/**
 * Хранилище: IndexedDB (локально в браузере) + синхронизация с Google Drive (appDataFolder)
 * и сжатие фото тетради перед сохранением.
 */

const DB_NAME = "ege_tracker_db";
const DB_VERSION = 1;
const DRIVE_DB_FILENAME = "ege_tracker_data.json";
const DRIVE_SCOPE =
  "https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile";

function openLocalDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains("meta")) {
        db.createObjectStore("meta");
      }
      if (!db.objectStoreNames.contains("images")) {
        db.createObjectStore("images");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGet(storeName, key) {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbSet(storeName, key, value) {
  const db = await openLocalDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const req = tx.objectStore(storeName).put(value, key);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function loadLocalData() {
  const data = await idbGet("meta", "db");
  if (data && typeof data === "object") {
    return {
      problems: Array.isArray(data.problems) ? data.problems : [],
      streak_days: Array.isArray(data.streak_days) ? data.streak_days : [],
      updated_at: data.updated_at || "",
    };
  }
  return { problems: [], streak_days: [], updated_at: "" };
}

export async function saveLocalData(payload) {
  const clean = {
    problems: Array.isArray(payload.problems) ? payload.problems : [],
    streak_days: Array.isArray(payload.streak_days) ? payload.streak_days : [],
    updated_at: payload.updated_at || new Date().toISOString(),
  };
  await idbSet("meta", "db", clean);
  return clean;
}

export async function compressImageBlob(file, maxWidth = 1600, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error("Не удалось сжать изображение."));
        },
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Не удалось прочитать изображение."));
    };
    img.src = url;
  });
}

export async function saveLocalImage(id, blob) {
  await idbSet("images", id, blob);
}

export async function getLocalImageBlob(id) {
  return await idbGet("images", id);
}

// --- Google Drive (appDataFolder) ---

let accessToken = "";
let tokenClient = null;
let driveDbFileId = null;
let userEmail = "";
let userName = "";
let userAvatar = "";

const TOKEN_KEY = "ege_google_token";
const EXP_KEY = "ege_google_token_exp";
const EMAIL_KEY = "ege_google_email";
const NAME_KEY = "ege_google_name";
const AVATAR_KEY = "ege_google_avatar";

export function restoreGoogleSession() {
  const savedToken = localStorage.getItem(TOKEN_KEY) || "";
  const exp = Number(localStorage.getItem(EXP_KEY) || "0");
  const savedEmail = localStorage.getItem(EMAIL_KEY) || "";
  userName = localStorage.getItem(NAME_KEY) || "";
  userAvatar = localStorage.getItem(AVATAR_KEY) || "";
  if (savedToken && exp > Date.now()) {
    accessToken = savedToken;
    userEmail = savedEmail;
    return true;
  }
  accessToken = "";
  userEmail = savedEmail;
  return false;
}

function saveGoogleSession(token, expiresInSec, email, name, avatar) {
  const exp = Date.now() + Math.max(60, Number(expiresInSec || 3500) - 60) * 1000;
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(EXP_KEY, String(exp));
  if (email) localStorage.setItem(EMAIL_KEY, email);
  if (name) localStorage.setItem(NAME_KEY, name);
  if (avatar) localStorage.setItem(AVATAR_KEY, avatar);
}

function clearGoogleSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(EXP_KEY);
  localStorage.removeItem(EMAIL_KEY);
  localStorage.removeItem(NAME_KEY);
  localStorage.removeItem(AVATAR_KEY);
}

export function isDriveConnected() {
  return Boolean(accessToken);
}

export function getConnectedEmail() {
  return userEmail;
}

export function getConnectedProfile() {
  return { email: userEmail, name: userName, avatar: userAvatar };
}

export function getSavedClientId() {
  const fromConfig = String(window.APP_CONFIG?.GOOGLE_CLIENT_ID || "").trim();
  if (fromConfig) return fromConfig;
  return String(localStorage.getItem("ege_google_client_id") || "").trim();
}

export function setSavedClientId(clientId) {
  localStorage.setItem("ege_google_client_id", String(clientId || "").trim());
}

export function signInWithGoogle(clientId) {
  return new Promise((resolve, reject) => {
    if (!window.google?.accounts?.oauth2) {
      reject(new Error("Google Identity Services ещё не загрузился. Проверь интернет и обнови страницу."));
      return;
    }
    if (!clientId) {
      reject(new Error("Не указан Google OAuth Client ID."));
      return;
    }
    tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      include_granted_scopes: true,
      callback: async (resp) => {
        if (resp.error) {
          reject(new Error(`Ошибка входа Google: ${resp.error}`));
          return;
        }
        const token = resp.access_token || "";
        if (!token) {
          reject(new Error("Не удалось получить токен Google."));
          return;
        }
        const hasDrive =
          typeof window.google.accounts.oauth2.hasGrantedAllScopes === "function"
            ? window.google.accounts.oauth2.hasGrantedAllScopes(
                resp,
                "https://www.googleapis.com/auth/drive.appdata"
              )
            : String(resp.scope || "").includes("drive.appdata");

        if (!hasDrive) {
          accessToken = "";
          clearGoogleSession();
          reject(
            new Error(
              "Не выдано разрешение на Google Диск! Нажми «Войти через Google» ещё раз и поставь галочку «Выбрать все» (или доступ к Google Диску)."
            )
          );
          return;
        }

        accessToken = token;
        try {
          const infoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
            headers: { Authorization: `Bearer ${accessToken}` },
          });
          if (infoRes.ok) {
            const info = await infoRes.json();
            userEmail = info.email || "";
            userName = info.name || "";
            userAvatar = info.picture || "";
          }
        } catch {
          userEmail = "";
        }
        saveGoogleSession(accessToken, resp.expires_in, userEmail, userName, userAvatar);
        resolve(accessToken);
      },
      error_callback: (err) => {
        const msg =
          err?.type === "popup_closed"
            ? "Окно входа Google было закрыто."
            : err?.type === "popup_failed_to_open"
              ? "Браузер заблокировал всплывающее окно Google."
              : `Ошибка входа Google (${err?.type || "unknown"}).`;
        reject(new Error(msg));
      },
    });
    tokenClient.requestAccessToken({ prompt: "select_account" });
  });
}

export function signOutGoogle() {
  if (accessToken && window.google?.accounts?.oauth2) {
    window.google.accounts.oauth2.revoke(accessToken, () => {});
  }
  accessToken = "";
  userEmail = "";
  driveDbFileId = null;
  clearGoogleSession();
}

async function driveFetch(url, options = {}) {
  if (!accessToken) throw new Error("Нет активного токена Google Drive.");
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) {
    accessToken = "";
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EXP_KEY);
    throw new Error("Сессия Google истекла. Нажми «Войти через Google» ещё раз.");
  }
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    if (res.status === 403 && txt.toLowerCase().includes("insufficient")) {
      accessToken = "";
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(EXP_KEY);
      throw new Error(
        "Нет доступа к Google Диску. Нажми «Войти через Google» заново и отметь галочку доступа к Google Диску."
      );
    }
    throw new Error(`Ошибка Google Drive (${res.status}): ${txt.slice(0, 200)}`);
  }
  return res;
}

async function findDriveDbFile() {
  if (driveDbFileId) return driveDbFileId;
  const q = encodeURIComponent(`name='${DRIVE_DB_FILENAME}' and trashed=false`);
  const res = await driveFetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&fields=files(id,name,modifiedTime)`
  );
  const data = await res.json();
  if (data.files && data.files.length > 0) {
    driveDbFileId = data.files[0].id;
    return driveDbFileId;
  }
  return null;
}

export async function pullFromDrive() {
  const fileId = await findDriveDbFile();
  if (!fileId) return null;
  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`);
  const data = await res.json();
  return {
    problems: Array.isArray(data.problems) ? data.problems : [],
    streak_days: Array.isArray(data.streak_days) ? data.streak_days : [],
    updated_at: data.updated_at || "",
  };
}

async function uploadMultipartToAppData(metadata, blob, existingFileId = null) {
  const boundary = "ege_tracker_" + Math.random().toString(36).slice(2);
  const metaPart = JSON.stringify(metadata);
  const body = new Blob(
    [
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n`,
      metaPart,
      `\r\n--${boundary}\r\nContent-Type: ${blob.type || "application/octet-stream"}\r\n\r\n`,
      blob,
      `\r\n--${boundary}--`,
    ],
    { type: `multipart/related; boundary=${boundary}` }
  );

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;

  const res = await driveFetch(url, {
    method: existingFileId ? "PATCH" : "POST",
    body,
  });
  return await res.json();
}

export async function pushToDrive(dbPayload) {
  const existingId = await findDriveDbFile();
  const blob = new Blob([JSON.stringify(dbPayload)], { type: "application/json" });
  const meta = existingId
    ? { name: DRIVE_DB_FILENAME }
    : { name: DRIVE_DB_FILENAME, parents: ["appDataFolder"] };
  const result = await uploadMultipartToAppData(meta, blob, existingId);
  driveDbFileId = result.id;
  return result;
}

export async function uploadImageToDrive(filename, blob) {
  const result = await uploadMultipartToAppData(
    { name: filename, parents: ["appDataFolder"] },
    blob,
    null
  );
  return result.id;
}

export async function fetchImageFromDrive(fileId) {
  const res = await driveFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`);
  return await res.blob();
}
