"""
Social Media Scraper untuk Sentiment Analysis
PENTING: source_url HARUS dari data real, TIDAK BOLEH di-hallucinate.

Untuk production:
- Instagram: Instagram Graph API
- Twitter: Twitter API v2
- YouTube: YouTube Data API v3
- Google: Google Places API
- Marketplace: Official API atau partnership
"""
import os
import re
import random
from typing import List, Dict, Optional
from datetime import datetime, timedelta
from dataclasses import dataclass, field

try:
    from models.comment import Comment, Platform, build_source_url
except ImportError:
    from .models.comment import Comment, Platform, build_source_url


@dataclass
class ScrapedComment:
    """Raw scraped comment sebelum diproses."""
    id: str
    platform: str
    user: str
    text: str
    created_at: Optional[datetime] = None
    source_url: Optional[str] = None  # HARUS URL asli atau None
    likes: int = 0
    replies: int = 0
    
    def to_comment(self) -> Comment:
        """Convert ke Comment model."""
        return Comment(
            id=self.id,
            platform=self.platform,
            user=self.user,
            text=self.text,
            created_at=self.created_at,
            source_url=self.source_url,  # Pass as-is, validator akan handle
            likes=self.likes,
            replies=self.replies
        )


class BaseScraper:
    """Base class untuk semua scrapers."""
    
    def __init__(self):
        self.platform: str = "unknown"
    
    def scrape(self, identifier: str, limit: int = 50) -> List[ScrapedComment]:
        """Override di subclass."""
        raise NotImplementedError
    
    def _generate_demo_comments(self, brand: str, limit: int) -> List[ScrapedComment]:
        """
        Generate demo comments untuk testing.
        PENTING: source_url = None karena ini bukan data real.
        """
        raise NotImplementedError


class InstagramScraper(BaseScraper):
    """
    Instagram Scraper.
    Production: Gunakan Instagram Graph API.
    """
    
    def __init__(self, access_token: Optional[str] = None):
        super().__init__()
        self.platform = "instagram"
        self.access_token = access_token or os.getenv("INSTAGRAM_ACCESS_TOKEN")
    
    def scrape(self, identifier: str, limit: int = 50) -> List[ScrapedComment]:
        """
        Scrape Instagram comments.
        identifier: username atau post URL
        """
        if self.access_token:
            return self._scrape_real(identifier, limit)
        return self._generate_demo_comments(identifier, limit)
    
    def _scrape_real(self, identifier: str, limit: int) -> List[ScrapedComment]:
        """Real scraping dengan API - implement sesuai kebutuhan."""
        # TODO: Implement dengan Instagram Graph API
        return []
    
    def _generate_demo_comments(self, brand: str, limit: int) -> List[ScrapedComment]:
        """Demo comments - source_url = None karena bukan real."""
        templates = {
            "positive": [
                f"@{brand} produknya bagus banget! 👍",
                f"Recommended banget {brand}! Worth it!",
                f"Pelayanan {brand} ramah, barangnya original",
                f"Fast response, packing aman. Thank you {brand}!",
                f"Kualitas premium, harga terjangkau. Love {brand}! ❤️",
            ],
            "negative": [
                f"Kecewa sama {brand}, barang ga sesuai foto 😤",
                f"Pengiriman {brand} lama banget, udah 2 minggu belum sampai",
                f"CS {brand} susah dihubungi, chat ga dibales",
                f"Produk {brand} cepet rusak, baru 2x pakai udah jebol",
                f"Harga {brand} kemahalan untuk kualitas segini",
            ],
            "neutral": [
                f"{brand} biasa aja sih, standar lah",
                f"Lumayan lah {brand}, sesuai harga",
                f"Ya gitu deh {brand}, B aja",
            ]
        }
        
        comments = []
        now = datetime.now()
        
        for i in range(limit):
            rand = random.random()
            if rand > 0.5:
                text = random.choice(templates["positive"])
            elif rand > 0.2:
                text = random.choice(templates["negative"])
            else:
                text = random.choice(templates["neutral"])
            
            comments.append(ScrapedComment(
                id=f"ig_demo_{i}_{int(now.timestamp())}",
                platform=self.platform,
                user=f"ig_user_{random.randint(1000, 9999)}",
                text=text,
                created_at=now - timedelta(hours=random.randint(1, 48)),
                source_url=None,  # DEMO DATA - tidak ada URL real
                likes=random.randint(0, 100),
                replies=random.randint(0, 10)
            ))
        
        return comments


