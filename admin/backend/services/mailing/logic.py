from __future__ import annotations
from collections.abc import Iterable
from typing import List

from fastapi import BackgroundTasks, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from models import Facility, User, Admin
from models.workforce import OrganizationMember
from utils.logger import logger
from utils.mailer import send_general_notification_email


def _queue_bulk_emails(
    emails: Iterable[str],
    subject: str,
    message: str,
    background_tasks: BackgroundTasks,
    not_found_detail: str,
    log_context: str,
    attachments: List[dict] = None,
) -> int:
    unique_recipients: List[str] = sorted({email for email in emails if email})

    if not unique_recipients:
        raise HTTPException(status_code=404, detail=not_found_detail)

    for recipient in unique_recipients:
        background_tasks.add_task(send_general_notification_email, recipient, subject, message, attachments)

    logger.info("Zaplanowano wysyłkę '%s' do %d odbiorców", log_context, len(unique_recipients))
    return len(unique_recipients)


def _facility_query(db: Session, organization_ids: list[int] | None):
    query = db.query(Facility)
    if organization_ids is not None:
        query = query.filter(Facility.organization_id.in_(organization_ids or [-1]))
    return query


def _user_query(db: Session, organization_ids: list[int] | None):
    query = db.query(User)
    if organization_ids is not None:
        query = query.join(Facility, User.facility_code == Facility.code).filter(
            Facility.organization_id.in_(organization_ids or [-1])
        )
    return query


def send_mail_to_all_users(subject: str, message: str, db: Session, background_tasks: BackgroundTasks, attachments: List[dict] = None, organization_ids: list[int] | None = None) -> dict:
    emails = (row[0] for row in _user_query(db, organization_ids).with_entities(User.email).all())
    count = _queue_bulk_emails(
        emails,
        subject,
        message,
        background_tasks,
        "Nie znaleziono żadnych użytkowników do wysłania wiadomości.",
        f"Do wszystkich użytkowników: {subject}",
        attachments
    )
    return {"detail": f"Zaplanowano wysyłkę do {count} użytkowników."}


def send_mail_to_users_by_role(
    role: str,
    subject: str,
    message: str,
    db: Session,
    background_tasks: BackgroundTasks,
    attachments: List[dict] = None,
    organization_ids: list[int] | None = None,
) -> dict:
    emails = (
        row[0]
        for row in _user_query(db, organization_ids).with_entities(User.email).filter(func.lower(User.role) == role).all()
    )
    count = _queue_bulk_emails(
        emails,
        subject,
        message,
        background_tasks,
        "Nie znaleziono użytkowników o podanej roli.",
        f"Do roli {role}: {subject}",
        attachments
    )
    return {"detail": f"Zaplanowano wysyłkę do {count} użytkowników."}


def send_mail_to_single_user(
    user_id: int,
    subject: str,
    message: str,
    db: Session,
    background_tasks: BackgroundTasks,
    attachments: List[dict] = None,
    organization_ids: list[int] | None = None,
) -> dict:
    user = _user_query(db, organization_ids).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(status_code=404, detail="Nie znaleziono użytkownika o podanym identyfikatorze.")

    _queue_bulk_emails(
        [user.email],
        subject,
        message,
        background_tasks,
        "Adres e-mail użytkownika jest nieprawidłowy.",
        f"Do użytkownika {user.id}: {subject}",
        attachments
    )
    return {"detail": "Zaplanowano wysyłkę wiadomości do wybranego użytkownika."}


def send_mail_to_all_facilities(subject: str, message: str, db: Session, background_tasks: BackgroundTasks, attachments: List[dict] = None, organization_ids: list[int] | None = None) -> dict:
    emails = (row[0] for row in _facility_query(db, organization_ids).with_entities(Facility.email).all())
    count = _queue_bulk_emails(
        emails,
        subject,
        message,
        background_tasks,
        "Nie znaleziono żadnych placówek do wysłania wiadomości.",
        f"Do wszystkich placówek: {subject}",
        attachments
    )
    return {"detail": f"Zaplanowano wysyłkę do {count} placówek."}


