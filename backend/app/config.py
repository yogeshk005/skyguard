import os
import secrets
from pathlib import Path
from dotenv import load_dotenv
load_dotenv()
BASE_DIR = Path(__file__).resolve().parents[1]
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


def validate_runtime_config():
    """Fail closed when authentication or deployment mode is unsafe."""
    if APP_ENV in {"prod", "production"} and (len(JWT_SECRET) < 32 or JWT_SECRET.startswith("replace-with-")):
        raise RuntimeError(
            "Set JWT_SECRET in backend/.env to a unique random value of at least 32 characters. "
            "Generate one with: python -c \"import secrets; print(secrets.token_urlsafe(48))\""
        )
    if APP_ENV in {"prod", "production"}:
        raise RuntimeError(
            "Public production startup is still disabled until distributed rate limiting, "
            "hardened response headers, and deployment security controls are implemented. "
            "PostgreSQL support is available, but the production gate remains enabled."
        )
