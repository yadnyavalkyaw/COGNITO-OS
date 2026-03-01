"""
PDF Ingestion Service for COGNITO OS.

Extracts text from uploaded PDF files using PyMuPDF (fitz).
Handles multi-page documents, tables, and structured content.
"""

import io
import logging
from typing import Optional

logger = logging.getLogger(__name__)

try:
    import fitz  # PyMuPDF
    HAS_PYMUPDF = True
except ImportError:
    HAS_PYMUPDF = False
    logger.warning("PyMuPDF not installed. PDF ingestion disabled. Install with: pip install PyMuPDF")


class PDFIngestionService:
    """Extracts and structures text content from PDF documents."""

    MAX_PAGES = 200
    MAX_FILE_SIZE = 50 * 1024 * 1024  # 50MB

    async def extract_text(self, file_bytes: bytes, filename: str = "document.pdf") -> dict:
        """
        Extract text from a PDF file.

        Args:
            file_bytes: Raw PDF file content.
            filename: Original filename for metadata.

        Returns:
            {
                "title": str,
                "text": str,              # Full extracted text
                "page_count": int,
                "pages": list[dict],      # Per-page text
                "metadata": dict,         # PDF metadata
            }
        """
        if not HAS_PYMUPDF:
            raise RuntimeError("PyMuPDF not installed. Install with: pip install PyMuPDF")

        if len(file_bytes) > self.MAX_FILE_SIZE:
            raise ValueError(f"PDF exceeds maximum size of {self.MAX_FILE_SIZE // (1024*1024)}MB")

        try:
            doc = fitz.open(stream=file_bytes, filetype="pdf")
        except Exception as e:
            logger.error(f"Failed to open PDF: {e}")
            raise ValueError(f"Invalid or corrupted PDF file: {e}")

        # Extract metadata
        metadata = doc.metadata or {}
        title = metadata.get("title", "") or filename.replace(".pdf", "").replace("_", " ").replace("-", " ")

        pages = []
        full_text_parts = []

        page_limit = min(doc.page_count, self.MAX_PAGES)

        for page_num in range(page_limit):
            page = doc[page_num]

            # Extract text with layout preservation
            text = page.get_text("text")

            # Also try blocks for better structure
            blocks = page.get_text("blocks")
            structured_blocks = []
            for block in blocks:
                if block[6] == 0:  # Text block (not image)
                    structured_blocks.append({
                        "text": block[4].strip(),
                        "bbox": list(block[:4]),
                    })

            pages.append({
                "page_number": page_num + 1,
                "text": text.strip(),
                "block_count": len(structured_blocks),
            })

            if text.strip():
                full_text_parts.append(f"--- Page {page_num + 1} ---\n{text.strip()}")

        doc.close()

        full_text = "\n\n".join(full_text_parts)

        return {
            "title": title.strip(),
            "text": full_text,
            "page_count": page_limit,
            "pages": pages,
            "metadata": {
                "author": metadata.get("author", ""),
                "subject": metadata.get("subject", ""),
                "keywords": metadata.get("keywords", ""),
                "creator": metadata.get("creator", ""),
                "producer": metadata.get("producer", ""),
                "page_count": page_limit,
                "file_size_bytes": len(file_bytes),
            },
        }

    def is_available(self) -> bool:
        """Check if PDF processing is available."""
        return HAS_PYMUPDF


# Singleton
pdf_service = PDFIngestionService()
