"""
Text Preprocessing Pipeline for COGNITO OS.

Cleans, normalizes, and chunks raw text from any ingestion source
before passing to the AI concept extraction layer.
"""

import re
import logging
from typing import Optional

logger = logging.getLogger(__name__)

# Try to import optional enhancement libs
try:
    import ftfy
    HAS_FTFY = True
except ImportError:
    HAS_FTFY = False


class TextPreprocessor:
    """Preprocessing pipeline that normalizes raw text for AI processing."""

    # Minimum meaningful text for concept extraction
    MIN_TEXT_LENGTH = 50
    # Maximum text length before chunking
    MAX_CHUNK_SIZE = 8000
    CHUNK_OVERLAP = 200

    def process(self, raw_text: str, source_type: str = "text") -> dict:
        """
        Full preprocessing pipeline.

        Returns:
            {
                "cleaned_text": str,       # Normalized full text
                "chunks": list[str],       # Chunked segments for long texts
                "metadata": {
                    "original_length": int,
                    "cleaned_length": int,
                    "chunk_count": int,
                    "language": str,
                    "source_type": str,
                }
            }
        """
        if not raw_text or not raw_text.strip():
            return {
                "cleaned_text": "",
                "chunks": [],
                "metadata": {
                    "original_length": 0,
                    "cleaned_length": 0,
                    "chunk_count": 0,
                    "language": "unknown",
                    "source_type": source_type,
                },
            }

        original_length = len(raw_text)

        # Step 1: Fix encoding issues
        text = self._fix_encoding(raw_text)

        # Step 2: Source-specific cleaning
        text = self._source_clean(text, source_type)

        # Step 3: Normalize whitespace and punctuation
        text = self._normalize(text)

        # Step 4: Remove boilerplate/noise
        text = self._remove_noise(text)

        # Step 5: Chunk if needed
        chunks = self._chunk_text(text)

        cleaned_length = len(text)

        return {
            "cleaned_text": text,
            "chunks": chunks,
            "metadata": {
                "original_length": original_length,
                "cleaned_length": cleaned_length,
                "chunk_count": len(chunks),
                "language": self._detect_language(text),
                "source_type": source_type,
            },
        }

    def _fix_encoding(self, text: str) -> str:
        """Fix mojibake and encoding issues."""
        if HAS_FTFY:
            return ftfy.fix_text(text)
        # Basic fallback
        return text.encode("utf-8", errors="replace").decode("utf-8")

    def _source_clean(self, text: str, source_type: str) -> str:
        """Apply source-specific cleaning rules."""
        if source_type == "pdf":
            return self._clean_pdf_text(text)
        elif source_type == "youtube":
            return self._clean_youtube_transcript(text)
        elif source_type == "url":
            return self._clean_web_text(text)
        return text

    def _clean_pdf_text(self, text: str) -> str:
        """Clean text extracted from PDFs."""
        # Remove page headers/footers (lines that are just numbers)
        lines = text.split("\n")
        cleaned = []
        for line in lines:
            stripped = line.strip()
            # Skip pure page numbers
            if re.match(r"^\d{1,4}$", stripped):
                continue
            # Skip very short lines that look like headers/footers
            if len(stripped) < 4 and not stripped.isalpha():
                continue
            cleaned.append(line)
        text = "\n".join(cleaned)

        # Fix hyphenated line breaks (word- \n continuation)
        text = re.sub(r"(\w)-\s*\n\s*(\w)", r"\1\2", text)

        # Merge lines that don't end with sentence-ending punctuation
        text = re.sub(r"([^\.\?\!\:\;])\s*\n\s*([a-z])", r"\1 \2", text)

        # Remove excessive blank lines
        text = re.sub(r"\n{3,}", "\n\n", text)

        return text

    def _clean_youtube_transcript(self, text: str) -> str:
        """Clean YouTube transcript text."""
        # Remove timestamp markers like [00:01:23]
        text = re.sub(r"\[?\d{1,2}:\d{2}(?::\d{2})?\]?", "", text)

        # Remove speaker labels like "Speaker 1:" or "John:"
        text = re.sub(r"^[A-Za-z\s]{1,30}:\s*", "", text, flags=re.MULTILINE)

        # Remove filler words common in transcripts
        fillers = [
            r"\bum+\b", r"\buh+\b", r"\blike,?\s", r"\byou know,?\s",
            r"\bbasically,?\s", r"\bactually,?\s", r"\bkind of\b",
            r"\bsort of\b",
        ]
        for filler in fillers:
            text = re.sub(filler, " ", text, flags=re.IGNORECASE)

        # Merge fragmented lines
        text = re.sub(r"\n(?!\n)", " ", text)
        text = re.sub(r"\s{2,}", " ", text)

        return text

    def _clean_web_text(self, text: str) -> str:
        """Clean text scraped from web pages."""
        # Remove common web artifacts
        text = re.sub(r"Cookie\s*(policy|settings|consent).*?\n", "", text, flags=re.IGNORECASE)
        text = re.sub(r"Accept\s*all\s*cookies.*?\n", "", text, flags=re.IGNORECASE)
        text = re.sub(r"Subscribe\s*(to|for).*?newsletter.*?\n", "", text, flags=re.IGNORECASE)
        text = re.sub(r"Share\s*(on|via)\s*(Twitter|Facebook|LinkedIn).*?\n", "", text, flags=re.IGNORECASE)
        text = re.sub(r"Advertisement.*?\n", "", text, flags=re.IGNORECASE)

        # Remove navigation-like short lines
        lines = text.split("\n")
        cleaned = []
        for line in lines:
            stripped = line.strip()
            if len(stripped) < 3:
                continue
            # Skip lines that look like menu items
            if len(stripped) < 25 and "|" in stripped:
                continue
            cleaned.append(line)

        return "\n".join(cleaned)

    def _normalize(self, text: str) -> str:
        """Normalize whitespace and punctuation."""
        # Normalize unicode whitespace to regular spaces
        text = re.sub(r"[\u00A0\u2000-\u200B\u202F\u205F\u3000]", " ", text)

        # Normalize quotes
        text = text.replace("\u201c", '"').replace("\u201d", '"')
        text = text.replace("\u2018", "'").replace("\u2019", "'")

        # Normalize dashes
        text = text.replace("\u2013", "-").replace("\u2014", " - ")

        # Remove control characters (except newlines and tabs)
        text = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", text)

        # Normalize multiple spaces
        text = re.sub(r" {2,}", " ", text)

        # Normalize multiple newlines (keep max 2)
        text = re.sub(r"\n{3,}", "\n\n", text)

        return text.strip()

    def _remove_noise(self, text: str) -> str:
        """Remove noise and boilerplate patterns."""
        # Remove URLs (keep the surrounding text)
        text = re.sub(r"https?://\S+", "[URL]", text)

        # Remove email addresses
        text = re.sub(r"\S+@\S+\.\S+", "[EMAIL]", text)

        # Remove very long strings without spaces (likely encoded data)
        text = re.sub(r"\S{200,}", "[DATA]", text)

        return text

    def _chunk_text(self, text: str) -> list[str]:
        """Split text into overlapping chunks for processing."""
        if len(text) <= self.MAX_CHUNK_SIZE:
            return [text]

        chunks = []
        # Try to split on paragraph boundaries
        paragraphs = text.split("\n\n")

        current_chunk = ""
        for para in paragraphs:
            if len(current_chunk) + len(para) + 2 <= self.MAX_CHUNK_SIZE:
                current_chunk += ("\n\n" + para if current_chunk else para)
            else:
                if current_chunk:
                    chunks.append(current_chunk)
                # Start new chunk with overlap from end of previous
                if chunks:
                    overlap = current_chunk[-self.CHUNK_OVERLAP:] if len(current_chunk) > self.CHUNK_OVERLAP else ""
                    current_chunk = overlap + "\n\n" + para
                else:
                    current_chunk = para

                # Handle single paragraphs larger than chunk size
                if len(current_chunk) > self.MAX_CHUNK_SIZE:
                    # Split by sentences
                    sentences = re.split(r"(?<=[.!?])\s+", current_chunk)
                    current_chunk = ""
                    for sent in sentences:
                        if len(current_chunk) + len(sent) + 1 <= self.MAX_CHUNK_SIZE:
                            current_chunk += (" " + sent if current_chunk else sent)
                        else:
                            if current_chunk:
                                chunks.append(current_chunk)
                            current_chunk = sent

        if current_chunk:
            chunks.append(current_chunk)

        return chunks

    def _detect_language(self, text: str) -> str:
        """Simple language detection heuristic."""
        # Very basic — check for common English words
        sample = text[:1000].lower()
        english_markers = ["the ", " is ", " are ", " was ", " and ", " for ", " that ", " with "]
        english_score = sum(1 for m in english_markers if m in sample)
        if english_score >= 3:
            return "en"
        return "unknown"


# Singleton
preprocessor = TextPreprocessor()
