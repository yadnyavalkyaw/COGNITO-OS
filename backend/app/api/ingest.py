"""
Multi-Source Ingestion API routes.

Handles PDF upload, YouTube transcript, and URL scraping endpoints.
All routes preprocess text through the preprocessing pipeline before
passing to concept extraction.
"""

import uuid
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from typing import Optional

from app.api.deps import get_current_user_id
from app.services.pdf_ingestion import pdf_service
from app.services.youtube_ingestion import youtube_service
from app.services.url_ingestion import url_service
from app.services.preprocessing import preprocessor
from app.ai.concept_extractor import concept_extractor
from app.db.neo4j_client import neo4j_client
from app.db.vector_store import vector_store
from app.config import get_settings

router = APIRouter()


async def _store_and_extract(
    user_id: str,
    title: str,
    body: str,
    content_type: str,
    source_url: str = "",
    tags: list[str] = None,
) -> dict:
    """
    Shared pipeline: preprocess → store → extract concepts → build graph.

    Used by all ingestion endpoints (text, PDF, YouTube, URL).
    """
    tags = tags or []
    settings = get_settings()

    # Step 1: Preprocess
    processed = preprocessor.process(body, source_type=content_type)
    cleaned_text = processed["cleaned_text"]
    chunks = processed["chunks"]
    metadata = processed["metadata"]

    if not cleaned_text or metadata["cleaned_length"] < preprocessor.MIN_TEXT_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Extracted text is too short for meaningful concept extraction.",
        )

    content_id = str(uuid.uuid4())

    # Step 2: Store content in Neo4j
    content = await neo4j_client.create_content(
        user_id=user_id,
        content={
            "id": content_id,
            "title": title,
            "body": cleaned_text[:50000],  # Cap stored text
            "content_type": content_type,
            "source_url": source_url,
            "tags": tags,
        },
    )

    if not content:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to store content",
        )

    # Step 3: Extract concepts from each chunk (or full text if single chunk)
    all_concepts = []
    all_relations = []

    for chunk in chunks:
        extraction = await concept_extractor.extract(text=chunk, title=title)
        all_concepts.extend(extraction.get("concepts", []))
        all_relations.extend(extraction.get("relations", []))

    # Deduplicate concepts by name
    seen_names = {}
    unique_concepts = []
    for c in all_concepts:
        key = c["name"].lower().strip()
        if key not in seen_names:
            seen_names[key] = c
            unique_concepts.append(c)
        else:
            # Merge: keep higher confidence
            existing = seen_names[key]
            if c.get("confidence_score", 0) > existing.get("confidence_score", 0):
                existing["confidence_score"] = c["confidence_score"]
            if len(c.get("description", "")) > len(existing.get("description", "")):
                existing["description"] = c["description"]

    # Step 4: Store concepts in Neo4j + Vector DB
    concept_id_map = {}

    for concept_data in unique_concepts:
        concept_data["stability"] = settings.default_stability

        stored = await neo4j_client.create_concept(
            user_id=user_id,
            concept=concept_data,
        )

        if stored:
            concept_id = stored.get("id", concept_data["id"])
            concept_id_map[concept_data["name"].lower()] = concept_id

            await neo4j_client.link_concept_to_content(concept_id, content_id)

            vector_store.upsert_concept(
                concept_id=concept_id,
                name=concept_data["name"],
                description=concept_data["description"],
                category=concept_data["category"],
                user_id=user_id,
            )

    # Step 5: Create concept relations
    for rel in all_relations:
        source_name = rel["source_name"].lower()
        target_name = rel["target_name"].lower()

        if source_name in concept_id_map and target_name in concept_id_map:
            await neo4j_client.create_concept_relation(
                source_id=concept_id_map[source_name],
                target_id=concept_id_map[target_name],
                relation_type=rel["relation_type"],
                weight=rel["weight"],
            )

    return {
        "id": content_id,
        "title": title,
        "content_type": content_type,
        "source_url": source_url,
        "tags": tags,
        "concepts_extracted": len(unique_concepts),
        "relations_created": len(
            [r for r in all_relations
             if r["source_name"].lower() in concept_id_map
             and r["target_name"].lower() in concept_id_map]
        ),
        "preprocessing": {
            "original_length": metadata["original_length"],
            "cleaned_length": metadata["cleaned_length"],
            "chunks_processed": metadata["chunk_count"],
            "language": metadata["language"],
        },
        "created_at": content.get("created_at", ""),
    }


# ─── PDF Upload ──────────────────────────────────────────────

