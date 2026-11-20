from pydantic import BaseModel, Field


class LineupMembersIn(BaseModel):
    staff_ids: list[int] = Field(default_factory=list, max_length=200)


class LineupReturnIn(BaseModel):
    note: str = Field(min_length=1, max_length=2000)
