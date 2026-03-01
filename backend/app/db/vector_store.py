"""ChromaDB vector store for semantic search over concepts."""

import chromadb
from chromadb.config import Settings as ChromaSettings
from sentence_transformers import SentenceTransformer
from typing import Optional
import logging
import numpy as np

logger = logging.getLogger(__name__)


class VectorStore:
    """ChromaDB-backed vector store with sentence transformer embeddings."""

    def __init__(self):
        self._client: Optional[chromadb.Client] = None
        self._collection = None
        self._model: Optional[SentenceTransformer] = None

    def initialize(self, persist_dir: str = "./chroma_data") -> None:
        """Initialize ChromaDB and embedding model."""
        try:
            self._client = chromadb.Client(
                ChromaSettings(
                    chroma_db_impl="duckdb+parquet",
                    persist_directory=persist_dir,
                    anonymized_telemetry=False,
                )
            )
            self._collection = self._client.get_or_create_collection(
                name="concepts",
                metadata={"hnsw:space": "cosine"},
            )
            logger.info("ChromaDB initialized successfully")
        except Exception as e:
            logger.warning(f"ChromaDB init with persistence failed, using ephemeral: {e}")
            self._client = chromadb.EphemeralClient()
            self._collection = self._client.get_or_create_collection(
                name="concepts",
                metadata={"hnsw:space": "cosine"},
            )

        try:
            self._model = SentenceTransformer("all-MiniLM-L6-v2")
            logger.info("Sentence Transformer model loaded")
        except Exception as e:
            logger.warning(f"Failed to load sentence transformer: {e}")
            self._model = None

    def _embed(self, text: str) -> list[float]:
        """Generate embedding for text."""
        if self._model is None:
            # Fallback: return zero vector
            return [0.0] * 384
        embedding = self._model.encode(text, convert_to_numpy=True)
        return embedding.tolist()

    def _embed_batch(self, texts: list[str]) -> list[list[float]]:
        """Generate embeddings for a batch of texts."""
        if self._model is None:
            return [[0.0] * 384 for _ in texts]
        embeddings = self._model.encode(texts, convert_to_numpy=True)
        return embeddings.tolist()

    def upsert_concept(
        self,
        concept_id: str,
        name: str,
        description: str,
        category: str,
        user_id: str,
    ) -> None:
        """Store/update concept embedding."""
        if not self._collection:
            return

        text = f"{name}. {description}"
        embedding = self._embed(text)

        self._collection.upsert(
            ids=[concept_id],
            embeddings=[embedding],
            metadatas=[
                {
                    "name": name,
                    "category": category,
                    "user_id": user_id,
                    "description": description[:500],
                }
            ],
            documents=[text],
        )

    def search_similar(
        self, query: str, user_id: str, n_results: int = 10
    ) -> list[dict]:
        """Search for semantically similar concepts."""
        if not self._collection:
            return []

        query_embedding = self._embed(query)

        results = self._collection.query(
            query_embeddings=[query_embedding],
            n_results=n_results,
            where={"user_id": user_id},
        )

        if not results["ids"] or not results["ids"][0]:
            return []

        similar = []
        for i, concept_id in enumerate(results["ids"][0]):
            metadata = results["metadatas"][0][i] if results["metadatas"] else {}
            distance = results["distances"][0][i] if results["distances"] else 1.0
            similarity = 1 - distance  # Convert cosine distance to similarity

            similar.append(
                {
                    "concept_id": concept_id,
                    "name": metadata.get("name", ""),
                    "category": metadata.get("category", ""),
                    "description": metadata.get("description", ""),
                    "similarity_score": round(max(0, similarity), 4),
                }
            )

        return similar

    def delete_concept(self, concept_id: str) -> None:
        """Remove a concept from the vector store."""
        if self._collection:
            self._collection.delete(ids=[concept_id])

    def get_collection_count(self) -> int:
        """Get total number of stored concept vectors."""
        if self._collection:
            return self._collection.count()
        return 0


# Singleton instance
vector_store = VectorStore()
