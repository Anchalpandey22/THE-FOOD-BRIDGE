"""Standalone script to initialize schema and seed demo data."""
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.models import entities  # noqa: F401
from app.services.seed import seed_demo_data

if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seeded = seed_demo_data(db)
        print("Seeded fresh demo data!" if seeded else "Database already contains data.")
    finally:
        db.close()
