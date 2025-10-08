from fastapi import APIRouter

from app.utilities import get_cip_themes

router = APIRouter(prefix="/themes", tags=["themes"])


@router.get("/new")
def get_themes():
    return get_cip_themes()
