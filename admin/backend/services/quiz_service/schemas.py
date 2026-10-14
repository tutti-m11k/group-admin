from __future__ import annotations
from pydantic import BaseModel, Field, field_validator
from typing import List


class QuizItemAdmin(BaseModel):
    question: str = Field(..., min_length=1)
    answers: List[str] = Field(default_factory=list, description="Possible answers")
    correct_index: int | None = None

    @field_validator("correct_index")
    @classmethod
    def validate_correct_index(cls, v: int | None, info):
        # If answers exist, correct_index must be within range
        values = info.data
        answers = values.get("answers", [])
        if answers and len(answers) > 0:
            if v is None or not (0 <= int(v) < len(answers)):
                raise ValueError("correct_index must point to an element of answers when answers are provided")
        return v


class QuizItemUser(BaseModel):
    question: str
    answers: List[str]


class QuizCreate(BaseModel):
    title: str = Field(..., min_length=1)
    items: List[QuizItemAdmin]
    active: bool = True

    @field_validator("title")
    @classmethod
    def title_not_blank(cls, v: str) -> str:
        v2 = v.strip()
        if not v2:
            raise ValueError("Title cannot be blank")
        return v2


class QuizUpdate(BaseModel):
    title: str | None = None
    items: List[QuizItemAdmin] | None = None
    active: bool | None = None

    @field_validator("title")
    @classmethod
    def title_not_blank_if_set(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v2 = v.strip()
        if not v2:
            raise ValueError("Title cannot be blank")
        return v2


class QuizOutAdmin(BaseModel):
    id: int
    title: str
    items: List[QuizItemAdmin]
    active: bool

    class Config:
        from_attributes = True


class QuizOutUser(BaseModel):
    id: int
    title: str
    items: List[QuizItemUser]
    active: bool

    class Config:
        from_attributes = True


class QuizListItem(BaseModel):
    id: int
    title: str
    active: bool


class QuizListResponse(BaseModel):
    items: List[QuizListItem]


class UserQuizListItem(BaseModel):
    id: int
    title: str
    question_count: int
    last_answered_count: int = 0


class UserQuizListResponse(BaseModel):
    items: List[UserQuizListItem]


class UserQuizProgressUpdate(BaseModel):
    answered_count: int = Field(ge=0)


class UserQuizProgressOut(BaseModel):
    quiz_id: int
    last_answered_count: int
