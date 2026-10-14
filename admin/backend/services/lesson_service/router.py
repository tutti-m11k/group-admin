from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from utils.security import get_current_admin, get_current_user
from .schemas import (
    LessonCreate,
    LessonUpdate,
    LessonOutAdmin,
    LessonOutUser,
    LessonListItem,
    LessonListResponse,
    LessonAssetAdminOut,
    LessonAssetUserOut,
)
from .logic import (
    create_lesson,
    update_lesson,
    delete_lesson,
    list_lessons_admin,
    get_lesson_admin,
    list_lessons_for_user,
)


admin_router = APIRouter(prefix="/admin/lessons", tags=["Lessons Admin"])
user_router = APIRouter(prefix="/users/lessons", tags=["Lessons User"])

STREAMABLE_ASSET_KINDS = {"video", "audio"}
DOWNLOADABLE_ASSET_KINDS = {"pdf", "doc", "other"}


def _admin_out(l) -> LessonOutAdmin:
    facility_ids = [lf.facility_id for lf in l.facilities]
    assets = [
        LessonAssetAdminOut(
            id=a.id,
            kind=a.kind,
            title=a.title,
            filepath=a.filepath,
            url=a.url,
            order_index=a.order_index,
        )
        for a in sorted(l.assets, key=lambda x: x.order_index)
    ]
    return LessonOutAdmin(
        id=l.id,
        title=l.title,
        description=l.description,
        active=l.active,
        teacher_visible=l.teacher_visible,
        parent_visible=l.parent_visible,
        all_facilities=l.all_facilities,
        facility_ids=facility_ids,
        assets=assets,
    )


def _user_asset_out(a) -> LessonAssetUserOut:
    if a.filepath:
        material_url = f"/users/materials/{a.filepath}"
        if a.kind in STREAMABLE_ASSET_KINDS:
            return LessonAssetUserOut(
                kind=a.kind,
                title=a.title,
                stream_url=f"{material_url}?download=false",
                order_index=a.order_index,
            )
        if a.kind in DOWNLOADABLE_ASSET_KINDS:
            return LessonAssetUserOut(
                kind=a.kind,
                title=a.title,
                download_url=f"{material_url}?download=true",
                order_index=a.order_index,
            )
        if a.kind == "image":
            return LessonAssetUserOut(
                kind="image",
                title=a.title,
                url=f"{material_url}?download=false",
                order_index=a.order_index,
            )
    if a.kind in STREAMABLE_ASSET_KINDS and a.url:
        return LessonAssetUserOut(kind=a.kind, title=a.title, url=a.url, order_index=a.order_index)
    if a.kind == "link" and a.url:
        return LessonAssetUserOut(kind="link", title=a.title, url=a.url, order_index=a.order_index)

    # Fallback: provide whatever is available to avoid hiding asset
    if a.url:
        return LessonAssetUserOut(kind=a.kind, title=a.title, url=a.url, order_index=a.order_index)
    return LessonAssetUserOut(kind=a.kind, title=a.title, download_url=f"/users/materials/{a.filepath}?download=true" if a.filepath else None, order_index=a.order_index)


def _user_out(l) -> LessonOutUser:
    assets = [_user_asset_out(a) for a in sorted(l.assets, key=lambda x: x.order_index)]
    return LessonOutUser(id=l.id, title=l.title, description=l.description, assets=assets)


@admin_router.post("", response_model=LessonOutAdmin)
def admin_create_lesson(data: LessonCreate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    l = create_lesson(data, db)
    return _admin_out(l)


@admin_router.get("", response_model=LessonListResponse)
def admin_list_lessons(db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    items = [LessonListItem(id=l.id, title=l.title, active=l.active) for l in list_lessons_admin(db)]
    return {"items": items}


@admin_router.get("/{lesson_id}", response_model=LessonOutAdmin)
def admin_get_lesson(lesson_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    l = get_lesson_admin(lesson_id, db)
    return _admin_out(l)


@admin_router.put("/{lesson_id}", response_model=LessonOutAdmin)
def admin_update_lesson(lesson_id: int, data: LessonUpdate, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    l = update_lesson(lesson_id, data, db)
    return _admin_out(l)


@admin_router.delete("/{lesson_id}")
def admin_delete_lesson(lesson_id: int, db: Session = Depends(get_db), admin=Depends(get_current_admin)):
    return delete_lesson(lesson_id, db)


@user_router.get("", response_model=LessonListResponse)
def user_list_lessons(db: Session = Depends(get_db), user=Depends(get_current_user)):
    items = [LessonListItem(id=l.id, title=l.title, active=l.active) for l in list_lessons_for_user(user, db)]
    return {"items": items}


@user_router.get("/{lesson_id}", response_model=LessonOutUser)
def user_get_lesson(lesson_id: int, db: Session = Depends(get_db), user=Depends(get_current_user)):
    # Ensure the lesson is in user's accessible list
    lessons = list_lessons_for_user(user, db)
    l = next((x for x in lessons if x.id == lesson_id), None)
    if not l:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Lesson not found")
    return _user_out(l)
