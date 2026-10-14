import os
import time

from database import SessionLocal
from utils.logger import logger

from .notifications import dispatch_queued_pushes


def run() -> None:
    interval = max(5, int(os.getenv("PUSH_WORKER_INTERVAL_SECONDS", "15")))
    batch_size = max(1, min(int(os.getenv("PUSH_WORKER_BATCH_SIZE", "100")), 500))
    logger.info("Notification worker started (interval=%ss, batch=%s)", interval, batch_size)
    while True:
        db = SessionLocal()
        try:
            result = dispatch_queued_pushes(db, batch_size)
            if result.get("sent") or result.get("failed") or result.get("retried"):
                logger.info("Notification worker result: %s", result)
        except Exception:
            db.rollback()
            logger.exception("Notification worker iteration failed")
        finally:
            db.close()
        time.sleep(interval)


if __name__ == "__main__":
    run()