class TikTokScraper(BaseScraper):
    """TikTok Scraper."""
    
    def __init__(self):
        super().__init__()
        self.platform = "tiktok"
    
    def scrape(self, identifier: str, limit: int = 50) -> List[ScrapedComment]:
        return self._generate_demo_comments(identifier, limit)
    
    def _generate_demo_comments(self, brand: str, limit: int) -> List[ScrapedComment]:
        templates = {
            "positive": [
                f"Viral! {brand} emang beda 🔥",
                f"Auto checkout {brand}! Worth it bgt",
                f"FYP bawa berkah, nemu {brand} 💕",
                f"Racun TikTok {brand} ga boong!",
            ],
            "negative": [
                f"Zonk {brand}! Ga sesuai review 😭",
                f"Jangan beli {brand}, kualitas ampas",
                f"Nyesel checkout {brand}, mending skip",
                f"Red flag {brand}! CS ga respon",
            ],
            "neutral": [
                f"{brand} mid aja sih",
                f"Lumayan {brand}, sesuai harga",
            ]
        }
        
        comments = []
        now = datetime.now()
        
        for i in range(limit):
            rand = random.random()
            if rand > 0.5:
                text = random.choice(templates["positive"])
            elif rand > 0.2:
                text = random.choice(templates["negative"])
            else:
                text = random.choice(templates["neutral"])
            
            comments.append(ScrapedComment(
                id=f"tt_demo_{i}_{int(now.timestamp())}",
                platform=self.platform,
                user=f"tiktoker_{random.randint(100, 999)}",
                text=text,
                created_at=now - timedelta(hours=random.randint(1, 48)),
                source_url=None,  # DEMO DATA
                likes=random.randint(0, 1000),
                replies=random.randint(0, 50)
            ))
        
        return comments


class TwitterScraper(BaseScraper):
    """Twitter/X Scraper."""
    
    def __init__(self, bearer_token: Optional[str] = None):
        super().__init__()
        self.platform = "twitter"
        self.bearer_token = bearer_token or os.getenv("TWITTER_BEARER_TOKEN")
    
    def scrape(self, query: str, limit: int = 50) -> List[ScrapedComment]:
        if self.bearer_token:
            return self._scrape_real(query, limit)
        return self._generate_demo_comments(query, limit)
    
    def _scrape_real(self, query: str, limit: int) -> List[ScrapedComment]:
        """Real Twitter API scraping."""
        import requests
        
        url = "https://api.twitter.com/2/tweets/search/recent"
        headers = {"Authorization": f"Bearer {self.bearer_token}"}
        params = {
            "query": f"{query} lang:id -is:retweet",
            "max_results": min(limit, 100),
            "tweet.fields": "created_at,public_metrics,author_id"
        }
        
        try:
            response = requests.get(url, headers=headers, params=params)
            data = response.json()
            
            comments = []
            for tweet in data.get("data", []):
                tweet_id = tweet["id"]
                comments.append(ScrapedComment(
                    id=tweet_id,
                    platform=self.platform,
                    user=f"user_{tweet.get('author_id', 'unknown')}",
                    text=tweet["text"],
                    created_at=datetime.fromisoformat(tweet.get("created_at", "").replace("Z", "+00:00")) if tweet.get("created_at") else None,
                    source_url=f"https://twitter.com/i/status/{tweet_id}",  # URL REAL dari API
                    likes=tweet.get("public_metrics", {}).get("like_count", 0),
                    replies=tweet.get("public_metrics", {}).get("reply_count", 0)
                ))
            return comments
        except Exception as e:
            print(f"Twitter API error: {e}")
            return self._generate_demo_comments(query, limit)
    
    def _generate_demo_comments(self, brand: str, limit: int) -> List[ScrapedComment]:
        templates = {
            "positive": [
                f"Finally coba {brand}, dan ga nyesel! Recommended 👍",
                f"{brand} emang the best sih, pelayanan oke",
                f"Baru beli dari {brand}, kualitas mantap!",
            ],
            "negative": [
                f"Kecewa berat sama {brand} 😤 barang zonk",
                f"{brand} parah sih, CS ga respon sama sekali",
                f"Jangan beli di {brand}! Pengalaman buruk",
            ],
            "neutral": [
                f"{brand} ya gitu deh, standar",
                f"Beli di {brand}, lumayan lah",
            ]
        }
        
        comments = []
        now = datetime.now()
        
        for i in range(limit):
            rand = random.random()
            if rand > 0.5:
                text = random.choice(templates["positive"])
            elif rand > 0.2:
                text = random.choice(templates["negative"])
            else:
                text = random.choice(templates["neutral"])
            
            comments.append(ScrapedComment(
                id=f"tw_demo_{i}_{int(now.timestamp())}",
                platform=self.platform,
                user=f"@user{random.randint(1000, 9999)}",
                text=text,
                created_at=now - timedelta(hours=random.randint(1, 24)),
                source_url=None,  # DEMO DATA - tidak ada URL real
                likes=random.randint(0, 50),
                replies=random.randint(0, 10)
            ))
        
        return comments