def send_mail_to_single_facility(
    facility_id: int,
    subject: str,
    message: str,
    db: Session,
    background_tasks: BackgroundTasks,
    attachments: List[dict] = None,
    organization_ids: list[int] | None = None,
) -> dict:
    facility = _facility_query(db, organization_ids).filter(Facility.id == facility_id).first()
    if not facility:
        raise HTTPException(status_code=404, detail="Nie znaleziono placówki o podanym identyfikatorze.")

    if not facility.email:
        raise HTTPException(status_code=400, detail="Placówka nie ma przypisanego adresu e-mail.")

    _queue_bulk_emails(
        [facility.email],
        subject,
        message,
        background_tasks,
        "Placówka nie ma przypisanego adresu e-mail.",
        f"Do placówki {facility.id}: {subject}",
        attachments
    )
    return {"detail": "Zaplanowano wysyłkę wiadomości do wybranej placówki."}


def send_mail_to_facility_group(
    facility_ids: list[int],
    subject: str,
    message: str,
    db: Session,
    background_tasks: BackgroundTasks,
    attachments: List[dict] = None,
    organization_ids: list[int] | None = None,
) -> dict:
    if not facility_ids:
        raise HTTPException(status_code=400, detail="Lista placówek nie może być pusta.")

    facilities = _facility_query(db, organization_ids).filter(Facility.id.in_(facility_ids)).all()
    found_ids = {facility.id for facility in facilities}
    missing = [str(f_id) for f_id in facility_ids if f_id not in found_ids]
    if missing:
        raise HTTPException(
            status_code=404,
            detail=f"Nie znaleziono placówek o identyfikatorach: {', '.join(missing)}."
        )

    emails = [facility.email for facility in facilities if facility.email]
    count = _queue_bulk_emails(
        emails,
        subject,
        message,
        background_tasks,
        "Żadna z wybranych placówek nie ma przypisanego adresu e-mail.",
        f"Do placówek {', '.join(map(str, facility_ids))}: {subject}",
        attachments
    )

    return {"detail": f"Zaplanowano wysyłkę do {count} placówek."}


def send_mail_to_all_workers(subject: str, message: str, db: Session, background_tasks: BackgroundTasks, attachments: List[dict] = None, organization_ids: list[int] | None = None) -> dict:
    # Ukrywamy głównego superadmina z mailingów ogólnych jeśli to pożądane,
    # ale tu pobieramy wszystkich by można było ich powiadomić o zmianach
    query = db.query(Admin.email)
    if organization_ids is not None:
        query = query.join(OrganizationMember, OrganizationMember.admin_id == Admin.id).filter(
            OrganizationMember.organization_id.in_(organization_ids or [-1]),
            OrganizationMember.is_active.is_(True),
        ).distinct()
    emails = (row[0] for row in query.all())
    count = _queue_bulk_emails(
        emails,
        subject,
        message,
        background_tasks,
        "Nie znaleziono żadnych pracowników do wysłania wiadomości.",
        f"Do wszystkich pracowników: {subject}",
        attachments
    )
    return {"detail": f"Zaplanowano wysyłkę do {count} pracowników."}


def send_mail_to_single_worker(
    worker_id: int,
    subject: str,
    message: str,
    db: Session,
    background_tasks: BackgroundTasks,
    attachments: List[dict] = None,
    organization_ids: list[int] | None = None,
) -> dict:
    query = db.query(Admin)
    if organization_ids is not None:
        query = query.join(OrganizationMember, OrganizationMember.admin_id == Admin.id).filter(
            OrganizationMember.organization_id.in_(organization_ids or [-1]),
            OrganizationMember.is_active.is_(True),
        )
    worker = query.filter(Admin.id == worker_id).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Nie znaleziono pracownika o podanym identyfikatorze.")

    _queue_bulk_emails(
        [worker.email],
        subject,
        message,
        background_tasks,
        "Adres e-mail pracownika jest nieprawidłowy.",
        f"Do pracownika {worker.id}: {subject}",
        attachments
    )
    return {"detail": "Zaplanowano wysyłkę wiadomości do wybranego pracownika."}
