from pydantic import BaseModel

class FacilityRequest(BaseModel):
    facility_code: str