class YouTubeScraper(BaseScraper):
    """YouTube Scraper."""
    
    def __init__(self, api_key: Optional[str] = None):
        super().__init__()
        self.platform = "youtube"
        self.api_key = api_key or os.getenv("YOUTUBE_API_KEY")
    
    def scrape(self, video_id: str, limit: int = 50) -> List[ScrapedComment]:
        if self.api_key:
            return self._scrape_real(video_id, limit)
        return self._generate_demo_comments(video_id, limit)
    
    def _scrape_real(self, video_id: str, limit: int) -> List[ScrapedComment]:
        """Real YouTube API scraping."""
        import requests
        
        url = "https://www.googleapis.com/youtube/v3/commentThreads"
        params = {
            "part": "snippet",
            "videoId": video_id,
            "maxResults": min(limit, 100),
            "key": self.api_key,
            "textFormat": "plainText"
        }
        
        try:
            response = requests.get(url, params=params)
            data = response.json()
            
            comments = []
            for item in data.get("items", []):
                snippet = item["snippet"]["topLevelComment"]["snippet"]
                comment_id = item["id"]
                
                comments.append(ScrapedComment(
                    id=comment_id,
                    platform=self.platform,
                    user=snippet["authorDisplayName"],
                    text=snippet["textDisplay"],
                    created_at=datetime.fromisoformat(snippet["publishedAt"].replace("Z", "+00:00")),
                    source_url=f"https://youtube.com/watch?v={video_id}&lc={comment_id}",  # URL REAL
                    likes=snippet.get("likeCount", 0),
                    replies=item["snippet"].get("totalReplyCount", 0)
                ))
            return comments
        except Exception as e:
            print(f"YouTube API error: {e}")
            return self._generate_demo_comments(video_id, limit)
    
    def _generate_demo_comments(self, identifier: str, limit: int) -> List[ScrapedComment]:
        templates = [
            "Video yang sangat informatif! 👍",
            "Kontennya bagus, lanjutkan!",
            "Kurang setuju sih sama poin ke-2",
            "Clickbait! Isinya ga sesuai judul 😤",
            "Mantap videonya, auto subscribe",
            "Boring, skip aja",
            "Penjelasannya jelas banget, thanks!",
        ]
        
        comments = []
        now = datetime.now()
        
        for i in range(limit):
            comments.append(ScrapedComment(
                id=f"yt_demo_{i}_{int(now.timestamp())}",
                platform=self.platform,
                user=f"YouTuber{random.randint(100, 999)}",
                text=random.choice(templates),
                created_at=now - timedelta(days=random.randint(1, 30)),
                source_url=None,  # DEMO DATA
                likes=random.randint(0, 200),
                replies=random.randint(0, 20)
            ))
        
        return comments


