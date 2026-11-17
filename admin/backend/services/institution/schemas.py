from typing import Literal, Optional

from pydantic import BaseModel, Field, field_validator

OrchestraRole = Literal[
    "musician",
    "section_leader",
    "inspector",
    "director",
    "artistic_director",
    "hr",
    "librarian",
]
SectionKind = Literal["orchestra", "office"]
JobType = Literal["musician", "office"]
SectionPosition = Literal["concertmaster", "assistant_concertmaster", "principal", "tutti"]
EmploymentType = Literal["employment", "contract", "guest"]
StaffStatus = Literal["active", "long_leave", "inactive"]

EMAIL_PATTERN = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"


class InstitutionOut(BaseModel):
    id: int
    name: str
    city: Optional[str] = None
    institution_code: Optional[str] = None


class InstitutionUpdate(BaseModel):
    institution_code: str = Field(min_length=3, max_length=40)

    @field_validator("institution_code")
    @classmethod
    def normalize_code(cls, value: str) -> str:
        value = value.strip().upper()
        if not all(ch.isalnum() or ch == "-" for ch in value):
            raise ValueError("Kod instytucji może zawierać litery, cyfry i myślniki")
        return value


class SectionCreate(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    kind: SectionKind = "orchestra"
    sort_order: int = 0


class SectionUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    kind: Optional[SectionKind] = None
    sort_order: Optional[int] = None


class SectionOut(BaseModel):
    id: int
    name: str
    kind: SectionKind
    sort_order: int
    staff_count: int
    leader_staff_ids: list[int]


class StaffBase(BaseModel):
    first_name: str = Field(min_length=1, max_length=100)
    last_name: str = Field(min_length=1, max_length=100)
    email: Optional[str] = Field(default=None, max_length=255, pattern=EMAIL_PATTERN)
    phone: Optional[str] = Field(default=None, max_length=60)
    job_type: JobType = "musician"
    section_id: Optional[int] = None
    position_in_section: Optional[SectionPosition] = None
    main_instrument: Optional[str] = Field(default=None, max_length=100)
    extra_instruments: list[str] = Field(default_factory=list)
    employment_type: EmploymentType = "employment"
    status: StaffStatus = "active"
    photo_url: Optional[str] = Field(default=None, max_length=500)

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: Optional[str]) -> Optional[str]:
        return value.strip().lower() if value else None


class StaffCreate(StaffBase):
    # Puste: muzyk etatowy dostaje rolę "musician", pracownik biura nie dostaje żadnej.
    roles: Optional[list[OrchestraRole]] = None


class StaffUpdate(BaseModel):
    first_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    last_name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    email: Optional[str] = Field(default=None, max_length=255, pattern=EMAIL_PATTERN)
    phone: Optional[str] = Field(default=None, max_length=60)
    job_type: Optional[JobType] = None
    section_id: Optional[int] = None
    position_in_section: Optional[SectionPosition] = None
    main_instrument: Optional[str] = Field(default=None, max_length=100)
    extra_instruments: Optional[list[str]] = None
    employment_type: Optional[EmploymentType] = None
    status: Optional[StaffStatus] = None
    photo_url: Optional[str] = Field(default=None, max_length=500)
    roles: Optional[list[OrchestraRole]] = None

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: Optional[str]) -> Optional[str]:
        return value.strip().lower() if value else None


class StaffAccountsUpdate(BaseModel):
    user_id: Optional[int] = None
    admin_id: Optional[int] = None


class StaffOut(BaseModel):
    staff_id: int
    user_id: Optional[int] = None
    admin_id: Optional[int] = None
    first_name: str
    last_name: str
    full_name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    job_type: JobType
    section_id: Optional[int] = None
    section_name: Optional[str] = None
    position_in_section: Optional[SectionPosition] = None
    main_instrument: Optional[str] = None
    extra_instruments: list[str]
    employment_type: EmploymentType
    status: StaffStatus
    photo_url: Optional[str] = None
    roles: list[OrchestraRole]


class ContactOut(BaseModel):
    staff_id: int
    full_name: str
    job_type: JobType
    section_id: Optional[int] = None
    section_name: Optional[str] = None
    position_in_section: Optional[SectionPosition] = None
    main_instrument: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None
    photo_url: Optional[str] = None


class AdminMeOut(BaseModel):
    organization_id: int
    staff_id: Optional[int] = None
    roles: list[OrchestraRole]
    is_org_admin: bool


class UserMeOut(BaseModel):
    institution: InstitutionOut
    staff: StaffOut
    roles: list[OrchestraRole]
