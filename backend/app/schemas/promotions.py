# backend/app/schemas/promotions.py
from typing import List, Literal, Optional
from uuid import UUID

from pydantic import BaseModel


class PromotedItemOut(BaseModel):
    # Unauthenticated endpoint: only catalogue-public fields, never a person (see
    # tests/test_catalogue_pii.py).
    kind: Literal["program", "activity"]
    id: UUID
    title: str
    cover_url: Optional[str] = None
    company_id: UUID
    company_name: str
    sponsored: bool


class PromotionBannerOut(BaseModel):
    show: bool
    sponsored: List[PromotedItemOut]
    rotating: List[PromotedItemOut]
