# backend/app/services/promotions.py
"""
What the promotion banner shows, and to whom.

The banner is ad space on the free experience: travellers, guides with no company, and guides
whose company is on the free tier see it. Anyone who is an active member of a licensed company
(pro / enterprise) never does -- the licence buys an ad-free product.

Content comes from two pools, both drawn ONLY from the public catalogue (see
app.services.catalogue -- an offering with a real, bookable departure), so the banner can never
surface a private draft or anything a traveller could not already find by browsing:

  SPONSORED   offerings owned by a licensed company. Being featured is a perk of the licence.
  ROTATING    a small random sample of everyone else's public offerings, so free-tier operators
              get some exposure too. The frontend shows these less often and for less time.

"Licensed" here is the same notion as everywhere else in the code: the company's tier, normalised
by app.services.plan_limits.normalize_tier ("free" and "basic" are the same tier). Note that
subscription_expires_at is not enforced anywhere in the codebase today, so it is not consulted
here either -- an expired pro company still counts as pro until that is decided globally.
"""
from __future__ import annotations

import random
from typing import Optional

from sqlalchemy import Select, func, select
from sqlalchemy.orm import Session

from app.models.activity import Activity
from app.models.company import Company
from app.models.companymember import CompanyMember
from app.models.programs import Program
from app.models.team import Team
from app.models.user import User
from app.services.catalogue import public_activity_filter, public_program_filter

LICENSED_TIERS = ("pro", "enterprise")

SPONSORED_LIMIT = 8
ROTATING_LIMIT = 4


def _licensed_company_ids() -> Select:
    return select(Company.id).where(
        Company.is_active.is_(True),
        func.lower(func.trim(Company.license_tier)).in_(LICENSED_TIERS),
    )


def viewer_is_licensed(db: Session, viewer: Optional[User]) -> bool:
    """True if `viewer` is an active member of any active licensed company."""
    if viewer is None:
        return False
    return db.query(
        db.query(CompanyMember)
        .filter(
            CompanyMember.userid == viewer.id,
            CompanyMember.is_active.is_(True),
            CompanyMember.companyid.in_(_licensed_company_ids()),
        )
        .exists()
    ).scalar()


def _cover_url(gallery) -> Optional[str]:
    if not isinstance(gallery, list) or not gallery:
        return None
    first = gallery[0]
    if isinstance(first, str):
        return first
    ordered = sorted(
        (g for g in gallery if isinstance(g, dict) and g.get("url")),
        key=lambda g: g.get("position", 0),
    )
    return ordered[0]["url"] if ordered else None


def _pool(db: Session, model, public_filter, *, sponsored: bool, limit: int) -> list[dict]:
    licensed = Company.id.in_(_licensed_company_ids())
    rows = (
        db.query(model, Company)
        .join(Team, Team.id == model.team_id)
        .join(Company, Company.id == Team.company_id)
        .filter(
            public_filter,
            Company.is_active.is_(True),
            licensed if sponsored else ~licensed,
        )
        .order_by(func.random())
        .limit(limit)
        .all()
    )
    return [
        {
            "kind": "program" if model is Program else "activity",
            "id": item.id,
            "title": item.title,
            "cover_url": _cover_url(item.gallery),
            "company_id": company.id,
            "company_name": company.trade_name or company.name,
            "sponsored": sponsored,
        }
        for item, company in rows
    ]


def _mixed(db: Session, *, sponsored: bool, limit: int) -> list[dict]:
    # Anonymous filters on purpose: "already booked" offerings are part of a traveller's own
    # catalogue view, not something to advertise back to them.
    items = _pool(db, Program, public_program_filter(None), sponsored=sponsored, limit=limit)
    items += _pool(db, Activity, public_activity_filter(None), sponsored=sponsored, limit=limit)
    random.shuffle(items)
    return items[:limit]


def banner_for(db: Session, viewer: Optional[User]) -> dict:
    if viewer_is_licensed(db, viewer):
        return {"show": False, "sponsored": [], "rotating": []}
    return {
        "show": True,
        "sponsored": _mixed(db, sponsored=True, limit=SPONSORED_LIMIT),
        "rotating": _mixed(db, sponsored=False, limit=ROTATING_LIMIT),
    }
