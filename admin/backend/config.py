# config.py
import os
from dotenv import load_dotenv

# Tylko lokalnie ładujemy .env.dev / .env.prod, jeśli istnieją
ci_env = os.getenv("CI_ENV")
if not os.getenv("CI"):  # czyli nie jesteśmy na CI/CD
    env_file = ".env.prod" if ci_env == "production" else ".env.dev"
    if os.path.exists(env_file):
        load_dotenv(env_file)

# Klucze JWT
ADMIN_SECRET_KEY = os.environ.get("ADMIN_SECRET_KEY")
ADMIN_RESET_SECRET_KEY = os.environ.get("ADMIN_RESET_SECRET_KEY")
USER_SECRET_KEY = os.environ.get("USER_SECRET_KEY")
ALGORITHM = "HS256"

# SMTP
SMTP_HOST = os.environ.get("SMTP_HOST")
SMTP_PORT = int(os.environ.get("SMTP_PORT", 587))
SMTP_USER = os.environ.get("SMTP_USER")
SMTP_PASSWORD = os.environ.get("SMTP_PASSWORD")
SENDER_EMAIL = os.environ.get("SENDER_EMAIL")

# Inne
DATABASE_URL = os.environ.get("DATABASE_URL")
SUPER_ADMIN_LOGIN = os.environ.get("SUPER_ADMIN_LOGIN", "admin@groupadmin.pl")
GAME_API_KEY = os.environ.get("GAME_API_KEY", "change-me-in-production")
GOOGLE_WEB_CLIENT_ID = os.environ.get(
    "GOOGLE_WEB_CLIENT_ID",
    "36521225136-oegdbkku2blqvcupeiif55r67f354dnp.apps.googleusercontent.com",
)

# Rate limiting (defaults are generous; override in env)
# Rate limiting toggle: disabled by default unless explicitly enabled
ENABLE_RATE_LIMIT = os.environ.get("ENABLE_RATE_LIMIT", "0") == "1"
DISABLE_RATE_LIMIT = not ENABLE_RATE_LIMIT
RATE_LIMIT_LOGIN_PER_MIN = int(os.environ.get("RATE_LIMIT_LOGIN_PER_MIN", 30))
RATE_LIMIT_RESET_PER_MIN = int(os.environ.get("RATE_LIMIT_RESET_PER_MIN", 15))
RATE_LIMIT_LIST_PER_MIN = int(os.environ.get("RATE_LIMIT_LIST_PER_MIN", 240))
RATE_LIMIT_DOWNLOAD_PER_MIN = int(os.environ.get("RATE_LIMIT_DOWNLOAD_PER_MIN", 240))
