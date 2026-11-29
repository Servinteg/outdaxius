# backend/app/api/promotions.py
from typing import Optional

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_current_user_optional
from app.db.session import get_db
from app.models.user import User
from app.schemas.promotions import PromotionBannerOut
from app.services.promotions import banner_for

router = APIRouter()


@router.get("/banner", response_model=PromotionBannerOut)
def get_banner(
    db: Session = Depends(get_db),
    current_user: Optional[User] = Depends(get_current_user_optional),
):
    """Featured offerings for the free experience. See app.services.promotions."""
    return banner_for(db, current_user)
