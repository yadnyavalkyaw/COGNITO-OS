from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.config import get_settings
from app.api import content, concepts, graph, quiz, analytics, auth, ingest, weak_nodes
from app.db.neo4j_client import neo4j_client
from app.db.vector_store import vector_store
from app.middleware.security import (
    RateLimitMiddleware,
    SecurityHeadersMiddleware,
    RequestValidationMiddleware,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown events."""
    settings = get_settings()

    # Initialize Neo4j
    await neo4j_client.connect(
        uri=settings.neo4j_uri,
        user=settings.neo4j_user,
        password=settings.neo4j_password,
    )
    await neo4j_client.setup_constraints()

    # Initialize Vector Store
    vector_store.initialize(persist_dir=settings.chroma_persist_dir)

    yield

    # Shutdown
    await neo4j_client.close()


app = FastAPI(
    title="COGNITO OS API",
    description="AI-Powered Personal Knowledge Operating System",
    version="1.0.0",
    lifespan=lifespan,
)

settings = get_settings()

# Security Middleware (order matters - first added = last executed)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RequestValidationMiddleware)

# Rate Limiting (skip in development if needed)
if settings.environment != "development" or settings.enable_rate_limiting:
    app.add_middleware(RateLimitMiddleware)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.frontend_url, "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register routers
app.include_router(auth.router, prefix="/api/auth", tags=["Authentication"])
app.include_router(content.router, prefix="/api/content", tags=["Content"])
app.include_router(ingest.router, prefix="/api/ingest", tags=["Multi-Source Ingestion"])
app.include_router(concepts.router, prefix="/api/concepts", tags=["Concepts"])
app.include_router(graph.router, prefix="/api/graph", tags=["Knowledge Graph"])
app.include_router(quiz.router, prefix="/api/quiz", tags=["Adaptive Quiz"])
app.include_router(analytics.router, prefix="/api/analytics", tags=["Analytics"])
app.include_router(weak_nodes.router, prefix="/api/weak-nodes", tags=["Weak Node Detection"])


@app.get("/api/health")
async def health_check():
    return {
        "status": "healthy",
        "service": "COGNITO OS",
        "version": "1.0.0",
    }


@app.get("/api/cache/stats")
async def cache_stats():
    """Get cache statistics (admin endpoint)."""
    from app.services.cache import cache_manager
    return await cache_manager.get_all_stats()


@app.post("/api/cache/clear")
async def clear_cache():
    """Clear all caches (admin endpoint)."""
    from app.services.cache import cache_manager
    await cache_manager.clear_all()
    return {"status": "cleared"}
