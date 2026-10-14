from typing import Annotated, List, Optional
from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, UploadFile
from sqlalchemy.orm import Session

from database import get_db
from utils.security import get_current_admin
from utils.tenancy import admin_organization_ids

from . import logic
from .schemas import MailingResponse

router = APIRouter(prefix="/admin/mailing", tags=["Mailing"])


def _mailing_organization_ids(db: Session, admin) -> list[int] | None:
    return admin_organization_ids(db, admin, {"owner", "manager"})


@router.post("/users/all", response_model=MailingResponse)
async def send_to_all_users(
    subject: Annotated[str, Form(...)],
    message: Annotated[str, Form(...)],
    background_tasks: BackgroundTasks,
    attachments: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    att_list = []
    if attachments:
        for att in attachments:
            content = await att.read()
            att_list.append({"content": content, "filename": att.filename})
    return logic.send_mail_to_all_users(subject, message, db, background_tasks, att_list, _mailing_organization_ids(db, admin))


@router.post("/users/role", response_model=MailingResponse)
async def send_to_users_by_role(
    role: Annotated[str, Form(...)],
    subject: Annotated[str, Form(...)],
    message: Annotated[str, Form(...)],
    background_tasks: BackgroundTasks,
    attachments: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    att_list = []
    if attachments:
        for att in attachments:
            content = await att.read()
            att_list.append({"content": content, "filename": att.filename})
    return logic.send_mail_to_users_by_role(role, subject, message, db, background_tasks, att_list, _mailing_organization_ids(db, admin))


@router.post("/users/{user_id}", response_model=MailingResponse)
async def send_to_single_user(
    user_id: int,
    subject: Annotated[str, Form(...)],
    message: Annotated[str, Form(...)],
    background_tasks: BackgroundTasks,
    attachments: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    att_list = []
    if attachments:
        for att in attachments:
            content = await att.read()
            att_list.append({"content": content, "filename": att.filename})
    return logic.send_mail_to_single_user(user_id, subject, message, db, background_tasks, att_list, _mailing_organization_ids(db, admin))


@router.post("/facilities/all", response_model=MailingResponse)
async def send_to_all_facilities(
    subject: Annotated[str, Form(...)],
    message: Annotated[str, Form(...)],
    background_tasks: BackgroundTasks,
    attachments: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    att_list = []
    if attachments:
        for att in attachments:
            content = await att.read()
            att_list.append({"content": content, "filename": att.filename})
    return logic.send_mail_to_all_facilities(subject, message, db, background_tasks, att_list, _mailing_organization_ids(db, admin))


@router.post("/facilities/bulk", response_model=MailingResponse)
async def send_to_facility_group(
    facility_ids: Annotated[str, Form(...)], # Comma separated
    subject: Annotated[str, Form(...)],
    message: Annotated[str, Form(...)],
    background_tasks: BackgroundTasks,
    attachments: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    ids = [int(i.strip()) for i in facility_ids.split(",") if i.strip()]
    att_list = []
    if attachments:
        for att in attachments:
            content = await att.read()
            att_list.append({"content": content, "filename": att.filename})
    return logic.send_mail_to_facility_group(
        ids,
        subject,
        message,
        db,
        background_tasks,
        att_list,
        _mailing_organization_ids(db, admin),
    )


@router.post("/facilities/{facility_id}", response_model=MailingResponse)
async def send_to_single_facility(
    facility_id: int,
    subject: Annotated[str, Form(...)],
    message: Annotated[str, Form(...)],
    background_tasks: BackgroundTasks,
    attachments: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    att_list = []
    if attachments:
        for att in attachments:
            content = await att.read()
            att_list.append({"content": content, "filename": att.filename})
    return logic.send_mail_to_single_facility(
        facility_id,
        subject,
        message,
        db,
        background_tasks,
        att_list,
        _mailing_organization_ids(db, admin),
    )


@router.post("/workers/all", response_model=MailingResponse)
async def send_to_all_workers(
    subject: Annotated[str, Form(...)],
    message: Annotated[str, Form(...)],
    background_tasks: BackgroundTasks,
    attachments: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    att_list = []
    if attachments:
        for att in attachments:
            content = await att.read()
            att_list.append({"content": content, "filename": att.filename})
    return logic.send_mail_to_all_workers(subject, message, db, background_tasks, att_list, _mailing_organization_ids(db, admin))


@router.post("/workers/{worker_id}", response_model=MailingResponse)
async def send_to_single_worker(
    worker_id: int,
    subject: Annotated[str, Form(...)],
    message: Annotated[str, Form(...)],
    background_tasks: BackgroundTasks,
    attachments: Optional[List[UploadFile]] = File(None),
    db: Session = Depends(get_db),
    admin=Depends(get_current_admin),
):
    att_list = []
    if attachments:
        for att in attachments:
            content = await att.read()
            att_list.append({"content": content, "filename": att.filename})
    return logic.send_mail_to_single_worker(worker_id, subject, message, db, background_tasks, att_list, _mailing_organization_ids(db, admin))
