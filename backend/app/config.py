from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    # App
    app_name: str = "COGNITO OS"
    environment: str = "development"
    debug: bool = True

    # Google Gemini
    gemini_api_key: str = ""

    # Neo4j
    neo4j_uri: str = "bolt://localhost:7687"
    neo4j_user: str = "neo4j"
    neo4j_password: str = "cognito_os_2024"

    # ChromaDB
    chroma_persist_dir: str = "./chroma_data"

    # Auth / Security
    jwt_secret: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    jwt_expiration_minutes: int = 1440
    enable_rate_limiting: bool = False  # Enable in production

    # CORS
    frontend_url: str = "http://localhost:3000"

    # Ebbinghaus Decay
    default_stability: float = 0.3
    default_retrievability_threshold: float = 0.5
    review_interval_multiplier: float = 2.0

    # Cache
    cache_ttl_ai_responses: int = 7200  # 2 hours
    cache_ttl_analytics: int = 300       # 5 minutes
    cache_max_size: int = 1000

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
