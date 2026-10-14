from typing import Optional, Literal
from datetime import date, datetime
from pydantic import BaseModel, ConfigDict, Field

InstallmentStatus = Literal["setup", "green", "yellow", "red", "paid"]


class DocumentOut(BaseModel):
    id: int
    filename: str
    uploaded_at: datetime

    model_config = ConfigDict(from_attributes=True)


class InstallmentCreate(BaseModel):
    amount: float = Field(..., gt=0)
    due_date: date
    note: Optional[str] = None


class InstallmentUpdate(BaseModel):
    amount: float = Field(..., gt=0)
    due_date: date
    note: Optional[str] = None


class GenerateScheduleRequest(BaseModel):
    installments_count: int = Field(1, ge=1, le=60)
    first_due_date: date


class InstallmentPaidUpdate(BaseModel):
    paid: bool


class InstallmentOut(BaseModel):
    id: int
    facility_id: int
    amount: float
    due_date: date
    paid: bool
    paid_at: Optional[datetime] = None
    note: Optional[str] = None
    status: InstallmentStatus

    model_config = ConfigDict(from_attributes=True)


class FacilityBillingOut(BaseModel):
    id: int
    code: str
    name: str
    city: Optional[str] = None
    region: Optional[str] = None
    funnel_status: Optional[str] = None
    payment_plan: Optional[str] = None
    total_price: Optional[float] = None
    paid_sum: float
    overdue_amount: float
    remaining: Optional[float] = None
    next_due_date: Optional[date] = None
    status: InstallmentStatus


class OverdueBreakdown(BaseModel):
    setup: int
    green: int
    yellow: int
    red: int
    paid: int


class RevenuePoint(BaseModel):
    month: str
    expected: float
    collected: float


class FunnelBreakdownPoint(BaseModel):
    funnel_status: str
    count: int


class RegionBreakdownPoint(BaseModel):
    region: str
    facility_count: int
    total_price: float


class BillingOverview(BaseModel):
    overdue_breakdown: OverdueBreakdown
    revenue_over_time: list[RevenuePoint]
    funnel_breakdown: list[FunnelBreakdownPoint]
    region_breakdown: list[RegionBreakdownPoint]