class GoogleReviewScraper(BaseScraper):
    """Google Reviews Scraper."""
    
    def __init__(self, api_key: Optional[str] = None):
        super().__init__()
        self.platform = "google"
        self.api_key = api_key or os.getenv("GOOGLE_PLACES_API_KEY")
    
    def scrape(self, place_id: str, limit: int = 50) -> List[ScrapedComment]:
        if self.api_key:
            return self._scrape_real(place_id, limit)
        return self._generate_demo_comments(place_id, limit)
    
    def _scrape_real(self, place_id: str, limit: int) -> List[ScrapedComment]:
        """Real Google Places API scraping."""
        import requests
        
        url = "https://maps.googleapis.com/maps/api/place/details/json"
        params = {
            "place_id": place_id,
            "fields": "reviews",
            "key": self.api_key,
            "language": "id"
        }
        
        try:
            response = requests.get(url, params=params)
            data = response.json()
            reviews = data.get("result", {}).get("reviews", [])
            
            comments = []
            for i, review in enumerate(reviews[:limit]):
                # Google Reviews tidak punya direct link ke individual review
                comments.append(ScrapedComment(
                    id=f"google_{review.get('time', i)}",
                    platform=self.platform,
                    user=review.get("author_name", "Anonymous"),
                    text=review.get("text", ""),
                    created_at=datetime.fromtimestamp(review.get("time", 0)) if review.get("time") else None,
                    source_url=review.get("author_url"),  # Link ke profil author, bukan review
                    likes=0,
                    replies=0
                ))
            return comments
        except Exception as e:
            print(f"Google API error: {e}")
            return self._generate_demo_comments(place_id, limit)
    
    def _generate_demo_comments(self, identifier: str, limit: int) -> List[ScrapedComment]:
        templates = {
            "positive": [
                "Tempatnya nyaman, pelayanan ramah ⭐⭐⭐⭐⭐",
                "Recommended! Harga worth it",
                "Puas banget, pasti balik lagi",
            ],
            "negative": [
                "Pelayanan buruk, lama banget ⭐",
                "Kualitas menurun, kecewa",
                "Harga mahal, rasa biasa",
            ],
            "neutral": [
                "Ya lumayan lah ⭐⭐⭐",
                "Standar, nothing special",
            ]
        }
        
        comments = []
        now = datetime.now()
        
        for i in range(limit):
            rand = random.random()
            if rand > 0.5:
                text = random.choice(templates["positive"])
            elif rand > 0.2:
                text = random.choice(templates["negative"])
            else:
                text = random.choice(templates["neutral"])
            
            comments.append(ScrapedComment(
                id=f"gr_demo_{i}_{int(now.timestamp())}",
                platform=self.platform,
                user=f"Local Guide {random.randint(1, 99)}",
                text=text,
                created_at=now - timedelta(days=random.randint(1, 60)),
                source_url=None,  # DEMO DATA - Google Reviews tidak punya direct link
                likes=random.randint(0, 20),
                replies=0
            ))
        
        return comments


class MarketplaceScraper(BaseScraper):
    """Shopee/Tokopedia Scraper."""
    
    def __init__(self, platform: str = "shopee"):
        super().__init__()
        self.platform = platform
    
    def scrape(self, shop_url: str, limit: int = 50) -> List[ScrapedComment]:
        return self._generate_demo_comments(shop_url, limit)
    
    def _generate_demo_comments(self, identifier: str, limit: int) -> List[ScrapedComment]:
        templates = {
            "positive": [
                "Barang sesuai deskripsi, packing aman ⭐⭐⭐⭐⭐",
                "Seller fast response, recommended!",
                "Kualitas bagus, harga worth it",
                "Pengiriman cepat, barang original",
            ],
            "negative": [
                "Barang ga sesuai foto, kecewa ⭐",
                "Packing asal-asalan, barang rusak",
                "Seller slow response, ribet",
                "Minta refund susah banget",
            ],
            "neutral": [
                "Ya sesuai harga lah ⭐⭐⭐",
                "Lumayan, standar",
            ]
        }
        
        comments = []
        now = datetime.now()
        
        for i in range(limit):
            rand = random.random()
            if rand > 0.4:
                text = random.choice(templates["positive"])
            elif rand > 0.15:
                text = random.choice(templates["negative"])
            else:
                text = random.choice(templates["neutral"])
            
            comments.append(ScrapedComment(
                id=f"{self.platform}_demo_{i}_{int(now.timestamp())}",
                platform=self.platform,
                user=f"buyer_{random.randint(1000, 9999)}",
                text=text,
                created_at=now - timedelta(days=random.randint(1, 30)),
                source_url=None,  # DEMO DATA - Marketplace tidak punya direct link ke review
                likes=random.randint(0, 50),
                replies=0
            ))
        
        return comments


