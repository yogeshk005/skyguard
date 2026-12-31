import os
import re
import secrets
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from dotenv import load_dotenv
BASE_DIR = Path(__file__).resolve().parents[1]
# Prefer explicit backend settings, then fall back to credentials pulled by
# `neon init` into the repository root. Existing process environment wins both.
load_dotenv(BASE_DIR / ".env", override=False)
load_dotenv(BASE_DIR.parent / ".env.local", override=False)
DB_PATH = Path(os.getenv("DATABASE_PATH", str(BASE_DIR / "data" / "skyguard.db")))
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "")
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
OLLAMA_BASE_URL = os.getenv("OLLAMA_BASE_URL", "http://127.0.0.1:11434")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "qwen2.5-coder:3b")
JWT_SECRET = os.getenv("JWT_SECRET", "").strip()
if (not JWT_SECRET or JWT_SECRET.startswith("replace-with-")) and APP_ENV not in {"prod", "production"}:
    # A per-process random secret keeps local development convenient without a
    # predictable signing key. Local sessions expire on backend restart.
    JWT_SECRET = secrets.token_urlsafe(48)
TOKEN_TTL_HOURS = int(os.getenv("TOKEN_TTL_HOURS", "24"))
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
CORS_ORIGINS = [x.strip() for x in os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",") if x.strip()]
ALLOWED_HOSTS = [x.strip().lower() for x in os.getenv("ALLOWED_HOSTS", "localhost,127.0.0.1").split(",") if x.strip()]
MAX_REQUEST_BYTES = int(os.getenv("MAX_REQUEST_BYTES", "35000000"))


def validate_runtime_config():
    """Require explicit secrets, PostgreSQL, and exact public origins in production."""
    production = APP_ENV in {"prod", "production"}
    if production and (len(JWT_SECRET) < 32 or JWT_SECRET.startswith("replace-with-")):
        raise RuntimeError(
            "Set JWT_SECRET in backend/.env to a unique random value of at least 32 characters. "
            "Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(48))\""
        )
    if production and not DATABASE_URL.startswith(("postgres://", "postgresql://")):
        raise RuntimeError(
            "Production requires DATABASE_URL to point to PostgreSQL. SQLite is supported for local development only."
        )
    if production:
        database_url = urlsplit(DATABASE_URL)
        ssl_modes = parse_qs(database_url.query).get("sslmode", [])
        if not ssl_modes or ssl_modes[0] not in {"require", "verify-ca", "verify-full"}:
            raise RuntimeError("Production DATABASE_URL must require TLS with sslmode=require, verify-ca, or verify-full.")
        if not CORS_ORIGINS or any(origin == "*" for origin in CORS_ORIGINS):
            raise RuntimeError("Production requires explicit CORS_ORIGINS; wildcard origins are not allowed.")
        for origin in CORS_ORIGINS:
            parsed = urlsplit(origin)
            if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment:
                raise RuntimeError("Every production CORS_ORIGINS entry must be an exact HTTPS origin without a path.")
            if parsed.hostname in {"localhost", "127.0.0.1", "::1"}:
                raise RuntimeError("Localhost origins are not allowed in production CORS_ORIGINS.")
        if not ALLOWED_HOSTS or "*" in ALLOWED_HOSTS or any(
            host in {"localhost", "127.0.0.1", "::1"} or not re.fullmatch(r"[A-Za-z0-9.-]+(?::\d{1,5})?", host)
            for host in ALLOWED_HOSTS
        ):
            raise RuntimeError("Production requires exact public API hostnames in ALLOWED_HOSTS.")
