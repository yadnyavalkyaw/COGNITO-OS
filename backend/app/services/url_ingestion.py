"""
URL Content Scraping Service for COGNITO OS.

Fetches and extracts article/page content from URLs for concept extraction.
Uses httpx for async HTTP and BeautifulSoup for HTML parsing.
"""

import re
import logging
from typing import Optional

import httpx

logger = logging.getLogger(__name__)

try:
    from bs4 import BeautifulSoup
    HAS_BS4 = True
except ImportError:
    HAS_BS4 = False
    logger.warning("beautifulsoup4 not installed. URL scraping will be limited.")


class URLIngestionService:
    """Fetches and extracts content from web URLs."""

    TIMEOUT = 30  # seconds
    MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5MB
    USER_AGENT = "COGNITO-OS/1.0 (Knowledge Extraction Bot)"

    # Tags to extract content from (priority order)
    CONTENT_TAGS = ["article", "main", "[role='main']", ".post-content", ".article-body",
                    ".entry-content", "#content", ".content"]

    # Tags to remove before extraction
    NOISE_TAGS = ["script", "style", "nav", "footer", "header", "aside",
                  "iframe", "noscript", "svg", "form", "button"]

    async def extract_content(self, url: str) -> dict:
        """
        Fetch and extract text content from a URL.

        Args:
            url: The URL to scrape.

        Returns:
            {
                "title": str,
                "text": str,
                "url": str,
                "metadata": dict,
            }
        """
        if not HAS_BS4:
            raise RuntimeError("beautifulsoup4 not installed. Install with: pip install beautifulsoup4")

        # Validate URL
        if not url.startswith(("http://", "https://")):
            url = "https://" + url

        try:
            async with httpx.AsyncClient(
                timeout=self.TIMEOUT,
                follow_redirects=True,
                headers={"User-Agent": self.USER_AGENT},
            ) as client:
                response = await client.get(url)
                response.raise_for_status()

                # Check content type
                content_type = response.headers.get("content-type", "")
                if "text/html" not in content_type and "text/plain" not in content_type:
                    raise ValueError(f"Unsupported content type: {content_type}")

                # Check size
                content_length = len(response.content)
                if content_length > self.MAX_CONTENT_LENGTH:
                    raise ValueError(f"Content too large: {content_length} bytes")

                html = response.text

        except httpx.HTTPStatusError as e:
            raise ValueError(f"HTTP error {e.response.status_code} fetching {url}")
        except httpx.RequestError as e:
            raise ValueError(f"Failed to fetch URL: {e}")

        # Parse HTML
        soup = BeautifulSoup(html, "lxml")

        # Extract title
        title = self._extract_title(soup)

        # Extract main content
        text = self._extract_text(soup)

        # Extract metadata
        meta = self._extract_metadata(soup, url)

        return {
            "title": title,
            "text": text,
            "url": url,
            "metadata": meta,
        }

    def _extract_title(self, soup: BeautifulSoup) -> str:
        """Extract page title."""
        # Try og:title first
        og_title = soup.find("meta", property="og:title")
        if og_title and og_title.get("content"):
            return og_title["content"].strip()

        # Try <title> tag
        if soup.title and soup.title.string:
            title = soup.title.string.strip()
            # Remove common suffixes like " | Site Name" or " - Site Name"
            title = re.split(r"\s*[|\-–—]\s*(?=[A-Z])", title)[0]
            return title.strip()

        # Try h1
        h1 = soup.find("h1")
        if h1:
            return h1.get_text(strip=True)[:200]

        return "Untitled Web Content"

    def _extract_text(self, soup: BeautifulSoup) -> str:
        """Extract main text content from HTML."""
        # Remove noise elements
        for tag_name in self.NOISE_TAGS:
            for tag in soup.find_all(tag_name):
                tag.decompose()

        # Try to find main content area
        content_element = None
        for selector in self.CONTENT_TAGS:
            if selector.startswith("[") or selector.startswith(".") or selector.startswith("#"):
                content_element = soup.select_one(selector)
            else:
                content_element = soup.find(selector)
            if content_element:
                break

        # Fall back to body
        if not content_element:
            content_element = soup.find("body") or soup

        # Extract text with structure
        text_parts = []
        for element in content_element.find_all(
            ["h1", "h2", "h3", "h4", "h5", "h6", "p", "li", "blockquote", "pre", "td", "th"]
        ):
            text = element.get_text(strip=True)
            if not text or len(text) < 3:
                continue

            tag_name = element.name
            if tag_name in ("h1", "h2", "h3"):
                text_parts.append(f"\n## {text}\n")
            elif tag_name in ("h4", "h5", "h6"):
                text_parts.append(f"\n### {text}\n")
            elif tag_name == "li":
                text_parts.append(f"- {text}")
            elif tag_name == "blockquote":
                text_parts.append(f"> {text}")
            else:
                text_parts.append(text)

        full_text = "\n".join(text_parts)

        # Clean up
        full_text = re.sub(r"\n{3,}", "\n\n", full_text)
        full_text = full_text.strip()

        if not full_text:
            # Last resort: get all text from body
            body = soup.find("body")
            if body:
                full_text = body.get_text(separator="\n", strip=True)

        return full_text

    def _extract_metadata(self, soup: BeautifulSoup, url: str) -> dict:
        """Extract page metadata."""
        meta = {
            "url": url,
            "source": "web",
        }

        # Description
        desc_tag = soup.find("meta", attrs={"name": "description"}) or \
                   soup.find("meta", property="og:description")
        if desc_tag and desc_tag.get("content"):
            meta["description"] = desc_tag["content"][:500]

        # Author
        author_tag = soup.find("meta", attrs={"name": "author"})
        if author_tag and author_tag.get("content"):
            meta["author"] = author_tag["content"]

        # Published date
        date_tag = soup.find("meta", property="article:published_time") or \
                   soup.find("time", attrs={"datetime": True})
        if date_tag:
            meta["published_date"] = date_tag.get("content") or date_tag.get("datetime", "")

        # Site name
        site_tag = soup.find("meta", property="og:site_name")
        if site_tag and site_tag.get("content"):
            meta["site_name"] = site_tag["content"]

        return meta

    def is_available(self) -> bool:
        """Check if URL scraping is available."""
        return HAS_BS4


# Singleton
url_service = URLIngestionService()
