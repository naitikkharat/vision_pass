from datetime import datetime, timedelta
from typing import Optional
import jwt
import bcrypt
from app.config import settings
from app.models import AdminUser
from sqlalchemy.orm import Session

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, settings.SECRET_KEY, algorithm=settings.ALGORITHM)
    return encoded_jwt

def decode_access_token(token: str) -> Optional[dict]:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload
    except jwt.PyJWTError:
        return None

def seed_default_admin(db: Session):
    admin = db.query(AdminUser).filter(AdminUser.username == "admin").first()
    if not admin:
        default_admin = AdminUser(
            username="admin",
            email="admin@company.com",
            full_name="System Administrator",
            hashed_password=hash_password("admin123"),
            role="SUPERADMIN",
            is_active=True
        )
        db.add(default_admin)
        db.commit()
        print("[Auth] Seeded default administrator (username: admin, password: admin123)")
