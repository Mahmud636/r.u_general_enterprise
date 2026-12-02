# backend/seed.py
"""
Interactive admin seed.
Run once after `flask db upgrade`.
Usage: python seed.py
"""
import getpass
import sys

from app import create_app
from app.extensions import db
from app.models.user import User, Role


def prompt(label, default=None, secret=False):
    suffix = f" [{default}]" if default else ""
    while True:
        if secret:
            val = getpass.getpass(f"{label}{suffix}: ").strip()
        else:
            val = input(f"{label}{suffix}: ").strip()
        if not val and default:
            return default
        if val:
            return val
        print("  ! Value cannot be empty. Try again.")


def main():
    app = create_app()
    with app.app_context():
        existing = User.query.filter_by(role=Role.ADMINISTRATOR).first()
        if existing:
            print(f"\nAn administrator already exists: {existing.username} <{existing.email}>")
            print("Nothing to do.\n")
            sys.exit(0)

        print("\n=== R.U General Enterprise — Create Administrator ===")
        print("This runs only once. Passwords are hashed with Argon2id.\n")

        username = prompt("Admin username", default="admin")
        email = prompt("Admin email", default="admin@rugeneralenterprise.com")
        full_name = prompt("Full name (optional)", default="Administrator")

        while True:
            pw = getpass.getpass("Password (min 8 chars): ").strip()
            if len(pw) < 8:
                print("  ! Password must be at least 8 characters.")
                continue
            pw2 = getpass.getpass("Confirm password: ").strip()
            if pw != pw2:
                print("  ! Passwords do not match.")
                continue
            break

        # Uniqueness
        if User.query.filter((User.username == username) | (User.email == email)).first():
            print("\n! A user with that username or email already exists.")
            sys.exit(1)

        admin = User(
            username=username,
            email=email,
            full_name=full_name or "Administrator",
            role=Role.ADMINISTRATOR,
            is_active=True,
        )
        admin.set_password(pw)
        db.session.add(admin)
        db.session.commit()

        print(f"\n✅ Administrator created: {admin.username} <{admin.email}>")
        print("You can now log in via POST /api/auth/login\n")


if __name__ == "__main__":
    main()