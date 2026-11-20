# backend/scripts/sandbox_db.py
"""
Prepare the throwaway database behind the one-click test environment (Start-TestEnv.cmd).

The sandbox is a separate database on the same Postgres server as development -- same
credentials as backend/.env's DATABASE_URL, different database name -- built as an exact copy of
the project database (users, catalogue, image URLs, bookings), with the demo dataset seeded on
top. Testing therefore sees the real project data but never writes to it.

Created once and then reused, so whatever you do while testing persists between runs; --reset
throws it away and copies the project database afresh.

Usage (from backend/):
    python -m scripts.sandbox_db --print-url        # sandbox DATABASE_URL, derived from .env
    python -m scripts.sandbox_db --prepare          # with DATABASE_URL set to the sandbox URL
    python -m scripts.sandbox_db --prepare --reset  # re-copy the project database, reseed demo
"""
from __future__ import annotations

import argparse
import os
import pathlib
import subprocess
import sys

SANDBOX_DB = "outdaxius_sandbox"
BACKEND_DIR = pathlib.Path(__file__).resolve().parents[1]


def project_url():
    """The project database, as backend/.env names it -- not the DATABASE_URL in the environment,
    which the launcher has already pointed at the sandbox."""
    from dotenv import dotenv_values
    from sqlalchemy.engine import make_url

    base = dotenv_values(BACKEND_DIR / ".env").get("DATABASE_URL")
    if not base:
        raise SystemExit("DATABASE_URL is not set in backend/.env")
    return make_url(base)


def sandbox_url() -> str:
    return project_url().set(database=SANDBOX_DB).render_as_string(hide_password=False)


def run(*args: str) -> None:
    subprocess.run([sys.executable, "-m", *args], cwd=BACKEND_DIR, check=True)


def copy_project_database(admin, source: str) -> None:
    """Recreate the sandbox as a byte-for-byte copy of the project database. CREATE DATABASE ...
    TEMPLATE only reads the source, but Postgres requires that nothing else is connected to it."""
    from sqlalchemy import text

    with admin.connect() as conn:
        busy = conn.execute(
            text("SELECT count(*) FROM pg_stat_activity WHERE datname = :n"), {"n": source}
        ).scalar()
        if busy:
            raise SystemExit(
                f"Cannot copy {source!r}: {busy} connection(s) are open to it. Stop the dev "
                "backend (port 8000) and any psql/pgAdmin session on it, then run this again."
            )
        print(f"Copying project database {source} -> {SANDBOX_DB} ...")
        conn.execute(text(f'DROP DATABASE IF EXISTS "{SANDBOX_DB}" WITH (FORCE)'))
        conn.execute(text(f'CREATE DATABASE "{SANDBOX_DB}" TEMPLATE "{source}"'))


def prepare(reset: bool) -> int:
    from sqlalchemy import create_engine, text
    from sqlalchemy.engine import make_url

    url = make_url(os.environ["DATABASE_URL"])
    if url.database != SANDBOX_DB:
        # Guard: this drops the target database, so never let it run against anything else.
        raise SystemExit(f"Refusing to prepare {url.database!r}: expected {SANDBOX_DB!r}.")
    source = project_url().database
    if source == SANDBOX_DB:
        raise SystemExit("backend/.env points at the sandbox itself; nothing to copy from.")

    admin = create_engine(url.set(database="postgres"), isolation_level="AUTOCOMMIT")
    with admin.connect() as conn:
        exists = conn.execute(
            text("SELECT 1 FROM pg_database WHERE datname = :n"), {"n": SANDBOX_DB}
        ).scalar()
    if reset or not exists:
        copy_project_database(admin, source)
    admin.dispose()

    run("alembic", "upgrade", "head")

    from app.db.session import SessionLocal
    from scripts.seed_demo import demo_data_present

    db = SessionLocal()
    try:
        seeded = demo_data_present(db)
    finally:
        db.close()

    if seeded:
        print("Demo data already present.")
    else:
        run("scripts.seed_demo")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Prepare the one-click test database.")
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--print-url", action="store_true")
    group.add_argument("--prepare", action="store_true")
    parser.add_argument("--reset", action="store_true", help="Re-copy the project database.")
    args = parser.parse_args()

    if args.print_url:
        print(sandbox_url())
        return 0
    return prepare(args.reset)


if __name__ == "__main__":
    raise SystemExit(main())
