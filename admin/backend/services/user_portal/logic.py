from sqlalchemy.orm import Session
from models import User
from services.announcement_service.logic import get_announcements_for_facility


def announcements_for_user(user: User, db: Session):
    return get_announcements_for_facility(user.facility_code, db)
