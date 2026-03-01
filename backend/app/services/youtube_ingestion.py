"""
YouTube Transcript Ingestion Service for COGNITO OS.

Fetches and processes YouTube video transcripts for concept extraction.
Supports auto-generated and manual captions.
"""

import re
import logging
from typing import Optional

logger = logging.getLogger(__name__)

try:
    from youtube_transcript_api import YouTubeTranscriptApi
    HAS_YT_API = True
except ImportError:
    HAS_YT_API = False
    logger.warning("youtube-transcript-api not installed. YouTube ingestion disabled.")


class YouTubeIngestionService:
    """Extracts and structures transcript content from YouTube videos."""

    # Regex patterns for YouTube URL parsing
    YT_PATTERNS = [
        r"(?:youtube\.com/watch\?v=|youtu\.be/|youtube\.com/embed/)([a-zA-Z0-9_-]{11})",
        r"(?:youtube\.com/shorts/)([a-zA-Z0-9_-]{11})",
    ]

    async def extract_transcript(
        self,
        url: str,
        languages: list[str] = None,
    ) -> dict:
        """
        Extract transcript from a YouTube video URL.

        Args:
            url: YouTube video URL or video ID.
            languages: Preferred languages (default: ['en']).

        Returns:
            {
                "title": str,
                "text": str,              # Full transcript text
                "video_id": str,
                "segments": list[dict],   # Timestamped segments
                "duration_seconds": float,
                "metadata": dict,
            }
        """
        if not HAS_YT_API:
            raise RuntimeError(
                "youtube-transcript-api not installed. "
                "Install with: pip install youtube-transcript-api"
            )

        video_id = self._extract_video_id(url)
        if not video_id:
            raise ValueError(f"Could not extract YouTube video ID from: {url}")

        languages = languages or ["en"]

        try:
            # Fetch available transcripts
            transcript_list = YouTubeTranscriptApi.list_transcripts(video_id)

            transcript = None
            transcript_type = "unknown"

            # Try manual captions first (higher quality)
            try:
                transcript = transcript_list.find_manually_created_transcript(languages)
                transcript_type = "manual"
            except Exception:
                pass

            # Fall back to auto-generated
            if transcript is None:
                try:
                    transcript = transcript_list.find_generated_transcript(languages)
                    transcript_type = "auto-generated"
                except Exception:
                    pass

            # Last resort: any available transcript, translated to English
            if transcript is None:
                try:
                    for t in transcript_list:
                        transcript = t.translate("en") if t.language_code != "en" else t
                        transcript_type = f"translated-from-{t.language_code}"
                        break
                except Exception:
                    pass

            if transcript is None:
                raise ValueError(f"No transcript available for video {video_id}")

            # Fetch the actual transcript data
            segments = transcript.fetch()

        except Exception as e:
            if "No transcript" in str(e) or "Could not retrieve" in str(e):
                raise ValueError(f"No transcript available for this video: {e}")
            raise ValueError(f"Failed to fetch transcript: {e}")

        # Process segments
        processed_segments = []
        full_text_parts = []
        total_duration = 0

        for seg in segments:
            text = seg.get("text", "").strip()
            start = seg.get("start", 0)
            duration = seg.get("duration", 0)

            if text:
                processed_segments.append({
                    "text": text,
                    "start": round(start, 2),
                    "duration": round(duration, 2),
                    "timestamp": self._format_timestamp(start),
                })
                full_text_parts.append(text)
                total_duration = max(total_duration, start + duration)

        # Join into coherent paragraphs
        full_text = self._join_transcript_segments(full_text_parts)

        # Generate a title from first meaningful segment
        title = self._generate_title(full_text_parts, video_id)

        return {
            "title": title,
            "text": full_text,
            "video_id": video_id,
            "segments": processed_segments,
            "duration_seconds": round(total_duration, 2),
            "metadata": {
                "video_id": video_id,
                "source_url": f"https://www.youtube.com/watch?v={video_id}",
                "transcript_type": transcript_type,
                "segment_count": len(processed_segments),
                "duration_seconds": round(total_duration, 2),
                "language": languages[0],
            },
        }

    def _extract_video_id(self, url_or_id: str) -> Optional[str]:
        """Extract YouTube video ID from various URL formats."""
        url_or_id = url_or_id.strip()

        # Check if it's already a video ID
        if re.match(r"^[a-zA-Z0-9_-]{11}$", url_or_id):
            return url_or_id

        for pattern in self.YT_PATTERNS:
            match = re.search(pattern, url_or_id)
            if match:
                return match.group(1)

        return None

    def _format_timestamp(self, seconds: float) -> str:
        """Convert seconds to HH:MM:SS format."""
        h = int(seconds // 3600)
        m = int((seconds % 3600) // 60)
        s = int(seconds % 60)
        if h > 0:
            return f"{h:02d}:{m:02d}:{s:02d}"
        return f"{m:02d}:{s:02d}"

    def _join_transcript_segments(self, parts: list[str]) -> str:
        """Join transcript segments into readable paragraphs."""
        if not parts:
            return ""

        # Join all parts with spaces
        text = " ".join(parts)

        # Add paragraph breaks at natural points
        # After sentences that end with period and before capital letter
        text = re.sub(r"([.!?])\s+([A-Z])", r"\1\n\n\2", text)

        # Clean up excessive whitespace
        text = re.sub(r" {2,}", " ", text)
        text = re.sub(r"\n{3,}", "\n\n", text)

        return text.strip()

    def _generate_title(self, parts: list[str], video_id: str) -> str:
        """Generate a title from the transcript content."""
        if not parts:
            return f"YouTube Video {video_id}"

        # Take first few segments worth of text
        sample = " ".join(parts[:10])[:200]

        # Try to find a natural sentence boundary
        match = re.match(r"^(.{20,100}?[.!?])", sample)
        if match:
            return match.group(1).strip()

        # Fall back to first N chars
        return sample[:100].strip() + "..."

    def is_available(self) -> bool:
        """Check if YouTube transcript fetching is available."""
        return HAS_YT_API


# Singleton
youtube_service = YouTubeIngestionService()
