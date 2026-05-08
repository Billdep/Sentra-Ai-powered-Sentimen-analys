"""
Comment Data Model
Strict data model untuk memastikan setiap komentar memiliki source_url yang valid.
"""
from pydantic import BaseModel, Field, validator
from typing import Optional, Literal
from datetime import datetime
from enum import Enum


class Platform(str, Enum):
    INSTAGRAM = "instagram"
    TWITTER = "twitter"
    TIKTOK = "tiktok"
    YOUTUBE = "youtube"
    GOOGLE = "google"
    SHOPEE = "shopee"
    TOKOPEDIA = "tokopedia"
    WEBSITE = "website"


class Sentiment(str, Enum):
    POSITIVE = "positive"
    NEGATIVE = "negative"
    NEUTRAL = "neutral"


class Comment(BaseModel):
    """
    Data model untuk single comment/review.
    source_url HARUS dari scraper, TIDAK BOLEH di-generate oleh LLM.
    """
    id: str = Field(..., description="Unique identifier dari platform")
    platform: Platform = Field(..., description="Platform asal komentar")
    user: str = Field(..., description="Username/display name")
    text: str = Field(..., description="Isi komentar")
    created_at: Optional[datetime] = Field(None, description="Waktu posting")
    source_url: Optional[str] = Field(None, description="URL asli ke komentar - TIDAK BOLEH di-hallucinate")
    
    # Sentiment analysis results
    sentiment: Optional[Sentiment] = Field(None, description="Hasil analisis sentimen")
    confidence: float = Field(0.0, description="Confidence score dari model")
    issue_label: Optional[str] = Field(None, description="Label isu: Customer Complaint, Delivery, dll")
    
    # Metadata
    likes: int = Field(0, description="Jumlah likes")
    replies: int = Field(0, description="Jumlah replies")
    
    @validator('source_url')
    def validate_source_url(cls, v, values):
        """
        Validasi source_url - harus URL valid atau None.
        TIDAK BOLEH placeholder atau URL palsu.
        """
        if v is None:
            return None
        
        # Reject obvious fake/placeholder URLs
        fake_patterns = ['mock_', 'fake_', 'placeholder', 'example.com/test']
        for pattern in fake_patterns:
            if pattern in v.lower():
                return None  # Set to None instead of fake URL
        
        # Basic URL validation
        if not (v.startswith('http://') or v.startswith('https://')):
            return None
        
        return v
    
    class Config:
        use_enum_values = True


class CrisisItem(BaseModel):
    """
    Item untuk Active Crisis Feed.
    Semua data HARUS dari Comment asli, bukan di-generate.
    """
    id: str
    title: str = Field(..., description="Issue type: Customer Complaint, Delivery, dll")
    platform: str
    severity: Literal["Low", "Medium", "High"]
    status: Literal["Ongoing", "Resolved", "Monitoring"]
    snippet: str = Field(..., description="Teks komentar asli - COPY dari Comment.text")
    user: str = Field(..., description="Username asli - COPY dari Comment.user")
    relative_time: str
    source_url: Optional[str] = Field(None, description="URL asli - COPY dari Comment.source_url, JANGAN buat sendiri")
    
    # Reference ke original comment
    original_comment_id: str = Field(..., description="ID comment asli untuk traceability")


class CrisisHistoryItem(BaseModel):
    """
    Item untuk Crisis History.
    """
    id: str
    issue: str
    platform: str
    mentions: int
    severity: Literal["Low", "Medium", "High"]
    status: Literal["Resolved", "In Progress", "Monitoring"]
    date: str
    resolution: str
    
    # Source example - dari comment asli
    source_example: Optional[dict] = Field(None, description="Contoh komentar dengan source_url asli")


def build_source_url(platform: str, identifier: str, username: str = None) -> Optional[str]:
    """
    Build source URL berdasarkan platform dan identifier.
    Hanya return URL jika identifier valid, otherwise None.
    
    PENTING: Fungsi ini hanya untuk membangun URL dari ID yang SUDAH ADA,
    bukan untuk mengarang URL baru.
    """
    if not identifier or identifier.startswith('mock_') or identifier.startswith('fake_'):
        return None
    
    platform = platform.lower()
    
    # Twitter/X
    if platform == 'twitter':
        if identifier.isdigit() or len(identifier) > 10:
            return f"https://twitter.com/i/status/{identifier}"
        return None
    
    # Instagram
    if platform == 'instagram':
        if len(identifier) > 5 and not identifier.startswith('mock'):
            return f"https://instagram.com/p/{identifier}"
        return None
    
    # TikTok
    if platform == 'tiktok':
        if username and len(identifier) > 5:
            return f"https://tiktok.com/@{username}/video/{identifier}"
        return None
    
    # YouTube
    if platform == 'youtube':
        if len(identifier) == 11:  # YouTube video ID length
            return f"https://youtube.com/watch?v={identifier}"
        return None
    
    # Google Reviews - sulit dapat direct link, return None
    if platform == 'google':
        return None
    
    # Shopee
    if platform == 'shopee':
        return None  # Shopee reviews tidak punya direct link
    
    # Tokopedia
    if platform == 'tokopedia':
        return None
    
    return None