@router.post("/pdf")
async def ingest_pdf(
    file: UploadFile = File(...),
    tags: Optional[str] = Form(""),
    user_id: str = Depends(get_current_user_id),
):
    """
    Upload a PDF file for concept extraction.

    The system will:
    1. Extract text from all PDF pages
    2. Preprocess and clean the text
    3. Extract concepts using AI (GPT + spaCy)
    4. Build knowledge graph connections
    5. Initialize forgetting curves
    """
    if not pdf_service.is_available():
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="PDF processing not available. Install PyMuPDF: pip install PyMuPDF",
        )

    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File must be a PDF",
        )

    # Read file bytes
    file_bytes = await file.read()

    if len(file_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Empty file",
        )

    # Extract text from PDF
    try:
        pdf_result = await pdf_service.extract_text(file_bytes, file.filename)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail=str(e))

    tag_list = [t.strip() for t in tags.split(",") if t.strip()] if tags else []

    # Run through shared pipeline
    result = await _store_and_extract(
        user_id=user_id,
        title=pdf_result["title"],
        body=pdf_result["text"],
        content_type="pdf",
        source_url="",
        tags=tag_list,
    )

    result["pdf_metadata"] = pdf_result["metadata"]
    return result


# ─── YouTube Transcript ──────────────────────────────────────

@router.post("/youtube")
async def ingest_youtube(
    url: str = Form(...),
    tags: Optional[str] = Form(""),
    user_id: str = Depends(get_current_user_id),
):
    """
    Extract and process a YouTube video transcript.

    The system will:
    1. Fetch the video transcript (auto-generated or manual captions)
    2. Clean and preprocess the transcript
    3. Extract concepts using AI
    4. Build knowledge graph connections
    """
    if not youtube_service.is_available():
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="YouTube transcript API not available. Install: pip install youtube-transcript-api",
        )

    # Extract transcript
    try:
        yt_result = await youtube_service.extract_transcript(url)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail=str(e))

    tag_list = [t.strip() for t in tags.split(",") if t.strip()] if tags else []

    # Run through shared pipeline
    result = await _store_and_extract(
        user_id=user_id,
        title=yt_result["title"],
        body=yt_result["text"],
        content_type="youtube",
        source_url=yt_result["metadata"]["source_url"],
        tags=tag_list,
    )

    result["youtube_metadata"] = yt_result["metadata"]
    return result


# ─── URL Scraping ────────────────────────────────────────────

@router.post("/url")
async def ingest_url(
    url: str = Form(...),
    tags: Optional[str] = Form(""),
    user_id: str = Depends(get_current_user_id),
):
    """
    Scrape and process content from a web URL.

    The system will:
    1. Fetch the web page
    2. Extract article/main content
    3. Clean and preprocess
    4. Extract concepts using AI
    5. Build knowledge graph connections
    """
    if not url_service.is_available():
        raise HTTPException(
            status_code=status.HTTP_501_NOT_IMPLEMENTED,
            detail="URL scraping not available. Install: pip install beautifulsoup4 lxml",
        )

    # Scrape content
    try:
        url_result = await url_service.extract_content(url)
    except ValueError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=status.HTTP_501_NOT_IMPLEMENTED, detail=str(e))

    tag_list = [t.strip() for t in tags.split(",") if t.strip()] if tags else []

    # Run through shared pipeline
    result = await _store_and_extract(
        user_id=user_id,
        title=url_result["title"],
        body=url_result["text"],
        content_type="url",
        source_url=url,
        tags=tag_list,
    )

    result["url_metadata"] = url_result["metadata"]
    return result


# ─── Text Input (enhanced) ───────────────────────────────────

@router.post("/text")
async def ingest_text(
    title: str = Form(...),
    body: str = Form(...),
    tags: Optional[str] = Form(""),
    user_id: str = Depends(get_current_user_id),
):
    """
    Ingest raw text content with preprocessing.

    Enhanced version of the original content endpoint,
    now includes the full preprocessing pipeline.
    """
    tag_list = [t.strip() for t in tags.split(",") if t.strip()] if tags else []

    result = await _store_and_extract(
        user_id=user_id,
        title=title,
        body=body,
        content_type="text",
        tags=tag_list,
    )

    return result


# ─── Service Status ──────────────────────────────────────────

@router.get("/capabilities")
async def get_ingestion_capabilities():
    """Check which ingestion methods are available."""
    return {
        "text": True,
        "pdf": pdf_service.is_available(),
        "youtube": youtube_service.is_available(),
        "url": url_service.is_available(),
    }
