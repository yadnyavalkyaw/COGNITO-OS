"""Authentication API routes."""

import uuid
from datetime import datetime, timedelta
from fastapi import APIRouter, HTTPException, status
from jose import jwt
from passlib.context import CryptContext

from app.config import get_settings
from app.models.user import UserCreate, UserLogin, UserResponse, TokenResponse
from app.db.neo4j_client import neo4j_client
from app.middleware.security import sanitizer

router = APIRouter()
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def _create_token(user_id: str) -> str:
    """Create JWT access token."""
    settings = get_settings()
    expire = datetime.utcnow() + timedelta(minutes=settings.jwt_expiration_minutes)
    payload = {"sub": user_id, "exp": expire}
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def _validate_password(password: str) -> bool:
    """Validate password strength."""
    if len(password) < 8:
        return False
    # Check for at least one letter and one number
    has_letter = any(c.isalpha() for c in password)
    has_digit = any(c.isdigit() for c in password)
    return has_letter and has_digit


@router.post("/register", response_model=TokenResponse)
async def register(data: UserCreate):
    """Register a new user."""
    # Sanitize and validate input
    email = sanitizer.sanitize_string(data.email.lower().strip())
    name = sanitizer.sanitize_string(data.name.strip())
    
    if not sanitizer.validate_email(email):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid email format",
        )
    
    if not _validate_password(data.password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters with letters and numbers",
        )
    
    if len(name) < 2 or len(name) > 100:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Name must be between 2 and 100 characters",
        )
    
    # Check if user exists
    existing = await neo4j_client.get_user_by_email(email)
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email already registered",
        )

    # Create user
    user_id = str(uuid.uuid4())
    password_hash = pwd_context.hash(data.password)

    user = await neo4j_client.create_user(
        {
            "id": user_id,
            "email": email,
            "name": name,
            "password_hash": password_hash,
        }
    )

    if not user:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to create user",
        )

    token = _create_token(user_id)

    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user_id,
            email=email,
            name=name,
            created_at=datetime.utcnow(),
        ),
    )


@router.post("/login", response_model=TokenResponse)
async def login(data: UserLogin):
    """Authenticate user and return token."""
    # Sanitize input
    email = sanitizer.sanitize_string(data.email.lower().strip())
    
    if not sanitizer.validate_email(email):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )
    
    user = await neo4j_client.get_user_by_email(email)

    if not user or not pwd_context.verify(data.password, user.get("password_hash", "")):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    token = _create_token(user["id"])

    return TokenResponse(
        access_token=token,
        user=UserResponse(
            id=user["id"],
            email=user["email"],
            name=user["name"],
            created_at=datetime.fromisoformat(user["created_at"]) if user.get("created_at") else datetime.utcnow(),
        ),
    )
