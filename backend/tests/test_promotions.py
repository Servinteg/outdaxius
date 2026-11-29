# backend/tests/test_promotions.py
"""
The promotion banner: who sees it, and what it may contain.

    Andes      -- pro tier: public trek + private draft. Its offerings are SPONSORED.
    Pampa      -- free tier: one public activity. It may only appear in ROTATING.

A member of a licensed company must get show=false. Everything shown must already be in the
public catalogue (see app.services.catalogue), and the response shape must carry no PII.
"""
from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from app.models.activity import Activity
from app.models.activity_schedule import ActivitySchedule
from app.schemas.promotions import PromotionBannerOut
from tests.conftest import add_member, auth, make_company, make_user
from tests.test_catalogue_pii import PII_FIELDS, walk_fields


@pytest.fixture()
def world(db, activity_type, location):
    andes_owner = make_user(db, role="guide")
    andes_guide = make_user(db, role="guide")
    pampa_owner = make_user(db, role="guide")
    solo_guide = make_user(db, role="guide")
    traveller = make_user(db, role="client")

    andes, andes_team = make_company(db, owner=andes_owner, name="Andes Pro", tier="pro")
    add_member(db, team=andes_team, company=andes, user=andes_guide)
    pampa, pampa_team = make_company(db, owner=pampa_owner, name="Pampa Free", tier="free")

    def activity(title, team, company, creator, *, schedule=True):
        a = Activity(
            title=title,
            description="d",
            activity_type=activity_type.id,
            created_by=creator.id,
            location_id=location.id,
            team_id=team.id,
            is_shared=False,
            gallery=[{"url": f"https://img.test/{title}.jpg", "position": 0}],
        )
        db.add(a)
        db.flush()
        if schedule:
            start = datetime.now(timezone.utc) + timedelta(days=10)
            db.add(
                ActivitySchedule(
                    activity_id=a.id,
                    start_time=start,
                    end_time=start + timedelta(hours=4),
                    price=30000,
                    status="confirmed",
                    min_participants=1,
                    max_participants=10,
                    selling_company_id=company.id,
                )
            )
            db.flush()
        return a

    activity("Andes Public Trek", andes_team, andes, andes_owner)
    activity("Andes Private Draft", andes_team, andes, andes_owner, schedule=False)
    activity("Pampa Ride", pampa_team, pampa, pampa_owner)

    return {
        "andes_owner": andes_owner,
        "andes_guide": andes_guide,
        "pampa_owner": pampa_owner,
        "solo_guide": solo_guide,
        "traveller": traveller,
    }


def _titles(items):
    return {i["title"] for i in items}


def test_anonymous_sees_sponsored_and_rotating_from_the_public_catalogue(client, world):
    body = client.get("/api/promotions/banner").json()
    assert body["show"] is True
    assert _titles(body["sponsored"]) == {"Andes Public Trek"}
    assert _titles(body["rotating"]) == {"Pampa Ride"}
    assert all(i["sponsored"] for i in body["sponsored"])
    assert not any(i["sponsored"] for i in body["rotating"])
    assert body["sponsored"][0]["cover_url"] == "https://img.test/Andes Public Trek.jpg"


def test_private_drafts_are_never_promoted(client, world):
    body = client.get("/api/promotions/banner").json()
    assert "Andes Private Draft" not in _titles(body["sponsored"] + body["rotating"])


@pytest.mark.parametrize("who", ["andes_owner", "andes_guide"])
def test_members_of_a_licensed_company_get_no_banner(client, world, who):
    body = client.get("/api/promotions/banner", headers=auth(world[who])).json()
    assert body == {"show": False, "sponsored": [], "rotating": []}


@pytest.mark.parametrize("who", ["traveller", "pampa_owner", "solo_guide"])
def test_travellers_and_unlicensed_guides_see_the_banner(client, world, who):
    body = client.get("/api/promotions/banner", headers=auth(world[who])).json()
    assert body["show"] is True


def test_an_inactive_licensed_membership_does_not_hide_the_banner(client, db, world):
    from app.models.companymember import CompanyMember

    db.query(CompanyMember).filter(CompanyMember.userid == world["andes_guide"].id).update(
        {"is_active": False}
    )
    db.flush()
    body = client.get("/api/promotions/banner", headers=auth(world["andes_guide"])).json()
    assert body["show"] is True


def test_banner_response_carries_no_personal_data():
    leaked = walk_fields(PromotionBannerOut) & PII_FIELDS
    assert not leaked, f"promotion banner exposes PII fields: {leaked}"