class MultiPlatformScraper:
    """Unified scraper untuk semua platform."""
    
    def __init__(self):
        self.scrapers: Dict[str, BaseScraper] = {
            "instagram": InstagramScraper(),
            "tiktok": TikTokScraper(),
            "twitter": TwitterScraper(),
            "youtube": YouTubeScraper(),
            "google": GoogleReviewScraper(),
            "shopee": MarketplaceScraper("shopee"),
            "tokopedia": MarketplaceScraper("tokopedia"),
            "website": MarketplaceScraper("website"),
        }
    
    def scrape_all(
        self, 
        platform_configs: List[Dict[str, str]], 
        limit_per_platform: int = 30
    ) -> List[ScrapedComment]:
        """
        Scrape dari semua platform yang dikonfigurasi.
        
        Args:
            platform_configs: List of {"platform": "...", "url": "..."}
            limit_per_platform: Max comments per platform
        
        Returns:
            List of ScrapedComment dengan source_url yang VALID atau None
        """
        all_comments: List[ScrapedComment] = []
        
        for config in platform_configs:
            platform = config.get("platform", "").lower()
            url = config.get("url", "")
            
            if platform not in self.scrapers:
                print(f"⚠️ Unknown platform: {platform}")
                continue
            
            print(f"📥 Scraping {platform}...")
            scraper = self.scrapers[platform]
            
            try:
                comments = scraper.scrape(url, limit_per_platform)
                all_comments.extend(comments)
                
                # Log source_url status
                with_url = sum(1 for c in comments if c.source_url)
                print(f"  ✅ Got {len(comments)} comments ({with_url} with real URLs)")
            except Exception as e:
                print(f"  ❌ Error: {e}")
        
        return all_comments


def scrape_comments(
    platform_configs: List[Dict[str, str]], 
    limit: int = 30
) -> List[Dict]:
    """
    Convenience function untuk scraping.
    
    Returns:
        List of dicts dengan source_url yang VALID atau None (TIDAK di-hallucinate)
    """
    scraper = MultiPlatformScraper()
    comments = scraper.scrape_all(platform_configs, limit)
    
    return [
        {
            "id": c.id,
            "platform": c.platform,
            "username": c.user,
            "text": c.text,
            "timestamp": c.created_at.isoformat() if c.created_at else None,
            "url": c.source_url,  # None jika tidak ada URL real
            "likes": c.likes,
            "replies": c.replies,
            "has_real_url": c.source_url is not None  # Flag untuk frontend
        }
        for c in comments
    ]


if __name__ == "__main__":
    print("🔍 Testing Multi-Platform Scraper")
    print("=" * 50)
    
    configs = [
        {"platform": "instagram", "url": "testbrand"},
        {"platform": "twitter", "url": "testbrand"},
    ]
    
    comments = scrape_comments(configs, limit=3)
    
    print(f"\n📊 Total: {len(comments)} comments")
    for c in comments:
        url_status = "✅ Real URL" if c["has_real_url"] else "⚠️ No URL (demo data)"
        print(f"\n[{c['platform']}] @{c['username']} - {url_status}")
        print(f"  {c['text'][:60]}...")
        print(f"  URL: {c['url']}")
