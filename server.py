#!/usr/bin/env python3
"""Локальный веб-сервер и SQLite-хранилище для трекера задач с параметрами."""

from __future__ import annotations

import base64
import json
import mimetypes
import os
import sqlite3
import urllib.error
import urllib.request
import uuid
from datetime import date, datetime, timedelta
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
UPLOADS_DIR = BASE_DIR / "uploads"
DB_PATH = BASE_DIR / "problems.db"
CONFIG_PATH = BASE_DIR / "config.json"

HOST = "127.0.0.1"
PORT = int(os.environ.get("PORT", "8765"))

VALID_STATUSES = {"solved", "with_hint", "in_progress", "to_review"}
VALID_TASK_NUMBERS = {13, 14, 15, 16, 17, 18, 19}
PART2_TASK_NUMBERS = {13, 14, 15, 16, 17, 19}
ALLOWED_METHODS = [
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
]


VALID_PROVIDERS = {"gemini", "openai", "openrouter", "anthropic", "custom"}


def load_config() -> dict:
    if not CONFIG_PATH.is_file():
        return {}
    try:
        data = json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def save_config(cfg: dict) -> None:
    CONFIG_PATH.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")


def get_ai_settings() -> dict:
    cfg = load_config()
    provider = str(cfg.get("ai_provider", "gemini")).strip().lower()
    if provider not in VALID_PROVIDERS:
        provider = "gemini"

    api_key = str(cfg.get("api_key", "")).strip()
    if not api_key and provider == "gemini":
        api_key = str(cfg.get("gemini_api_key", "")).strip()

    env_map = {
        "gemini": "GEMINI_API_KEY",
        "openai": "OPENAI_API_KEY",
        "openrouter": "OPENROUTER_API_KEY",
        "anthropic": "ANTHROPIC_API_KEY",
    }
    if not api_key and provider in env_map:
        api_key = os.environ.get(env_map[provider], "").strip()

    return {
        "provider": provider,
        "api_key": api_key,
        "custom_base_url": str(cfg.get("custom_base_url", "")).strip(),
        "custom_model": str(cfg.get("custom_model", "")).strip(),
    }


def _extract_json_object(text: str) -> dict:
    cleaned = text.strip()
    if cleaned.startswith("```"):
        lines = cleaned.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        cleaned = "\n".join(lines).strip()
    try:
        obj = json.loads(cleaned)
        if isinstance(obj, dict):
            return obj
    except json.JSONDecodeError:
        start = cleaned.find("{")
        end = cleaned.rfind("}")
        if start != -1 and end > start:
            obj = json.loads(cleaned[start : end + 1])
            if isinstance(obj, dict):
                return obj
    raise ValueError("Ответ модели не является JSON-объектом.")


def _post_json(url: str, body: dict, headers: dict[str, str], provider_label: str) -> dict:
    req = urllib.request.Request(
        url,
        data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json", **headers},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        err_body = exc.read().decode("utf-8", errors="replace")
        try:
            err_json = json.loads(err_body)
            err_msg = (
                err_json.get("error", {}).get("message")
                if isinstance(err_json.get("error"), dict)
                else err_json.get("error") or err_body
            )
        except json.JSONDecodeError:
            err_msg = err_body
        raise RuntimeError(f"Ошибка {provider_label} ({exc.code}): {err_msg}") from exc
    except urllib.error.URLError as exc:
        raise RuntimeError(f"Не удалось подключиться к {provider_label}: {exc.reason}") from exc


def _build_parse_prompt() -> str:
    return (
        "Ты распознаёшь скриншоты математических задач второй части ЕГЭ по профильной математике "
        "(№13 уравнения, №14 стереометрия, №15 неравенства, №16 экономическая, №17 планиметрия, "
        "№18 параметры, №19 теория чисел). Верни ТОЛЬКО валидный JSON-объект без пояснений со следующими полями:\n"
        "- task_number: целое число из [13, 14, 15, 16, 17, 18, 19] (определи по 'Тип 13..19' или по смыслу задачи, по умолчанию 18).\n"
        "- title: краткое название или номер задачи (например, 'Тип 18 № 500411' или 'Тригонометрическое уравнение с отбором корней').\n"
        "- source: источник, если виден или угадывается по оформлению (например, 'РешуЕГЭ', 'ФИПИ', 'Ященко', 'Ларин', 'Школково', иначе '').\n"
        f"- methods: массив из 1–3 наиболее подходящих методов из списка: {', '.join(ALLOWED_METHODS)}.\n"
        "- difficulty: целое число от 1 до 5.\n"
        "- condition: точный текст условия на русском языке (склей переносы слов вроде 'ре-шение' -> 'решение'). "
        "Все математические формулы, переменные и выражения оборачивай в LaTeX $...$ (например: $x^4 + (a - 3)^2 = |x - a + 3| + |x + a - 3|$).\n"
        "- answer: ответ, если он есть на картинке (в формате $...$ если это формула), иначе ''.\n"
        "- link: если виден номер задания РешуЕГЭ (например '№ 500411'), сформируй 'https://ege.sdamgia.ru/problem?id=500411', иначе ''.\n"
    )


def _call_gemini(image_b64: str, mime_type: str, api_key: str, prompt: str) -> dict:
    body = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": mime_type, "data": image_b64}},
                ]
            }
        ],
        "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
    }
    models = ["gemini-3.5-flash-lite", "gemini-3.5-flash"]
    resp_data = None
    last_error = None
    for model in models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        try:
            resp_data = _post_json(url, body, {}, "Gemini API")
            break
        except RuntimeError as exc:
            last_error = str(exc)
            if "(404)" in last_error:
                continue
            raise
    if resp_data is None:
        raise RuntimeError(last_error or "Не удалось получить ответ от Gemini API.")
    try:
        text = resp_data["candidates"][0]["content"]["parts"][0]["text"]
        return _extract_json_object(text)
    except (KeyError, IndexError, TypeError, ValueError) as exc:
        raise RuntimeError("Не удалось разобрать ответ от Gemini API.") from exc


