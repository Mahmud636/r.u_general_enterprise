# backend/seed_expense_categories.py
from app import create_app
from app.extensions import db
from app.models.expense import ExpenseCategory


DEFAULT_CATEGORIES = [
    ("Rent", "Shop rent and lease payments"),
    ("Transportation", "Delivery, logistics, moving goods"),
    ("Electricity", "PHCN bills, generator fuel, prepaid meters"),
    ("Staff Salaries", "Monthly salaries, wages, and bonuses"),
    ("Repairs", "Equipment, plumbing, electrical, maintenance"),
    ("Packaging", "Bags, boxes, tape, wraps, printing"),
    ("Water", "Borehole, water delivery, water bills"),
    ("Communication", "Internet, airtime, phone bills"),
    ("Marketing", "Advertising, flyers, promos"),
    ("Other Expenses", "Everything else not listed"),
]


def main():
    app = create_app()
    with app.app_context():
        created = 0
        skipped = 0
        for name, description in DEFAULT_CATEGORIES:
            if ExpenseCategory.query.filter_by(name=name).first():
                skipped += 1
                continue
            db.session.add(ExpenseCategory(name=name, description=description))
            created += 1
        db.session.commit()
        print(f"✅ Expense categories seeded: {created} created, {skipped} already existed")
        print(f"   Total: {ExpenseCategory.query.count()}")


if __name__ == "__main__":
    main()