from pydantic import BaseModel, Field
from datetime import datetime


class LeaderboardSubmitRequest(BaseModel):
    game_id: str = Field(..., max_length=50, description="Identyfikator minigry, np. angry_instruments, memory, sound_alchemy")
    nick: str = Field(..., min_length=2, max_length=20, description="Pseudonim dziecka")
    score: int = Field(..., ge=0, description="Liczba zdobędtych punktów")


class LeaderboardEntryOut(BaseModel):
    id: int
    game_id: str
    nick: str
    score: int
    created_at: datetime

    class Config:
        from_attributes = True


class LeaderboardListResponse(BaseModel):
    game_id: str
    items: list[LeaderboardEntryOut]