def _call_openai_compatible(
    image_b64: str, mime_type: str, api_key: str, prompt: str, base_url: str, model: str, label: str
) -> dict:
    endpoint = base_url.rstrip("/")
    if not endpoint.endswith("/chat/completions"):
        endpoint += "/chat/completions"
    body = {
        "model": model,
        "temperature": 0.1,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{image_b64}"}},
                ],
            }
        ],
    }
    headers = {"Authorization": f"Bearer {api_key}"} if api_key else {}
    resp_data = _post_json(endpoint, body, headers, label)
    try:
        text = resp_data["choices"][0]["message"]["content"]
        return _extract_json_object(text)
    except (KeyError, IndexError, TypeError, ValueError) as exc:
        raise RuntimeError(f"Не удалось разобрать ответ от {label}.") from exc


def _call_anthropic(image_b64: str, mime_type: str, api_key: str, prompt: str, model: str) -> dict:
    body = {
        "model": model,
        "max_tokens": 1500,
        "temperature": 0.1,
        "messages": [
            {
                "role": "user",
                "content": [
                    {
                        "type": "image",
                        "source": {"type": "base64", "media_type": mime_type, "data": image_b64},
                    },
                    {"type": "text", "text": prompt},
                ],
            }
        ],
    }
    headers = {"x-api-key": api_key, "anthropic-version": "2023-06-01"}
    resp_data = _post_json("https://api.anthropic.com/v1/messages", body, headers, "Anthropic API")
    try:
        text = "".join(b.get("text", "") for b in resp_data["content"] if b.get("type") == "text")
        return _extract_json_object(text)
    except (KeyError, TypeError, ValueError) as exc:
        raise RuntimeError("Не удалось разобрать ответ от Anthropic API.") from exc


