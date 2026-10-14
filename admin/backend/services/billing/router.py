from __future__ import annotations
from fastapi import APIRouter, Depends, File, UploadFile, status
from sqlalchemy.orm import Session
from database import get_db
from utils.object_storage import private_download_response
from utils.security import get_current_admin
from utils.tenancy import admin_organization_ids
from .schemas import (
    BillingOverview,
    DocumentOut,
    FacilityBillingOut,
    GenerateScheduleRequest,
    InstallmentCreate,
    InstallmentOut,
    InstallmentPaidUpdate,
    InstallmentUpdate,
)
from .logic import (
    create_installment,
    delete_installment,
    generate_schedule,
    get_overview,
    list_facilities_billing,
    list_installments,
    set_installment_paid,
    update_installment,
)
from .documents import (
    delete_document,
    get_document_for_download,
    list_documents,
    save_document,
)

router = APIRouter(prefix="/admin/billing", tags=["Billing"])


def _billing_organization_ids(db: Session = Depends(get_db), admin=Depends(get_current_admin)) -> list[int] | None:
    return admin_organization_ids(db, admin, {"owner", "manager", "finance"})


@router.get("/facilities", response_model=list[FacilityBillingOut])
def billing_list_facilities(db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    return list_facilities_billing(db, organization_ids)


@router.get("/reports/overview", response_model=BillingOverview)
def billing_overview(db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    return get_overview(db, organization_ids)


@router.get("/facilities/{facility_id}/installments", response_model=list[InstallmentOut])
def billing_list_installments(facility_id: int, db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    return list_installments(facility_id, db, organization_ids)


@router.post("/facilities/{facility_id}/installments", response_model=InstallmentOut, status_code=status.HTTP_201_CREATED)
def billing_create_installment(facility_id: int, payload: InstallmentCreate, db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    return create_installment(facility_id, payload, db, organization_ids)


@router.post("/facilities/{facility_id}/generate-schedule", response_model=list[InstallmentOut])
def billing_generate_schedule(facility_id: int, payload: GenerateScheduleRequest, db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    return generate_schedule(facility_id, payload, db, organization_ids)


@router.put("/installments/{installment_id}", response_model=InstallmentOut)
def billing_update_installment(installment_id: int, payload: InstallmentUpdate, db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    return update_installment(installment_id, payload, db, organization_ids)


@router.patch("/installments/{installment_id}/paid", response_model=InstallmentOut)
def billing_set_installment_paid(installment_id: int, payload: InstallmentPaidUpdate, db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    return set_installment_paid(installment_id, payload.paid, db, organization_ids)


@router.delete("/installments/{installment_id}", status_code=status.HTTP_204_NO_CONTENT)
def billing_delete_installment(installment_id: int, db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    delete_installment(installment_id, db, organization_ids)


@router.get("/facilities/{facility_id}/documents", response_model=list[DocumentOut])
def billing_list_documents(facility_id: int, db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    return list_documents(facility_id, db, organization_ids)


@router.post("/facilities/{facility_id}/documents", response_model=DocumentOut, status_code=status.HTTP_201_CREATED)
def billing_upload_document(facility_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    return save_document(facility_id, file, db, organization_ids)


@router.get("/documents/{document_id}/download")
def billing_download_document(document_id: int, db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    content, filename, content_type = get_document_for_download(document_id, db, organization_ids)
    return private_download_response(content, filename, content_type)


@router.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
def billing_delete_document(document_id: int, db: Session = Depends(get_db), organization_ids=Depends(_billing_organization_ids)):
    delete_document(document_id, db, organization_ids)
