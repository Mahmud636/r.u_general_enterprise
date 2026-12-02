# backend/seed_walkin_customer.py
from decimal import Decimal
from app import create_app
from app.extensions import db
from app.models.customer import Customer


def main():
    app = create_app()
    with app.app_context():
        existing = Customer.query.filter_by(name="Walk-in Customer").first()
        if existing:
            print(f"✅ Walk-in Customer already exists (ID {existing.id})")
            return
        walkin = Customer(
            name="Walk-in Customer",
            credit_limit=Decimal("0.00"),
            outstanding_balance=Decimal("0.00"),
            notes="Default customer for anonymous cash sales",
        )
        db.session.add(walkin)
        db.session.commit()
        print(f"✅ Walk-in Customer created (ID {walkin.id})")


if __name__ == "__main__":
    main()