def parse_problem_image(image_b64: str, mime_type: str, settings: dict) -> dict:
    """Отправляет изображение задачи в выбранный AI Vision API и возвращает структурированные поля."""
    prompt = _build_parse_prompt()
    provider = settings["provider"]
    api_key = settings["api_key"]

    if provider == "gemini":
        parsed = _call_gemini(image_b64, mime_type, api_key, prompt)
    elif provider == "openai":
        model = settings["custom_model"] or "gpt-4o-mini"
        parsed = _call_openai_compatible(
            image_b64, mime_type, api_key, prompt, "https://api.openai.com/v1", model, "OpenAI API"
        )
    elif provider == "openrouter":
        model = settings["custom_model"] or "google/gemini-2.5-flash"
        parsed = _call_openai_compatible(
            image_b64, mime_type, api_key, prompt, "https://openrouter.ai/api/v1", model, "OpenRouter API"
        )
    elif provider == "anthropic":
        model = settings["custom_model"] or "claude-3-5-haiku-latest"
        parsed = _call_anthropic(image_b64, mime_type, api_key, prompt, model)
    elif provider == "custom":
        base_url = settings["custom_base_url"]
        model = settings["custom_model"]
        if not base_url or not model:
            raise RuntimeError("Для своего провайдера укажи Base URL и название модели.")
        parsed = _call_openai_compatible(
            image_b64, mime_type, api_key, prompt, base_url, model, "Custom AI API"
        )
    else:
        raise RuntimeError(f"Неизвестный провайдер: {provider}")

    raw_methods = parsed.get("methods")
    if isinstance(raw_methods, list):
        methods = [str(m).strip() for m in raw_methods if str(m).strip() in ALLOWED_METHODS]
    else:
        single = str(parsed.get("method", "")).strip()
        methods = [single] if single in ALLOWED_METHODS else []
    if not methods:
        methods = ["Аналитический"]

    try:
        difficulty = max(1, min(5, int(parsed.get("difficulty", 3))))
    except (TypeError, ValueError):
        difficulty = 3

    try:
        task_number = int(parsed.get("task_number", 18))
    except (TypeError, ValueError):
        task_number = 18
    if task_number not in VALID_TASK_NUMBERS:
        task_number = 18

    return {
        "task_number": task_number,
        "title": str(parsed.get("title", "")).strip(),
        "source": str(parsed.get("source", "")).strip(),
        "method": ", ".join(methods),
        "methods": methods,
        "difficulty": difficulty,
        "condition": str(parsed.get("condition", "")).strip(),
        "answer": str(parsed.get("answer", "")).strip(),
        "link": str(parsed.get("link", "")).strip(),
    }


