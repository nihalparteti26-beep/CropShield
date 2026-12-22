"""Create the first CropShield administrator interactively.

Run from backend/: python -m app.create_admin
This command refuses to create a second administrator; use the admin console
or a controlled database procedure for subsequent role changes.
"""
from getpass import getpass

from .database import Base, engine, SessionLocal
from .models import User
from .auth import hash_password


def main() -> None:
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if db.query(User).filter(User.role == "admin").first():
            raise SystemExit("An administrator already exists. Refusing to create another.")
        name = input("Administrator full name: ").strip()
        mobile = input("Mobile number: ").strip()
        email = input("Email (optional): ").strip().lower() or None
        password = getpass("Password (minimum 8 characters): ")
        confirm = getpass("Confirm password: ")
        if len(name) < 2 or len(mobile) < 10:
            raise SystemExit("Please provide a valid name and mobile number.")
        if len(password) < 8 or password != confirm:
            raise SystemExit("Passwords must match and contain at least 8 characters.")
        if db.query(User).filter(User.mobile_number == mobile).first():
            raise SystemExit("That mobile number is already registered.")
        if email and db.query(User).filter(User.email == email).first():
            raise SystemExit("That email is already registered.")
        user = User(
            full_name=name,
            mobile_number=mobile,
            email=email,
            role="admin",
            password_hash=hash_password(password),
            is_active=True,
        )
        db.add(user)
        db.commit()
        print("Administrator account created successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    main()
