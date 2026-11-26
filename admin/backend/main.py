from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import uvicorn

# Inicjalizacja środowiska (.env) i bazy
import config  # uruchamia load_dotenv
from utils.db_maintenance import ensure_database
from utils.logger import logger
from utils.log_redaction import install_access_log_filter, redact_path

# Importy routerów
from services.admin_auth.router import router as auth_router
from services.user_management.router import router as user_router
from services.facility_management.router import router as facility_router
from services.calendar_management.router import router as event_router
from services.user_auth.router import router as user_auth_router
from services.announcement_service.router import router as announcement_router
from services.user_portal.router import router as user_portal_router
from services.admin_materials.router import router as materials_router
from services.quiz_service.router import admin_router as quiz_admin_router, user_router as quiz_user_router
from services.lesson_service.router import admin_router as lesson_admin_router, user_router as lesson_user_router
from services.mobile_app.router import admin_router as mobile_admin_router, public_router as mobile_public_router
from services.mailing.router import router as mailing_router
from services.level_service.router import router as level_router, public_router as level_public_router
from services.topic_template_service.router import router as topic_template_router
from services.event_template_service.router import router as event_template_router
from services.billing.router import router as billing_router
from services.leaderboard_service.router import public_router as leaderboard_public_router, admin_router as leaderboard_admin_router
from services.minigame_service.router import v1_public_router as minigames_v1_public_router, admin_router as minigames_admin_router
from services.workforce.router import admin_router as workforce_admin_router, user_router as workforce_user_router
from services.workforce.invitations import public_router as workforce_public_invitations_router
from services.platform.router import auth_router as platform_auth_router, router as platform_router
from services.public_signup.router import router as public_signup_router
from services.document_templates.router import router as document_templates_router, public_router as public_documents_router
from services.institution.router import admin_router as institution_admin_router, user_router as institution_user_router
from services.programs.router import router as programs_router
from services.lineups.router import (
    admin_router as lineups_admin_router,
    schedule_router as lineups_schedule_router,
    user_router as lineups_user_router,
)
from services.mock_config.middleware import mock_config_middleware
from services.mock_config.router import router as mock_config_router

# Inicjalizacja aplikacji
app = FastAPI()
logger.info("GroupAdmin API booting…")
install_access_log_filter()

# ————— Middleware —————
@app.middleware("http")
async def log_requests(request: Request, call_next):
    path = redact_path(request.url.path)
    logger.info("%s %s", request.method, path)
    try:
        response = await call_next(request)
        logger.info("Completed %s %s with status %s",
                    request.method, path, response.status_code)
        return response
    except Exception:
        logger.exception("Unhandled error during %s %s",
                         request.method, path)
        raise


@app.middleware("http")
async def security_headers(request: Request, call_next):
    """Add common security headers to all responses.
    Avoid overly strict CSP to not break Swagger UI; still add core headers.
    """
    response = await call_next(request)
    # Basic anti-MIME sniffing
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    # Clickjacking protection
    response.headers.setdefault("X-Frame-Options", "DENY")
    # Referrer policy
    response.headers.setdefault("Referrer-Policy", "no-referrer")
    # HSTS only for HTTPS
    if request.url.scheme == "https":
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload")
    return response

# Mocki rejestrujemy przed CORS, żeby CORS został na zewnątrz i opakował podmienioną odpowiedź.
app.middleware("http")(mock_config_middleware)

# ————— Testowy endpoint —————
@app.get("/ping")
def ping():
    print("PING handler hit")   # goły print do STDOUT
    logger.info("PING via logger")
    return {"ok": True}

# ————— CORS —————
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:4100",
        "http://127.0.0.1:4100",
        "https://groupadmin.fullstag.pl",
        "https://demo.artandtech.pl",
        "https://groupadmin.artandtech.pl"
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    allow_headers=[
        "Authorization", "Content-Type", "Range",
        "Accept", "Accept-Encoding", "User-Agent", "Origin"
    ],
    expose_headers=[
       "Content-Disposition", "ETag", "Content-Length", "Last-Modified", "Content-Type",
       "Content-Range", "Accept-Ranges"
    ],
)

logger.debug("Starting application and initializing database")
ensure_database()

# ————— Routery —————
app.include_router(auth_router)
app.include_router(user_router)
app.include_router(facility_router)
app.include_router(event_router)
app.include_router(user_auth_router)
app.include_router(announcement_router)
app.include_router(user_portal_router)
app.include_router(materials_router)
app.include_router(quiz_admin_router)
app.include_router(quiz_user_router)
app.include_router(lesson_admin_router)
app.include_router(lesson_user_router)
app.include_router(mobile_admin_router)
app.include_router(mobile_public_router)
app.include_router(mailing_router)
app.include_router(level_router)
app.include_router(level_public_router)
app.include_router(topic_template_router)
app.include_router(event_template_router)
app.include_router(billing_router)
app.include_router(leaderboard_public_router)
app.include_router(leaderboard_admin_router)
app.include_router(minigames_v1_public_router)
app.include_router(minigames_admin_router)
app.include_router(workforce_admin_router)
app.include_router(workforce_user_router)
app.include_router(workforce_public_invitations_router)
app.include_router(platform_auth_router)
app.include_router(platform_router)
app.include_router(public_signup_router)
app.include_router(document_templates_router)
app.include_router(public_documents_router)
app.include_router(institution_admin_router)
app.include_router(institution_user_router)
app.include_router(programs_router)
app.include_router(lineups_admin_router)
app.include_router(lineups_user_router)
app.include_router(lineups_schedule_router)
app.include_router(mock_config_router)


# ————— Start serwera —————
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True,       # jeden proces (diagnostyka)
        access_log=True,
        log_level="info",
        log_config=None,    # NIE pozwalaj uvicornowi podmieniać loggerów
    )