def split_methods(raw: str) -> list[str]:
    items: list[str] = []
    seen: set[str] = set()
    for part in str(raw or "").split(","):
        cleaned = part.strip()
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            items.append(cleaned)
    return items or ["Другое"]


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS problems (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_number INTEGER NOT NULL DEFAULT 18,
                title TEXT NOT NULL,
                source TEXT NOT NULL DEFAULT '',
                method TEXT NOT NULL DEFAULT 'Аналитический',
                difficulty INTEGER NOT NULL DEFAULT 3,
                status TEXT NOT NULL DEFAULT 'solved',
                solved_date TEXT NOT NULL,
                condition TEXT NOT NULL DEFAULT '',
                answer TEXT NOT NULL DEFAULT '',
                notes TEXT NOT NULL DEFAULT '',
                link TEXT NOT NULL DEFAULT '',
                solution_image TEXT NOT NULL DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        cols = {r["name"] for r in conn.execute("PRAGMA table_info(problems)").fetchall()}
        if "task_number" not in cols:
            conn.execute("ALTER TABLE problems ADD COLUMN task_number INTEGER NOT NULL DEFAULT 18")
        if "solution_image" not in cols:
            conn.execute("ALTER TABLE problems ADD COLUMN solution_image TEXT NOT NULL DEFAULT ''")
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS streak_days (
                day_date TEXT PRIMARY KEY
            )
            """
        )
        conn.commit()
    UPLOADS_DIR.mkdir(parents=True, exist_ok=True)


def parse_solution_images(raw: str) -> list[str]:
    text = str(raw or "").strip()
    if not text:
        return []
    if text.startswith("["):
        try:
            items = json.loads(text)
            if isinstance(items, list):
                return [str(x).strip() for x in items if str(x).strip()]
        except json.JSONDecodeError:
            pass
    return [text]


def row_to_dict(row: sqlite3.Row) -> dict:
    methods = split_methods(row["method"])
    images = parse_solution_images(row["solution_image"])
    return {
        "id": row["id"],
        "task_number": row["task_number"],
        "title": row["title"],
        "source": row["source"],
        "method": ", ".join(methods),
        "methods": methods,
        "difficulty": row["difficulty"],
        "status": row["status"],
        "solved_date": row["solved_date"],
        "condition": row["condition"],
        "answer": row["answer"],
        "notes": row["notes"],
        "link": row["link"],
        "solution_image": images[0] if images else "",
        "solution_images": images,
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def compute_stats(rows: list[sqlite3.Row], bonus_dates: set[str] | None = None) -> dict:
    total = len(rows)
    by_status = {s: 0 for s in VALID_STATUSES}
    by_method: dict[str, int] = {}
    by_task_number: dict[str, int] = {}
    solved_dates: set[str] = set(bonus_dates or set())
    last_7_days = 0

    today = date.today()
    week_ago = today - timedelta(days=6)

    for row in rows:
        status = row["status"]
        if status in by_status:
            by_status[status] += 1

        for m in split_methods(row["method"]):
            by_method[m] = by_method.get(m, 0) + 1

        tnum = str(row["task_number"])
        by_task_number[tnum] = by_task_number.get(tnum, 0) + 1

        if status in ("solved", "with_hint") and row["solved_date"]:
            solved_dates.add(row["solved_date"])
            try:
                d = date.fromisoformat(row["solved_date"])
                if week_ago <= d <= today:
                    last_7_days += 1
            except ValueError:
                pass

    # Подсчёт текущей серии дней (стрик)
    streak = 0
    check_day = today
    if check_day.isoformat() not in solved_dates:
        yesterday = today - timedelta(days=1)
        if yesterday.isoformat() in solved_dates:
            check_day = yesterday

    while check_day.isoformat() in solved_dates:
        streak += 1
        check_day -= timedelta(days=1)

    return {
        "total": total,
        "by_status": by_status,
        "by_method": by_method,
        "by_task_number": by_task_number,
        "last_7_days": last_7_days,
        "streak": streak,
    }


def validate_payload(data: dict) -> tuple[dict | None, str | None]:
    title = str(data.get("title", "")).strip()
    if not title:
        return None, "Название задачи обязательно."

    status = str(data.get("status", "solved")).strip()
    if status not in VALID_STATUSES:
        return None, "Некорректный статус задачи."

    try:
        difficulty = int(data.get("difficulty", 3))
    except (TypeError, ValueError):
        difficulty = 3
    difficulty = max(1, min(5, difficulty))

    solved_date = str(data.get("solved_date", "")).strip() or date.today().isoformat()
    try:
        date.fromisoformat(solved_date)
    except ValueError:
        return None, "Некорректный формат даты (нужен ГГГГ-ММ-ДД)."

    try:
        task_number = int(data.get("task_number", 18))
    except (TypeError, ValueError):
        return None, "Некорректный номер задания."
    if task_number not in VALID_TASK_NUMBERS:
        return None, "Номер задания должен быть из второй части ЕГЭ (13–19)."

    raw_methods = data.get("methods")
    if isinstance(raw_methods, list):
        methods = split_methods(",".join(str(m) for m in raw_methods))
    else:
        methods = split_methods(str(data.get("method", "Аналитический")))

    raw_images = data.get("solution_images")
    if isinstance(raw_images, list):
        images = [str(x).strip() for x in raw_images if str(x).strip()]
    else:
        images = parse_solution_images(str(data.get("solution_image", "")))

    cleaned = {
        "task_number": task_number,
        "title": title,
        "source": str(data.get("source", "")).strip(),
        "method": ", ".join(methods),
        "difficulty": difficulty,
        "status": status,
        "solved_date": solved_date,
        "condition": str(data.get("condition", "")).strip(),
        "answer": str(data.get("answer", "")).strip(),
        "notes": str(data.get("notes", "")).strip(),
        "link": str(data.get("link", "")).strip(),
        "solution_image": json.dumps(images, ensure_ascii=False) if images else "",
    }
    return cleaned, None


class TrackerHandler(BaseHTTPRequestHandler):
    server_version = "ParameterTracker/1.0"

    def log_message(self, format: str, *args) -> None:
        # Компактный лог в консоль
        print(f"[{self.log_date_time_string()}] {format % args}")

    def send_json(self, status: int, payload: object) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def read_json_body(self) -> dict | None:
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            return None
        if length <= 0 or length > 80_000_000:
            return None
        raw = self.rfile.read(length)
        try:
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            return None
        return data if isinstance(data, dict) else None

    def serve_static(self, rel_path: str) -> None:
        if rel_path in ("", "/"):
            rel_path = "index.html"
        else:
            rel_path = rel_path.lstrip("/")

        target = (STATIC_DIR / rel_path).resolve()
        if not str(target).startswith(str(STATIC_DIR.resolve())) or not target.is_file():
            self.send_error(HTTPStatus.NOT_FOUND, "File not found")
            return

        mime_type, _ = mimetypes.guess_type(str(target))
        if mime_type is None:
            mime_type = "application/octet-stream"
        if mime_type.startswith("text/") or mime_type in ("application/javascript", "application/json"):
            mime_type += "; charset=utf-8"

        data = target.read_bytes()
        self.send_response(HTTPStatus.OK)
        self.send_header("Content-Type", mime_type)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/problems":
            qs = parse_qs(parsed.query)
            search = qs.get("q", [""])[0].strip().lower()
            status_filter = qs.get("status", [""])[0].strip()
            method_filter = qs.get("method", [""])[0].strip()
            section = qs.get("section", [""])[0].strip()
            task_num_str = qs.get("task_number", [""])[0].strip()
            sort = qs.get("sort", ["date_desc"])[0].strip()

            order_map = {
                "date_desc": "solved_date DESC, id DESC",
                "date_asc": "solved_date ASC, id ASC",
                "diff_desc": "difficulty DESC, solved_date DESC",
                "diff_asc": "difficulty ASC, solved_date DESC",
            }
            order_sql = order_map.get(sort, "solved_date DESC, id DESC")

            with get_connection() as conn:
                rows = conn.execute(f"SELECT * FROM problems ORDER BY {order_sql}").fetchall()

            filtered = []
            for row in rows:
                if section == "params" and row["task_number"] != 18:
                    continue
                if section == "part2" and row["task_number"] not in PART2_TASK_NUMBERS:
                    continue
                if task_num_str:
                    try:
                        if row["task_number"] != int(task_num_str):
                            continue
                    except ValueError:
                        pass
                if status_filter and row["status"] != status_filter:
                    continue
                if method_filter and method_filter not in split_methods(row["method"]):
                    continue
                if search:
                    haystack = " ".join(
                        [
                            row["title"],
                            row["source"],
                            row["method"],
                            row["condition"],
                            row["answer"],
                            row["notes"],
                        ]
                    ).lower()
                    if search not in haystack:
                        continue
                filtered.append(row_to_dict(row))

            self.send_json(HTTPStatus.OK, {"problems": filtered})
            return

        if path == "/api/stats":
            qs = parse_qs(parsed.query)
            section = qs.get("section", [""])[0].strip()
            task_num_str = qs.get("task_number", [""])[0].strip()
            with get_connection() as conn:
                rows = conn.execute("SELECT * FROM problems").fetchall()
                bonus_rows = conn.execute("SELECT day_date FROM streak_days").fetchall()
            bonus_dates = {r["day_date"] for r in bonus_rows}
            if task_num_str:
                try:
                    tnum = int(task_num_str)
                    rows = [r for r in rows if r["task_number"] == tnum]
                except ValueError:
                    pass
            elif section == "params":
                rows = [r for r in rows if r["task_number"] == 18]
            elif section == "part2":
                rows = [r for r in rows if r["task_number"] in PART2_TASK_NUMBERS]
            self.send_json(HTTPStatus.OK, compute_stats(rows, bonus_dates))
            return

        if path == "/api/export":
            with get_connection() as conn:
                rows = conn.execute("SELECT * FROM problems ORDER BY solved_date DESC, id DESC").fetchall()
                streak_rows = conn.execute("SELECT day_date FROM streak_days ORDER BY day_date DESC").fetchall()
            payload = {
                "exported_at": datetime.now().isoformat(timespec="seconds"),
                "problems": [row_to_dict(r) for r in rows],
                "streak_days": [r["day_date"] for r in streak_rows],
            }
            body = json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8")
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header(
                "Content-Disposition",
                f'attachment; filename="parameters-backup-{date.today().isoformat()}.json"',
            )
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if path == "/api/settings":
            s = get_ai_settings()
            self.send_json(
                HTTPStatus.OK,
                {
                    "has_api_key": bool(s["api_key"]) or s["provider"] == "custom",
                    "provider": s["provider"],
                    "custom_base_url": s["custom_base_url"],
                    "custom_model": s["custom_model"],
                },
            )
            return

        if path.startswith("/uploads/"):
            rel_name = path[len("/uploads/"):].lstrip("/")
            target = (UPLOADS_DIR / rel_name).resolve()
            if not str(target).startswith(str(UPLOADS_DIR.resolve())) or not target.is_file():
                self.send_error(HTTPStatus.NOT_FOUND, "File not found")
                return
            mime_type, _ = mimetypes.guess_type(str(target))
            data = target.read_bytes()
            self.send_response(HTTPStatus.OK)
            self.send_header("Content-Type", mime_type or "application/octet-stream")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return

        if path.startswith("/api/"):
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
            return

        self.serve_static(path)

    def do_POST(self) -> None:
        parsed = urlparse(self.path)

        if parsed.path == "/api/upload-solution":
            data = self.read_json_body()
            if data is None:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Слишком большой файл или некорректный запрос."})
                return
            raw_image = str(data.get("image_base64", "")).strip()
            mime_type = str(data.get("mime_type", "image/png")).strip() or "image/png"
            if raw_image.startswith("data:") and "," in raw_image:
                header, raw_image = raw_image.split(",", 1)
                if ";" in header and ":" in header:
                    mime_type = header.split(":", 1)[1].split(";", 1)[0]
            if not raw_image:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Изображение не передано."})
                return
            ext_map = {
                "image/png": ".png",
                "image/jpeg": ".jpg",
                "image/jpg": ".jpg",
                "image/webp": ".webp",
                "image/gif": ".gif",
            }
            ext = ext_map.get(mime_type.lower(), ".png")
            try:
                img_bytes = base64.b64decode(raw_image)
            except Exception:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Некорректные данные изображения."})
                return
            UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
            filename = f"sol_{uuid.uuid4().hex[:12]}{ext}"
            (UPLOADS_DIR / filename).write_bytes(img_bytes)
            self.send_json(HTTPStatus.CREATED, {"path": f"/uploads/{filename}"})
            return

        if parsed.path == "/api/settings":
            data = self.read_json_body()
            if data is None:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Некорректный JSON."})
                return

            provider = str(data.get("provider", "gemini")).strip().lower()
            if provider not in VALID_PROVIDERS:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Некорректный провайдер."})
                return

            cfg = load_config()
            cfg["ai_provider"] = provider

            if "api_key" in data:
                api_key = str(data.get("api_key", "")).strip()
                if api_key:
                    cfg["api_key"] = api_key
                    if provider == "gemini":
                        cfg["gemini_api_key"] = api_key
                elif data.get("clear_key"):
                    cfg.pop("api_key", None)
                    cfg.pop("gemini_api_key", None)
            elif "gemini_api_key" in data:
                api_key = str(data.get("gemini_api_key", "")).strip()
                if api_key:
                    cfg["api_key"] = api_key
                    cfg["gemini_api_key"] = api_key

            cfg["custom_base_url"] = str(data.get("custom_base_url", "")).strip()
            cfg["custom_model"] = str(data.get("custom_model", "")).strip()
            save_config(cfg)

            s = get_ai_settings()
            self.send_json(
                HTTPStatus.OK,
                {
                    "has_api_key": bool(s["api_key"]) or s["provider"] == "custom",
                    "provider": s["provider"],
                    "custom_base_url": s["custom_base_url"],
                    "custom_model": s["custom_model"],
                },
            )
            return

        if parsed.path == "/api/parse-image":
            data = self.read_json_body()
            if data is None:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Слишком большой файл или некорректный запрос."})
                return

            s = get_ai_settings()
            if not s["api_key"] and s["provider"] != "custom":
                self.send_json(
                    HTTPStatus.BAD_REQUEST,
                    {"error": "Не задан API-ключ нейросети. Укажи его в настройках распознавания (кнопка 🔑)."},
                )
                return

            raw_image = str(data.get("image_base64", "")).strip()
            mime_type = str(data.get("mime_type", "image/png")).strip() or "image/png"
            if raw_image.startswith("data:") and "," in raw_image:
                header, raw_image = raw_image.split(",", 1)
                if ";" in header and ":" in header:
                    mime_type = header.split(":", 1)[1].split(";", 1)[0]

            if not raw_image:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Изображение не передано."})
                return

            try:
                result = parse_problem_image(raw_image, mime_type, s)
            except RuntimeError as exc:
                self.send_json(HTTPStatus.BAD_GATEWAY, {"error": str(exc)})
                return

            self.send_json(HTTPStatus.OK, {"parsed": result})
            return

        if parsed.path == "/api/problems":
            data = self.read_json_body()
            if data is None:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Некорректный JSON."})
                return

            cleaned, err = validate_payload(data)
            if err or cleaned is None:
                self.send_json(HTTPStatus.BAD_REQUEST, {"error": err})
                return

            now = datetime.now().isoformat(timespec="seconds")
            with get_connection() as conn:
                cur = conn.execute(
                    """
                    INSERT INTO problems
                    (task_number, title, source, method, difficulty, status, solved_date, condition, answer, notes, link, solution_image, created_at, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        cleaned["task_number"],
                        cleaned["title"],
                        cleaned["source"],
                        cleaned["method"],
                        cleaned["difficulty"],
                        cleaned["status"],
                        cleaned["solved_date"],
                        cleaned["condition"],
                        cleaned["answer"],
                        cleaned["notes"],
                        cleaned["link"],
                        cleaned["solution_image"],
                        now,
                        now,
                    ),
                )
                conn.commit()
                row = conn.execute("SELECT * FROM problems WHERE id = ?", (cur.lastrowid,)).fetchone()

            self.send_json(HTTPStatus.CREATED, {"problem": row_to_dict(row)})
            return

        if parsed.path == "/api/demo":
            qs = parse_qs(parsed.query)
            section = qs.get("section", ["params"])[0].strip()
            now = datetime.now().isoformat(timespec="seconds")
            today = date.today()
            if section == "part2":
                demos = [
                    {
                        "task_number": 13,
                        "title": "Тригонометрическое уравнение с отбором корней",
                        "source": "ФИПИ / РешуЕГЭ",
                        "method": "Тригонометрия",
                        "difficulty": 2,
                        "status": "solved",
                        "solved_date": today.isoformat(),
                        "condition": "а) Решите уравнение $2\\cos^2 x - \\sin x - 1 = 0$.\nб) Найдите все корни на отрезке $[\\pi; \\frac{5\\pi}{2}]$.",
                        "answer": "а) $(-1)^k \\frac{\\pi}{6} + \\pi k$, $-\\frac{\\pi}{2} + 2\\pi n$; б) $\\frac{3\\pi}{2}, \\frac{11\\pi}{6}, \\frac{13\\pi}{6}$",
                        "notes": "Не забыть аккуратно отметить дугу на окружности и подписать границы.",
                        "link": "",
                    },
                    {
                        "task_number": 15,
                        "title": "Логарифмическое неравенство с переменным основанием",
                        "source": "Сборник Ященко",
                        "method": "Метод интервалов / рационализация",
                        "difficulty": 3,
                        "status": "with_hint",
                        "solved_date": (today - timedelta(days=1)).isoformat(),
                        "condition": "Решите неравенство $\\log_{x-1}(x^2 - 5x + 6) \\le 1$.",
                        "answer": "$(1; 2) \\cup (3; 4]$",
                        "notes": "Обязательно выписать ОДЗ до рационализации: $x - 1 > 0, x - 1 \\ne 1, x^2 - 5x + 6 > 0$.",
                        "link": "",
                    },
                    {
                        "task_number": 16,
                        "title": "Кредит с дифференцированными платежами",
                        "source": "РешуЕГЭ",
                        "method": "Кредиты / аннуитет / дифф.",
                        "difficulty": 3,
                        "status": "to_review",
                        "solved_date": (today - timedelta(days=2)).isoformat(),
                        "condition": "В июле планируется взять кредит на 10 лет под $r\\%$ годовых. Долг уменьшается равномерно. Найдите $r$, если общая сумма выплат на 65% больше суммы кредита.",
                        "answer": "$r = 11.8\\%$",
                        "notes": "Перепроверить формулу суммы арифметической прогрессии для процентов.",
                        "link": "",
                    },
                ]
            else:
                demos = [
                    {
                        "task_number": 18,
                        "title": "№18 ЕГЭ: Два различных корня с модулем",
                        "source": "ФИПИ / РешуЕГЭ",
                        "method": "Графический (xOa)",
                        "difficulty": 3,
                        "status": "solved",
                        "solved_date": today.isoformat(),
                        "condition": "Найдите все значения параметра $a$, при каждом из которых уравнение $|x^2 - 4| = a(x - 2)$ имеет ровно два различных корня.",
                        "answer": "$a \\in (-4; 0) \\cup (4; +\\infty)$",
                        "notes": "Построить график $y = |x^2 - 4|$ и семейство прямых, проходящих через точку $(2; 0)$. Проверить касание с параболой.",
                        "link": "",
                    },
                    {
                        "task_number": 18,
                        "title": "Симметрия корней: единственное решение",
                        "source": "Вариант Ларина",
                        "method": "Симметрия / инвариантность",
                        "difficulty": 4,
                        "status": "with_hint",
                        "solved_date": (today - timedelta(days=1)).isoformat(),
                        "condition": "При каких значениях параметра $a$ уравнение $x^4 + (a - 2)x^2 + a^2 - 1 = 0$ имеет ровно три различных корня?",
                        "answer": "$a = 1$",
                        "notes": "Если $x_0$ — корень, то $-x_0$ тоже корень. Для нечётного числа корней обязательно $x = 0$ должен быть корнем, но подстановку нужно проверять на достаточность!",
                        "link": "",
                    },
                    {
                        "task_number": 18,
                        "title": "Система с окружностью и прямой",
                        "source": "Сборник Ященко",
                        "method": "Графический (xOy)",
                        "difficulty": 3,
                        "status": "to_review",
                        "solved_date": (today - timedelta(days=3)).isoformat(),
                        "condition": "Найдите все $a$, при которых система $(x - a)^2 + (y - 1)^2 = 4$ и $|x| + |y| = 3$ имеет ровно два решения.",
                        "answer": "",
                        "notes": "Квадрат с вершинами $(\\pm 3; 0), (0; \\pm 3)$ и окружность радиуса 2, центр движется по прямой $y = 1$. Дорешать аккуратно случаи касания сторон.",
                        "link": "",
                    },
                ]
            with get_connection() as conn:
                for item in demos:
                    conn.execute(
                        """
                        INSERT INTO problems
                        (task_number, title, source, method, difficulty, status, solved_date, condition, answer, notes, link, created_at, updated_at)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (
                            item["task_number"],
                            item["title"],
                            item["source"],
                            item["method"],
                            item["difficulty"],
                            item["status"],
                            item["solved_date"],
                            item["condition"],
                            item["answer"],
                            item["notes"],
                            item["link"],
                            now,
                            now,
                        ),
                    )
                conn.commit()
            self.send_json(HTTPStatus.CREATED, {"ok": True})
            return

        self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})

    def do_PUT(self) -> None:
        parsed = urlparse(self.path)
        if not parsed.path.startswith("/api/problems/"):
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
            return

        try:
            problem_id = int(parsed.path.rsplit("/", 1)[-1])
        except ValueError:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Некорректный ID."})
            return

        data = self.read_json_body()
        if data is None:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Некорректный JSON."})
            return

        cleaned, err = validate_payload(data)
        if err or cleaned is None:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": err})
            return

        now = datetime.now().isoformat(timespec="seconds")
        with get_connection() as conn:
            existing = conn.execute("SELECT id FROM problems WHERE id = ?", (problem_id,)).fetchone()
            if not existing:
                self.send_json(HTTPStatus.NOT_FOUND, {"error": "Задача не найдена."})
                return

            conn.execute(
                """
                UPDATE problems
                SET task_number = ?, title = ?, source = ?, method = ?, difficulty = ?, status = ?,
                    solved_date = ?, condition = ?, answer = ?, notes = ?, link = ?, solution_image = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    cleaned["task_number"],
                    cleaned["title"],
                    cleaned["source"],
                    cleaned["method"],
                    cleaned["difficulty"],
                    cleaned["status"],
                    cleaned["solved_date"],
                    cleaned["condition"],
                    cleaned["answer"],
                    cleaned["notes"],
                    cleaned["link"],
                    cleaned["solution_image"],
                    now,
                    problem_id,
                ),
            )
            conn.commit()
            row = conn.execute("SELECT * FROM problems WHERE id = ?", (problem_id,)).fetchone()

        self.send_json(HTTPStatus.OK, {"problem": row_to_dict(row)})

    def do_DELETE(self) -> None:
        parsed = urlparse(self.path)
        if not parsed.path.startswith("/api/problems/"):
            self.send_json(HTTPStatus.NOT_FOUND, {"error": "Endpoint not found"})
            return

        try:
            problem_id = int(parsed.path.rsplit("/", 1)[-1])
        except ValueError:
            self.send_json(HTTPStatus.BAD_REQUEST, {"error": "Некорректный ID."})
            return

        with get_connection() as conn:
            cur = conn.execute("DELETE FROM problems WHERE id = ?", (problem_id,))
            conn.commit()
            if cur.rowcount == 0:
                self.send_json(HTTPStatus.NOT_FOUND, {"error": "Задача не найдена."})
                return

        self.send_json(HTTPStatus.OK, {"deleted": problem_id})


def main() -> None:
    init_db()
    server = ThreadingHTTPServer((HOST, PORT), TrackerHandler)
    print(f"Трекер параметров запущен: http://{HOST}:{PORT}")
    print(f"База данных: {DB_PATH}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nСервер остановлен.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
