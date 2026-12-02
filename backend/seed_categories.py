# backend/seed_categories.py
from app import create_app
from app.extensions import db
from app.models.category import Category

DEFAULT_CATEGORIES = [
    ("Food Items", "Rice, beans, garri, flour, pasta"),
    ("Beverages", "Soft drinks, water, juice, tea, coffee"),
    ("Toiletries", "Soap, toothpaste, deodorant, sanitary"),
    ("Household Products", "Detergent, cleaning supplies, brooms"),
    ("Cosmetics", "Creams, lotions, makeup, hair products"),
    ("Confectionery", "Biscuits, sweets, chocolates, snacks"),
    ("Cleaning Products", "Bleach, disinfectant, mops"),
    ("Cooking Ingredients", "Oil, spices, seasoning, salt, sugar"),
    ("Baby Products", "Diapers, baby food, baby soap"),
    ("Other Products", "Everything else"),
]


def main():
    app = create_app()
    with app.app_context():
        created = 0
        skipped = 0
        for name, description in DEFAULT_CATEGORIES:
            if Category.query.filter_by(name=name).first():
                skipped += 1
                continue
            db.session.add(Category(name=name, description=description))
            created += 1
        db.session.commit()
        print(f"✅ Categories seeded: {created} created, {skipped} already existed")
        print(f"   Total categories in DB: {Category.query.count()}")


if __name__ == "__main__":
    main()