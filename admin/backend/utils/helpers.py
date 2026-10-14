from typing import Optional

def normalize_email(email: str) -> str:
    return email.strip().lower()

def normalize_facility_code(code: Optional[str]) -> Optional[str]:
    if not code:
        return None
    return code.replace(" ", "").upper()