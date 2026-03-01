"""
Concept extraction using Google Gemini + spaCy NER.
Extracts structured concepts from user content with confidence scores.
"""

import json
import uuid
import logging
from typing import Optional

import spacy
import google.generativeai as genai

from app.config import get_settings

logger = logging.getLogger(__name__)

# Load spaCy model
try:
    nlp = spacy.load("en_core_web_sm")
except OSError:
    logger.warning("spaCy model not found. Run: python -m spacy download en_core_web_sm")
    nlp = None


EXTRACTION_SYSTEM_PROMPT = """You are a knowledge extraction engine for COGNITO OS, a cognitive intelligence system.

Given the following text, extract the KEY CONCEPTS that a learner should understand and remember.

For each concept, provide:
1. name: A clear, concise concept name (2-5 words)
2. description: A brief explanation (1-2 sentences)
3. category: One of [science, technology, mathematics, history, philosophy, language, art, business, health, psychology, engineering, general]
4. confidence_score: How central/important this concept is to the text (0.0-1.0)
5. relations: List of other extracted concepts this relates to, with relation type

Return ONLY valid JSON in this exact format:
{
  "concepts": [
    {
      "name": "Concept Name",
      "description": "Brief clear description",
      "category": "category",
      "confidence_score": 0.85,
      "relations": [
        {"target": "Other Concept Name", "type": "related_to", "weight": 0.7}
      ]
    }
  ]
}

Rules:
- Extract 3-15 concepts depending on content length
- Focus on foundational concepts, not trivial details
- Confidence reflects importance to the text, not absolute truth
- Relation types: related_to, is_part_of, depends_on, contrasts_with, leads_to, example_of
- Be precise and educational in descriptions
"""


class ConceptExtractor:
    """Hybrid concept extraction using Gemini + spaCy."""

    def __init__(self):
        settings = get_settings()
        self._model = None
        if settings.gemini_api_key:
            genai.configure(api_key=settings.gemini_api_key)
            self._model = genai.GenerativeModel(
                "gemini-2.0-flash",
                generation_config=genai.GenerationConfig(
                    temperature=0.3,
                    max_output_tokens=2000,
                    response_mime_type="application/json",
                ),
            )

    async def extract(self, text: str, title: str = "") -> dict:
        """Extract concepts from text using Gemini + spaCy."""
        full_text = f"{title}\n\n{text}" if title else text

        # Run both extractors
        gemini_concepts = await self._extract_with_gemini(full_text)
        spacy_entities = self._extract_with_spacy(full_text)

        # Merge and deduplicate
        merged = self._merge_concepts(gemini_concepts, spacy_entities)

        return merged

    async def _extract_with_gemini(self, text: str) -> list[dict]:
        """Extract concepts using Google Gemini."""
        if not self._model:
            logger.warning("Gemini client not configured, using spaCy only")
            return []

        try:
            # Truncate very long text
            truncated = text[:8000] if len(text) > 8000 else text

            response = await self._model.generate_content_async(
                [EXTRACTION_SYSTEM_PROMPT, truncated]
            )

            content = response.text
            parsed = json.loads(content)
            concepts = parsed.get("concepts", [])

            # Validate and assign IDs
            validated = []
            for c in concepts:
                if c.get("name") and c.get("description"):
                    validated.append(
                        {
                            "id": str(uuid.uuid4()),
                            "name": c["name"].strip(),
                            "description": c["description"].strip(),
                            "category": c.get("category", "general").lower(),
                            "confidence_score": min(1.0, max(0.0, c.get("confidence_score", 0.5))),
                            "relations": c.get("relations", []),
                            "source": "gemini",
                        }
                    )

            return validated

        except Exception as e:
            logger.error(f"Gemini extraction failed: {e}")
            return []

    def _extract_with_spacy(self, text: str) -> list[dict]:
        """Extract named entities using spaCy NER."""
        if nlp is None:
            return []

        doc = nlp(text[:100000])  # spaCy limit
        entities = []
        seen_names = set()

        category_map = {
            "PERSON": "history",
            "ORG": "business",
            "GPE": "history",
            "LOC": "history",
            "DATE": "general",
            "MONEY": "business",
            "PRODUCT": "technology",
            "EVENT": "history",
            "WORK_OF_ART": "art",
            "LAW": "general",
            "LANGUAGE": "language",
            "NORP": "general",
        }

        for ent in doc.ents:
            name = ent.text.strip()
            if name.lower() in seen_names or len(name) < 2:
                continue
            seen_names.add(name.lower())

            entities.append(
                {
                    "id": str(uuid.uuid4()),
                    "name": name,
                    "description": f"Named entity ({ent.label_}) identified in the text.",
                    "category": category_map.get(ent.label_, "general"),
                    "confidence_score": 0.4,  # Lower confidence for NER-only
                    "relations": [],
                    "source": "spacy",
                }
            )

        return entities[:20]  # Limit spaCy entities

    def _merge_concepts(
        self, gemini_concepts: list[dict], spacy_entities: list[dict]
    ) -> dict:
        """Merge Gemini concepts with spaCy entities, deduplicating."""
        merged = {}

        # Gemini concepts take priority
        for c in gemini_concepts:
            key = c["name"].lower().strip()
            merged[key] = c

        # Add spaCy entities not already covered
        for e in spacy_entities:
            key = e["name"].lower().strip()
            if key not in merged:
                # Check for partial matches
                is_duplicate = False
                for existing_key in merged:
                    if key in existing_key or existing_key in key:
                        is_duplicate = True
                        break
                if not is_duplicate:
                    merged[key] = e

        concepts_list = list(merged.values())

        # Extract relations
        relations = []
        for c in concepts_list:
            for rel in c.get("relations", []):
                target_name = rel.get("target", "").lower().strip()
                if target_name in merged:
                    relations.append(
                        {
                            "source_name": c["name"],
                            "target_name": rel["target"],
                            "relation_type": rel.get("type", "related_to"),
                            "weight": rel.get("weight", 0.5),
                        }
                    )

        # Clean up relations from concepts
        for c in concepts_list:
            c.pop("relations", None)
            c.pop("source", None)

        return {
            "concepts": concepts_list,
            "relations": relations,
            "total_extracted": len(concepts_list),
        }


# Singleton
concept_extractor = ConceptExtractor()
