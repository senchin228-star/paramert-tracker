# Как выложить сайт в интернет бесплатно (0 ₽) и включить Google Drive

Вся публичная версия сайта лежит в папке **`docs/`**. Ей вообще не нужен сервер: каждый школьник хранит свои задачи и фото решений у себя в Google Drive (в скрытой папке приложения `appDataFolder`).

---

## Шаг 1. Выложить сайт на GitHub Pages (бесплатно)
1. Создай новый публичный репозиторий на [GitHub](https://github.com/new) (например, `ege-tracker`).
2. Залей туда файлы проекта (главное, чтобы в корне была папка `docs/`).
3. Открой в репозитории **Settings → Pages**:
   - **Source**: `Deploy from a branch`
   - **Branch**: `main`, папка **`/docs`** → нажми **Save**.
4. Через 1–2 минуты сайт появится по адресу вида:
   `https://твой-ник.github.io/ege-tracker/`

*(Точно так же можно залить папку `docs/` на Vercel или Cloudflare Pages.)*

---

## Шаг 2. Получить бесплатный Google OAuth Client ID (3 минуты)
Чтобы работала кнопка **«☁️ Войти через Google»**:

1. Зайди в [Google Cloud Console](https://console.cloud.google.com/) и создай новый проект (например, `EGE Tracker`).
2. В меню слева: **APIs & Services → Library** → найди **Google Drive API** → нажми **Enable**.
3. В меню слева: **APIs & Services → OAuth consent screen**:
   - Выбери **External** → **Create**.
   - Укажи название приложения (например, `Трекер ЕГЭ`) и свою почту.
   - На шаге **Scopes** добавь `.../auth/drive.appdata` (или оставь по умолчанию — при входе сайт сам запросит нужный доступ).
   - Пока приложение в статусе *Testing*, добавь туда тестовых пользователей, либо нажми **Publish App** (чтобы мог зайти любой школьник; для `drive.appdata` без верификации Google разрешает до 100 пользователей, а после простой верификации — без ограничений).
4. В меню слева: **APIs & Services → Credentials → + Create Credentials → OAuth client ID**:
   - **Application type**: `Web application`
   - **Authorized JavaScript origins**: добавь адрес твоего сайта (например, `https://твой-ник.github.io`, **без слеша на конце**; для локального теста можно также добавить `http://localhost:8000`).
5. Скопируй полученный **Client ID** (`...apps.googleusercontent.com`) и вставь его в файл `docs/config.js`:
   ```js
   window.APP_CONFIG = {
     GOOGLE_CLIENT_ID: "ТВОЙ_CLIENT_ID.apps.googleusercontent.com",
   };
   ```

---

## Шаг 3. Как перенести свои уже решённые задачи
1. На старом локальном сайте (`http://127.0.0.1:8765`) нажми **⬇ Экспорт**.
2. На новом сайте нажми **⬆ Импорт**, выбери скачанный JSON-файл, а затем нажми **☁️ Войти через Google** — всё автоматически улетит в твой Google Drive.
