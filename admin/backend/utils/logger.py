# utils/logger.py
import logging
import sys

# Spróbuj użyć colorlog; jeśli brak, spadniemy do zwykłego formattera
try:
    from colorlog import ColoredFormatter
    USE_COLOR = sys.stdout.isatty()  # koloruj tylko jeśli TTY (np. terminal)
except Exception:
    ColoredFormatter = None
    USE_COLOR = False

# Zbuduj handler na stdout
handler = logging.StreamHandler(sys.stdout)

if ColoredFormatter and USE_COLOR:
    # Kolorowanie poziomów + czytelny układ
    formatter = ColoredFormatter(
        # Używamy %(log_color)s dla levelname, a dodatkowo kolorujemy name i message
        "%(asctime)s [%(log_color)s%(levelname)s%(reset)s] "
        "%(cyan)s%(name)s%(reset)s: %(message_log_color)s%(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        log_colors={
            "DEBUG":    "cyan",
            "INFO":     "green",
            "WARNING":  "yellow",
            "ERROR":    "red",
            "CRITICAL": "bold_red",
        },
        secondary_log_colors={
            # Nazwa loggera (np. groupadmin, uvicorn) – cyjan
            "name": {
                "DEBUG":    "cyan",
                "INFO":     "cyan",
                "WARNING":  "cyan",
                "ERROR":    "cyan",
                "CRITICAL": "cyan",
            },
            # Komunikat (message) – osobne kolory, inne niż nagłówek
            "message": {
                "DEBUG":    "white",
                "INFO":     "white",
                "WARNING":  "yellow",
                "ERROR":    "red",
                "CRITICAL": "bold_red",
            },
        },
        style="%",  # ważne: używamy % a nie {}
    )
else:
    # Fallback bez kolorów
    formatter = logging.Formatter(
        "%(asctime)s [%(levelname)s] %(name)s: %(message)s"
    )

handler.setFormatter(formatter)

# Twarde przejęcie konfiguracji root loggera
root = logging.getLogger()
# Czyścimy istniejące handlery (równoważne basicConfig(..., force=True))
for h in list(root.handlers):
    root.removeHandler(h)
root.addHandler(handler)
root.setLevel(logging.INFO)

# Twój logger aplikacyjny
logger = logging.getLogger("groupadmin")
logger.setLevel(logging.INFO)
logger.propagate = True

# Ucisz hałas
logging.getLogger("sqlalchemy").setLevel(logging.ERROR)
logging.getLogger("alembic").setLevel(logging.ERROR)

# Spraw, by uvicorn logował do roota (czyli też kolorowo)
for name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
    lg = logging.getLogger(name)
    lg.setLevel(logging.INFO)
    lg.propagate = True
