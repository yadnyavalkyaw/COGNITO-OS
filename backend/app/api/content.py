"""Content ingestion and management API routes."""

import uuid
from fastapi import APIRouter, Depends, HTTPException, status, Query

from app.api.deps import get_current_user_id
from app.models.content import ContentCreate, ContentResponse, ContentListResponse
from app.db.neo4j_client import neo4j_client
from app.ai.concept_extractor import concept_extractor
from app.db.vector_store import vector_store
from app.services.preprocessing import preprocessor
from app.config import get_settings

router = APIRouter()


@router.post("/", response_model=ContentResponse, status_code=status.HTTP_201_CREATED)
async def ingest_content(
    data: ContentCreate,
    user_id: str = Depends(get_current_user_id),
):
    """
    Ingest content and automatically extract concepts.

    This is the main entry point for feeding knowledge into COGNITO OS.
    The system will:
    1. Store the content
    2. Extract concepts using GPT + spaCy
    3. Build knowledge graph connections
    4. Initialize forgetting curves for new concepts
    """
    content_id = str(uuid.uuid4())

    # Preprocess text through the pipeline
    processed = preprocessor.process(data.body, source_type=data.content_type.value)
    cleaned_text = processed["cleaned_text"]

    if not cleaned_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Content text is empty after preprocessing.",
        )

    # Store content in Neo4j
    content = await neo4j_client.create_content(
        user_id=user_id,
        content={
            "id": content_id,
            "title": data.title,
            "body": cleaned_text,
            "content_type": data.content_type.value,
            "source_url": data.source_url or "",
            "tags": data.tags,
        },
    )

    if not content:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to store content",
        )

    # Extract concepts using preprocessed chunks
    settings = get_settings()
    chunks = processed["chunks"]

    all_concepts = []
    all_relations = []

    for chunk in chunks:
        extraction = await concept_extractor.extract(text=chunk, title=data.title)
        all_concepts.extend(extraction.get("concepts", []))
        all_relations.extend(extraction.get("relations", []))

    # Deduplicate concepts by name
    seen_names = {}
    concepts = []
    for c in all_concepts:
        key = c["name"].lower().strip()
        if key not in seen_names:
            seen_names[key] = c
            concepts.append(c)

    relations = all_relations

    # Store concepts in Neo4j and Vector DB
    concept_id_map = {}  # Map name -> id for relation linking

    for concept_data in concepts:
        concept_data["stability"] = settings.default_stability

        stored = await neo4j_client.create_concept(
            user_id=user_id,
            concept=concept_data,
        )

        if stored:
            concept_id = stored.get("id", concept_data["id"])
            concept_id_map[concept_data["name"].lower()] = concept_id

            # Link concept to source content
            await neo4j_client.link_concept_to_content(concept_id, content_id)

            # Store embedding in vector DB
            vector_store.upsert_concept(
                concept_id=concept_id,
                name=concept_data["name"],
                description=concept_data["description"],
                category=concept_data["category"],
                user_id=user_id,
            )

    # Create concept relations
    for rel in relations:
        source_name = rel["source_name"].lower()
        target_name = rel["target_name"].lower()

        if source_name in concept_id_map and target_name in concept_id_map:
            await neo4j_client.create_concept_relation(
                source_id=concept_id_map[source_name],
                target_id=concept_id_map[target_name],
                relation_type=rel["relation_type"],
                weight=rel["weight"],
            )

    # Return content with extraction count
    content["concepts_extracted"] = len(concepts)

    return ContentResponse(
        id=content["id"],
        title=content["title"],
        body=content["body"],
        content_type=content["content_type"],
        source_url=content.get("source_url") or None,
        tags=content.get("tags", []),
        concepts_extracted=len(concepts),
        created_at=content["created_at"],
        updated_at=content["updated_at"],
    )


@router.get("/", response_model=ContentListResponse)
async def list_content(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    user_id: str = Depends(get_current_user_id),
):
    """List user's content with pagination."""
    items, total = await neo4j_client.get_user_content(user_id, page, page_size)

    return ContentListResponse(
        items=[
            ContentResponse(
                id=c["id"],
                title=c["title"],
                body=c["body"],
                content_type=c["content_type"],
                source_url=c.get("source_url") or None,
                tags=c.get("tags", []),
                concepts_extracted=c.get("concepts_extracted", 0),
                created_at=c["created_at"],
                updated_at=c["updated_at"],
            )
            for c in items
        ],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{content_id}", response_model=ContentResponse)
async def get_content(
    content_id: str,
    user_id: str = Depends(get_current_user_id),
):
    """Get a specific content item."""
    content = await neo4j_client.get_content_by_id(content_id, user_id)

    if not content:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Content not found",
        )

    return ContentResponse(
        id=content["id"],
        title=content["title"],
        body=content["body"],
        content_type=content["content_type"],
        source_url=content.get("source_url") or None,
        tags=content.get("tags", []),
        concepts_extracted=content.get("concepts_extracted", 0),
        created_at=content["created_at"],
        updated_at=content["updated_at"],
    )
