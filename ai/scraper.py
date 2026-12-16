"""
SENTRA - 100% Real Zero-Budget Parallel Multi-Platform Scraper
===============================================================
Kebijakan Integritas Data:
- 100% DATA NYATA ONLY. Tidak ada fallback data demo/dummy/fiktif.
- source_url HARUS berasal dari data hasil scrape asli (atau None jika platform tidak memiliki direct link).
- Penarikan lintas platform dieksekusi secara paralel via ThreadPoolExecutor.

Platform yang didukung (Zero-Budget):
- YouTube     : youtube-comment-downloader + yt-dlp (mendukung URL video, Shorts, ID, maupun URL/@channel)
- Google Maps : Playwright Chromium Headless (mendukung maps.app.goo.gl, URL place/search, atau nama lokasi)
- Instagram   : Instaloader + Playwright Chromium Headless (mendukung INSTAGRAM_SESSION_ID untuk post/reel/profil)
- X (Twitter) : Twitter API v2 (jika bearer token diset) -> Nitter public instances -> Playwright syndication embed
"""

import os
import re
import json
import time
import random
import hashlib
import logging
import threading
from collections import deque
from pathlib import Path
from typing import List, Dict, Optional, Tuple
from datetime import datetime, timezone, timedelta
from dataclasses import dataclass, field
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.parse import urlparse, parse_qs, quote_plus, unquote

import requests
from bs4 import BeautifulSoup

# Load & hot-reload ai/.env automatically without external dotenv dependency
_ENV_PATH = Path(__file__).parent / ".env"
_ENV_MTIME: float = 0.0


def reload_scraper_env() -> None:
    """Reload ai/.env whenever the file changes on disk so credentials update live."""
    global _ENV_MTIME
    try:
        if not _ENV_PATH.exists():
            return
        mtime = _ENV_PATH.stat().st_mtime
        if mtime <= _ENV_MTIME:
            return
        with open(_ENV_PATH, "r", encoding="utf-8") as _f:
            for _line in _f:
                _line = _line.strip()
                if _line and not _line.startswith("#") and "=" in _line:
                    _k, _v = _line.split("=", 1)
                    os.environ[_k.strip()] = _v.strip().strip('"').strip("'")
        _ENV_MTIME = mtime
    except Exception:
        pass


reload_scraper_env()

try:
    from models.comment import Comment
except ImportError:
    from .models.comment import Comment

logger = logging.getLogger(__name__)

DEFAULT_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/131.0.0.0 Safari/537.36"
)


@dataclass
class ScrapedComment:
    """Raw scraped comment sebelum diproses sentimen."""
    id: str
    platform: str
    user: str
    text: str
    created_at: Optional[datetime] = None
    source_url: Optional[str] = None
    likes: int = 0
    replies: int = 0

    def to_comment(self) -> Comment:
        return Comment(
            id=self.id,
            platform=self.platform,
            user=self.user,
            text=self.text,
            created_at=self.created_at,
            source_url=self.source_url,
            likes=self.likes,
            replies=self.replies,
        )


@dataclass
class PlatformScrapeResult:
    """Hasil scraping per platform beserta status transparan."""
    platform: str
    url: str
    status: str  # "ok" | "empty" | "error" | "unsupported"
    comments: List[ScrapedComment] = field(default_factory=list)
    message: str = ""


def _stable_id(prefix: str, *parts: str) -> str:
    raw = "|".join(str(p) for p in parts)
    digest = hashlib.sha1(raw.encode("utf-8", errors="ignore")).hexdigest()[:12]
    return f"{prefix}_{digest}"


def _parse_int_count(val) -> int:
    if isinstance(val, int):
        return val
    if not val:
        return 0
    s = str(val).strip().upper().replace(",", "").replace(".", "")
    m = re.match(r"^(\d+)([KMB])?$", s)
    if m:
        num = int(m.group(1))
        mult = {"K": 1_000, "M": 1_000_000, "B": 1_000_000_000}.get(m.group(2), 1)
        return num * mult
    digits = re.sub(r"[^\d]", "", str(val))
    return int(digits) if digits else 0


def _parse_relative_time_str(raw: Optional[str]) -> Optional[datetime]:
    """Konversi teks waktu relatif (ID/EN) seperti '2 jam lalu' / '3 days ago' ke UTC datetime."""
    if not raw:
        return None
    s = raw.strip().lower()
    now = datetime.now(timezone.utc)
    if any(k in s for k in ("baru saja", "just now", "beberapa detik", "moments ago")):
        return now
    # Tangani 'sehari', 'seminggu', 'sebulan', 'setahun', 'a day', 'an hour'
    if re.search(r"\b(semenit|a minute)\b", s):
        return now - timedelta(minutes=1)
    if re.search(r"\b(sejam|an hour)\b", s):
        return now - timedelta(hours=1)
    if re.search(r"\b(sehari|kemarin|yesterday|a day)\b", s):
        return now - timedelta(days=1)
    if re.search(r"\b(seminggu|a week)\b", s):
        return now - timedelta(weeks=1)
    if re.search(r"\b(sebulan|a month)\b", s):
        return now - timedelta(days=30)
    if re.search(r"\b(setahun|a year)\b", s):
        return now - timedelta(days=365)

    m = re.search(r"(\d+)\s*(detik|sec|menit|min|jam|hour|hari|day|minggu|week|bulan|month|tahun|year)", s)
    if not m:
        return None
    val = int(m.group(1))
    unit = m.group(2)
    if unit.startswith(("detik", "sec")):
        return now - timedelta(seconds=val)
    if unit.startswith(("menit", "min")):
        return now - timedelta(minutes=val)
    if unit.startswith(("jam", "hour")):
        return now - timedelta(hours=val)
    if unit.startswith(("hari", "day")):
        return now - timedelta(days=val)
    if unit.startswith(("minggu", "week")):
        return now - timedelta(weeks=val)
    if unit.startswith(("bulan", "month")):
        return now - timedelta(days=val * 30)
    if unit.startswith(("tahun", "year")):
        return now - timedelta(days=val * 365)
    return None


class BaseScraper:
    """Base class untuk semua scrapers (100% real data only)."""

    def __init__(self):
        self.platform: str = "unknown"

    def scrape(self, identifier: str, limit: int = 30) -> Tuple[List[ScrapedComment], str]:
        """Return (comments, status_message). Tidak pernah mengembalikan data demo."""
        raise NotImplementedError


# ==============================================================================
# 1. YOUTUBE SCRAPER (youtube-comment-downloader + yt-dlp)
# ==============================================================================

class YouTubeScraper(BaseScraper):
    """
    Zero-budget YouTube Scraper:
    - Menerima URL video (watch?v=, youtu.be/, shorts/), video ID 11-karakter,
      maupun URL channel / @handle (otomatis menarik 3 video terbaru via yt-dlp).
    - Mengambil komentar asli via youtube-comment-downloader dengan source_url valid.
    """

    def __init__(self, api_key: Optional[str] = None):
        super().__init__()
        self.platform = "youtube"
        self.api_key = api_key or os.getenv("YOUTUBE_API_KEY")

    @staticmethod
    def _extract_video_id(raw: str) -> Optional[str]:
        s = raw.strip()
        if re.fullmatch(r"[A-Za-z0-9_-]{11}", s):
            return s
        try:
            parsed = urlparse(s if s.startswith("http") else f"https://{s}")
            host = parsed.netloc.lower()
            if "youtu.be" in host:
                vid = parsed.path.strip("/").split("/")[0]
                if re.fullmatch(r"[A-Za-z0-9_-]{11}", vid):
                    return vid
            if "youtube.com" in host:
                qs = parse_qs(parsed.query)
                if "v" in qs and re.fullmatch(r"[A-Za-z0-9_-]{11}", qs["v"][0]):
                    return qs["v"][0]
                m = re.search(r"/(?:shorts|embed|live)/([A-Za-z0-9_-]{11})", parsed.path)
                if m:
                    return m.group(1)
        except Exception:
            pass
        return None

    @staticmethod
    def _normalize_channel_url(raw: str) -> str:
        s = raw.strip()
        if s.startswith("http://") or s.startswith("https://"):
            return s
        if s.startswith("@"):
            return f"https://www.youtube.com/{s}/videos"
        if "youtube.com" in s.lower():
            return f"https://{s}"
        return f"https://www.youtube.com/@{s.lstrip('@')}/videos"

    def _resolve_video_ids(self, identifier: str, max_videos: int = 3) -> List[str]:
        vid = self._extract_video_id(identifier)
        if vid:
            return [vid]

        # Channel / handle / playlist -> gunakan yt-dlp untuk ambil 3 video terbaru
        import yt_dlp

        target_url = self._normalize_channel_url(identifier)
        if ("/@" in target_url or "/channel/" in target_url or "/c/" in target_url) and not target_url.rstrip("/").endswith(("/videos", "/shorts", "/streams")):
            target_url = target_url.rstrip("/") + "/videos"

        ydl_opts = {
            "quiet": True,
            "no_warnings": True,
            "extract_flat": True,
            "playlistend": max_videos,
            "socket_timeout": 15,
            "ignoreerrors": True,
        }
        video_ids: List[str] = []
        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            info = ydl.extract_info(target_url, download=False)
            if not info:
                return []
            if info.get("entries"):
                for entry in info["entries"]:
                    if entry and entry.get("id") and re.fullmatch(r"[A-Za-z0-9_-]{11}", str(entry["id"])):
                        video_ids.append(str(entry["id"]))
                        if len(video_ids) >= max_videos:
                            break
            elif info.get("id") and re.fullmatch(r"[A-Za-z0-9_-]{11}", str(info["id"])):
                video_ids.append(str(info["id"]))
        return video_ids

    def _download_video_comments(self, video_id: str, limit: int) -> List[ScrapedComment]:
        from youtube_comment_downloader import YoutubeCommentDownloader, SORT_BY_RECENT, SORT_BY_POPULAR

        downloader = YoutubeCommentDownloader()
        video_url = f"https://www.youtube.com/watch?v={video_id}"
        comments: List[ScrapedComment] = []

        for sort_mode in (SORT_BY_RECENT, SORT_BY_POPULAR):
            try:
                gen = downloader.get_comments_from_url(video_url, sort_by=sort_mode)
                for item in gen:
                    text = (item.get("text") or "").strip()
                    if not text:
                        continue
                    cid = str(item.get("cid") or "").strip()
                    author = (item.get("author") or "YouTube User").strip().lstrip("@")
                    ts_raw = item.get("time_parsed")
                    created_at = (
                        datetime.fromtimestamp(float(ts_raw), tz=timezone.utc)
                        if ts_raw
                        else None
                    )
                    source_url = (
                        f"https://www.youtube.com/watch?v={video_id}&lc={cid}"
                        if cid
                        else video_url
                    )
                    comments.append(
                        ScrapedComment(
                            id=cid or _stable_id("yt", video_id, author, text[:40]),
                            platform=self.platform,
                            user=author,
                            text=text,
                            created_at=created_at,
                            source_url=source_url,
                            likes=_parse_int_count(item.get("votes")),
                            replies=_parse_int_count(item.get("replies")),
                        )
                    )
                    if len(comments) >= limit:
                        break
                if comments:
                    break
            except Exception as e:
                logger.warning(f"YouTube comment download error ({video_id}, sort={sort_mode}): {e}")
                continue
        return comments

    def scrape(self, identifier: str, limit: int = 30) -> Tuple[List[ScrapedComment], str]:
        if not identifier or not identifier.strip():
            return [], "URL atau channel YouTube kosong."

        video_ids = self._resolve_video_ids(identifier, max_videos=3)
        if not video_ids:
            return [], f"Tidak dapat menemukan video YouTube dari input '{identifier}'."

        per_video_limit = max(5, (limit + len(video_ids) - 1) // len(video_ids))
        all_comments: List[ScrapedComment] = []
        seen_ids = set()

        for vid in video_ids:
            if len(all_comments) >= limit:
                break
            batch = self._download_video_comments(vid, min(per_video_limit, limit - len(all_comments)))
            for c in batch:
                if c.id not in seen_ids:
                    seen_ids.add(c.id)
                    all_comments.append(c)

        if not all_comments:
            return [], f"Video ditemukan ({len(video_ids)} video), namun tidak ada komentar publik yang dapat ditarik."
        return all_comments[:limit], f"Berhasil menarik {len(all_comments[:limit])} komentar nyata dari {len(video_ids)} video YouTube."


# ==============================================================================
# 2. GOOGLE MAPS SCRAPER (Playwright Chromium Headless + Google Places fallback)
# ==============================================================================

class GoogleReviewScraper(BaseScraper):
    """
    Zero-budget Google Maps Reviews Scraper menggunakan Playwright Chromium Headless.
    Mendukung:
    - Link pendek Google Maps (https://maps.app.goo.gl/...)
    - Link lengkap Google Maps (/maps/place/... atau /maps/search/...)
    - Nama bisnis / query pencarian lokasi
    - Place ID (ChIJ...) jika GOOGLE_PLACES_API_KEY tersedia
    """

    def __init__(self, api_key: Optional[str] = None):
        super().__init__()
        self.platform = "google"
        self.api_key = api_key or os.getenv("GOOGLE_PLACES_API_KEY")

    def _scrape_places_api(self, place_id: str, limit: int) -> List[ScrapedComment]:
        url = "https://maps.googleapis.com/maps/api/place/details/json"
        params = {
            "place_id": place_id,
            "fields": "reviews,url",
            "key": self.api_key,
            "language": "id",
        }
        resp = requests.get(url, params=params, timeout=15)
        data = resp.json()
        result = data.get("result", {})
        place_url = result.get("url")
        comments: List[ScrapedComment] = []
        for i, review in enumerate(result.get("reviews", [])[:limit]):
            text = (review.get("text") or "").strip()
            if not text:
                continue
            comments.append(
                ScrapedComment(
                    id=f"gmaps_{review.get('time', i)}",
                    platform=self.platform,
                    user=review.get("author_name", "Google Reviewer"),
                    text=text,
                    created_at=datetime.fromtimestamp(review["time"], tz=timezone.utc) if review.get("time") else None,
                    source_url=review.get("author_url") or place_url,
                    likes=0,
                    replies=0,
                )
            )
        return comments

    def _scrape_playwright(self, identifier: str, limit: int) -> Tuple[List[ScrapedComment], str]:
        from playwright.sync_api import sync_playwright

        raw = identifier.strip()
        if raw.startswith("http://") or raw.startswith("https://"):
            target_url = raw
        else:
            target_url = f"https://www.google.com/maps/search/{quote_plus(raw)}"

        comments: List[ScrapedComment] = []

        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=["--disable-blink-features=AutomationControlled", "--no-sandbox"],
            )
            context = browser.new_context(
                locale="id-ID",
                user_agent=DEFAULT_USER_AGENT,
                viewport={"width": 1280, "height": 900},
            )
            page = context.new_page()
            try:
                page.goto(target_url, wait_until="domcontentloaded", timeout=30000)
                page.wait_for_timeout(3000)

                # Handle Google cookie consent screen jika muncul
                for sel in [
                    'button:has-text("Accept all")',
                    'button:has-text("Terima semua")',
                    'button:has-text("Setuju")',
                ]:
                    try:
                        btn = page.locator(sel).first
                        if btn.is_visible(timeout=1500):
                            btn.click()
                            page.wait_for_timeout(1500)
                            break
                    except Exception:
                        pass

                # Jika mendarat di daftar hasil pencarian (bukan halaman tempat langsung), klik hasil pertama
                if "/maps/search/" in page.url and page.locator("a.hfpxzc").count() > 0:
                    try:
                        page.locator("a.hfpxzc").first.click()
                        page.wait_for_timeout(3000)
                    except Exception:
                        pass

                # Klik tab "Ulasan" / "Reviews"
                clicked_tab = False
                for tab_sel in [
                    'button[role="tab"]:has-text("Ulasan")',
                    'button[role="tab"]:has-text("Reviews")',
                    'button[aria-label*="Ulasan"]',
                    'button[aria-label*="Reviews"]',
                ]:
                    try:
                        tab = page.locator(tab_sel).first
                        if tab.is_visible(timeout=2500):
                            tab.click()
                            clicked_tab = True
                            page.wait_for_timeout(2200)
                            break
                    except Exception:
                        pass

                # Pilih urutan "Terbaru" / "Newest" agar ulasan yang ditarik benar-benar real-time
                for sort_sel in [
                    'button[aria-label*="Urutkan"]',
                    'button[aria-label*="Sort"]',
                    'button[data-value="Urutkan"]',
                    'button[data-value="Sort"]',
                    'button:has-text("Urutkan")',
                    'button:has-text("Sort")',
                ]:
                    try:
                        sort_btn = page.locator(sort_sel).first
                        if sort_btn.is_visible(timeout=1500):
                            sort_btn.click()
                            page.wait_for_timeout(900)
                            for newest_sel in [
                                'div[role="menuitemradio"]:has-text("Terbaru")',
                                'div[role="menuitemradio"]:has-text("Newest")',
                                'li[role="menuitemradio"]:has-text("Terbaru")',
                                'li[role="menuitemradio"]:has-text("Newest")',
                            ]:
                                opt = page.locator(newest_sel).first
                                if opt.is_visible(timeout=1200):
                                    opt.click()
                                    page.wait_for_timeout(2000)
                                    break
                            break
                    except Exception:
                        pass

                # Tarik hingga safe_limit ulasan BERTEKS (maks 200), dengan scroll otomatis hingga target tercapai atau mentok
                safe_limit = max(1, min(limit, 200))
                max_scroll_rounds = max(10, min(60, safe_limit))
                prev_cards_count = 0
                stagnant_rounds = 0

                for _ in range(max_scroll_rounds):
                    # Hitung ulasan yang benar-benar memiliki teks (bukan bintang-only)
                    text_reviews_count = page.locator("div.jftiEf span.wiI7pd").count()
                    if text_reviews_count >= safe_limit:
                        break

                    cards_count = page.locator("div.jftiEf").count()
                    if cards_count == prev_cards_count:
                        stagnant_rounds += 1
                        if stagnant_rounds >= 4:
                            break
                    else:
                        stagnant_rounds = 0
                        prev_cards_count = cards_count

                    # Scroll scrollable panel + scroll kartu terakhir ke viewport untuk memicu lazy-load Google Maps
                    page.evaluate(
                        """() => {
                            const containers = Array.from(document.querySelectorAll('div.m6QErb.DxyBCb, div[role="feed"]'));
                            for (const el of containers) {
                                if (el.scrollHeight > el.clientHeight) {
                                    el.scrollTop = el.scrollHeight;
                                }
                            }
                            const cards = document.querySelectorAll('div.jftiEf');
                            if (cards.length > 0) {
                                cards[cards.length - 1].scrollIntoView({ behavior: 'instant', block: 'end' });
                            }
                        }"""
                    )
                    page.wait_for_timeout(int(random.uniform(900, 1500)))

                # Klik semua tombol "Lainnya" / "More" sekaligus via JS agar teks ulasan penuh
                try:
                    page.evaluate(
                        """() => {
                            document.querySelectorAll('button.w8nwRe').forEach(btn => {
                                try { btn.click(); } catch (e) {}
                            });
                        }"""
                    )
                    page.wait_for_timeout(400)
                except Exception:
                    pass

                canonical_url = page.url

                # Ekstrak ulasan beserta waktu relatif asli dari DOM
                extracted = page.evaluate(
                    """(maxCount) => {
                        const cards = Array.from(document.querySelectorAll('div.jftiEf'));
                        const out = [];
                        for (const card of cards) {
                            const textEl = card.querySelector('span.wiI7pd');
                            const text = textEl ? textEl.innerText.trim() : '';
                            if (!text) continue;
                            const authorEl = card.querySelector('div.d4r55');
                            const author = authorEl ? authorEl.innerText.trim() : 'Google Reviewer';
                            const timeEl = card.querySelector('span.rsqaWe');
                            const relTime = timeEl ? timeEl.innerText.trim() : '';
                            const reviewId = card.getAttribute('data-review-id') || '';
                            const likeEl = card.querySelector('span.pkWtMe');
                            const likes = likeEl ? likeEl.innerText.trim() : '0';
                            out.push({ id: reviewId, user: author, text, likes, relTime });
                            if (out.length >= maxCount) break;
                        }
                        return out;
                    }""",
                    safe_limit,
                )

                seen = set()
                for item in extracted:
                    text = (item.get("text") or "").strip()
                    if not text:
                        continue
                    rid = item.get("id") or _stable_id("gmaps", item.get("user", ""), text[:50])
                    if rid in seen:
                        continue
                    seen.add(rid)
                    comments.append(
                        ScrapedComment(
                            id=rid,
                            platform=self.platform,
                            user=item.get("user") or "Google Reviewer",
                            text=text,
                            created_at=_parse_relative_time_str(item.get("relTime")),
                            source_url=canonical_url,
                            likes=_parse_int_count(item.get("likes")),
                            replies=0,
                        )
                    )

                if not comments:
                    hint = "Tab Ulasan tidak ditemukan" if not clicked_tab else "Tidak ada ulasan teks yang ditemukan"
                    return [], f"Google Maps: {hint} pada URL tersebut."
                return comments, f"Berhasil menarik {len(comments)} ulasan nyata dari Google Maps."
            finally:
                browser.close()

    def scrape(self, identifier: str, limit: int = 30) -> Tuple[List[ScrapedComment], str]:
        if not identifier or not identifier.strip():
            return [], "URL atau nama lokasi Google Maps kosong."

        if self.api_key and identifier.strip().startswith("ChIJ"):
            try:
                api_comments = self._scrape_places_api(identifier.strip(), limit)
                if api_comments:
                    return api_comments, f"Berhasil menarik {len(api_comments)} ulasan nyata via Google Places API."
            except Exception as e:
                logger.warning(f"Google Places API error: {e}")

        return self._scrape_playwright(identifier, limit)


# ==============================================================================
# 3. INSTAGRAM SCRAPER (Session ID + CSRF Token + Polite Rate Limiter)
# ==============================================================================

_IG_SHORTCODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"


class InstagramRateLimiter:
    """
    Thread-safe polite rate limiter untuk Instagram scraping realtime:
    - Menjaga jeda acak manusiawi antar request (default 2.5 - 5.5 detik).
    - Membatasi jumlah request per menit (default 10 req/menit) via sliding window.
    - Menghormati HTTP 429 / Retry-After dengan cooldown backoff agar tidak spam.
    """

    def __init__(self):
        self._lock = threading.Lock()
        self._timestamps: deque = deque()
        self._last_request_at: float = 0.0
        self._cooldown_until: float = 0.0

    @staticmethod
    def _get_limits() -> Tuple[float, float, int]:
        try:
            min_d = max(1.0, float(os.getenv("INSTAGRAM_MIN_DELAY_SEC", "2.5")))
        except ValueError:
            min_d = 2.5
        try:
            max_d = max(min_d + 0.5, float(os.getenv("INSTAGRAM_MAX_DELAY_SEC", "5.5")))
        except ValueError:
            max_d = max(min_d + 0.5, 5.5)
        try:
            max_rpm = max(1, min(30, int(os.getenv("INSTAGRAM_MAX_REQ_PER_MIN", "10"))))
        except ValueError:
            max_rpm = 10
        return min_d, max_d, max_rpm

    def wait(self) -> float:
        """Tunggu sesuai rate limit & jitter manusiawi. Return durasi tidur (detik)."""
        with self._lock:
            min_d, max_d, max_rpm = self._get_limits()
            now = time.monotonic()
            sleep_for = 0.0

            # 1. Hormati cooldown dari HTTP 429 sebelumnya
            if self._cooldown_until > now:
                sleep_for = max(sleep_for, self._cooldown_until - now)

            # 2. Sliding window 60 detik
            while self._timestamps and (now - self._timestamps[0]) >= 60.0:
                self._timestamps.popleft()
            if len(self._timestamps) >= max_rpm:
                window_wait = 60.0 - (now - self._timestamps[0]) + random.uniform(0.5, 1.5)
                sleep_for = max(sleep_for, window_wait)

            # 3. Jeda manusiawi antar request berturut-turut
            if self._last_request_at > 0:
                target_gap = random.uniform(min_d, max_d)
                elapsed = now - self._last_request_at
                if elapsed < target_gap:
                    sleep_for = max(sleep_for, target_gap - elapsed)

            if sleep_for > 0:
                # Cap max sleep di dalam 1 HTTP request agar tidak menggantung terlalu lama
                actual_sleep = min(sleep_for, 20.0)
                time.sleep(actual_sleep)

            done = time.monotonic()
            self._last_request_at = done
            self._timestamps.append(done)
            return sleep_for

    def record_rate_limit(self, retry_after: Optional[float] = None) -> None:
        """Catat cooldown saat menerima HTTP 429 atau sinyal rate-limit."""
        with self._lock:
            backoff = float(retry_after) if retry_after else 30.0
            self._cooldown_until = max(self._cooldown_until, time.monotonic() + min(backoff, 120.0))


_IG_RATE_LIMITER = InstagramRateLimiter()


class InstagramScraper(BaseScraper):
    """
    Real-Time Authenticated Instagram Scraper dengan Rate Limiter:
    - Flow autentikasi menggunakan `INSTAGRAM_SESSION_ID` + `INSTAGRAM_CSRF_TOKEN`
      (dapat diambil dari DevTools -> Application -> Cookies -> https://www.instagram.com).
    - Jika `INSTAGRAM_CSRF_TOKEN` belum diisi, otomatis mengambil `csrftoken` dari cookie
      sesi terautentikasi pada halaman utama Instagram.
    - Stage 1: Authenticated Web API (`/api/v1/media/{media_id}/comments/`) dengan pagination & rate limit.
    - Stage 2: Playwright Headless dengan injeksi `sessionid` + `csrftoken` + `ds_user_id`.
    - Stage 3: Fallback Instaloader dengan injeksi cookie yang sama.
    """

    IG_WEB_APP_ID = "936619743392459"

    def __init__(self, session_id: Optional[str] = None, csrf_token: Optional[str] = None):
        super().__init__()
        self.platform = "instagram"
        self._explicit_session_id = session_id
        self._explicit_csrf_token = csrf_token

    @property
    def session_id(self) -> str:
        reload_scraper_env()
        return (self._explicit_session_id or os.getenv("INSTAGRAM_SESSION_ID") or "").strip()

    @property
    def csrf_token(self) -> str:
        reload_scraper_env()
        return (self._explicit_csrf_token or os.getenv("INSTAGRAM_CSRF_TOKEN") or "").strip()

    @staticmethod
    def _safe_comment_cap(requested_limit: int) -> int:
        """Anti-bot cap: batasi maksimal komentar Instagram per scrape (default 100, maks 200)."""
        try:
            env_cap = int(os.getenv("INSTAGRAM_MAX_COMMENTS", "100"))
        except ValueError:
            env_cap = 100
        hard_cap = max(1, min(env_cap, 200))
        return max(1, min(requested_limit, hard_cap))

    @staticmethod
    def _extract_ds_user_id(session_id: str) -> str:
        if not session_id:
            return ""
        decoded = unquote(session_id)
        first_part = decoded.split(":", 1)[0]
        return first_part if first_part.isdigit() else ""

    @staticmethod
    def _extract_shortcode(raw: str) -> Optional[str]:
        m = re.search(r"instagram\.com/(?:p|reel|reels|tv)/([A-Za-z0-9_-]+)", raw)
        return m.group(1) if m else None

    @staticmethod
    def _extract_username(raw: str) -> Optional[str]:
        s = raw.strip()
        if s.startswith("@"):
            return s[1:].strip("/")
        m = re.search(r"instagram\.com/([A-Za-z0-9._]+)/?", s)
        if m and m.group(1).lower() not in {"p", "reel", "reels", "tv", "explore", "stories", "accounts"}:
            return m.group(1)
        if re.fullmatch(r"[A-Za-z0-9._]{2,30}", s):
            return s
        return None

    @staticmethod
    def _shortcode_to_media_id(shortcode: str) -> Optional[str]:
        """Konversi shortcode Instagram (/p/SHORTCODE/) ke numeric media_id secara lokal."""
        if not shortcode:
            return None
        code = shortcode[:11] if len(shortcode) > 11 else shortcode
        media_id = 0
        for ch in code:
            idx = _IG_SHORTCODE_ALPHABET.find(ch)
            if idx == -1:
                return None
            media_id = media_id * 64 + idx
        return str(media_id)

    def _build_session(self) -> Tuple[requests.Session, str]:
        """Bangun requests.Session dengan sessionid + csrftoken + ds_user_id."""
        sess = requests.Session()
        sid = self.session_id
        csrf = self.csrf_token
        ds_uid = self._extract_ds_user_id(sid)

        if sid:
            sess.cookies.set("sessionid", sid, domain=".instagram.com", path="/")
        if ds_uid:
            sess.cookies.set("ds_user_id", ds_uid, domain=".instagram.com", path="/")
        if csrf:
            sess.cookies.set("csrftoken", csrf, domain=".instagram.com", path="/")

        sess.headers.update(
            {
                "User-Agent": DEFAULT_USER_AGENT,
                "Accept": "*/*",
                "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
                "X-IG-App-ID": self.IG_WEB_APP_ID,
                "X-ASBD-ID": "129477",
                "X-IG-WWW-Claim": "0",
                "X-Requested-With": "XMLHttpRequest",
                "Sec-Fetch-Site": "same-origin",
                "Sec-Fetch-Mode": "cors",
                "Sec-Fetch-Dest": "empty",
                "Origin": "https://www.instagram.com",
                "Referer": "https://www.instagram.com/",
            }
        )

        # Auto-bootstrap csrftoken dari halaman Instagram jika user hanya mengisi sessionid
        if sid and not csrf:
            try:
                _IG_RATE_LIMITER.wait()
                boot = sess.get("https://www.instagram.com/", timeout=15)
                csrf = sess.cookies.get("csrftoken") or ""
                if not csrf:
                    m_csrf = re.search(r'"csrf_token":"([^"]+)"', boot.text)
                    if m_csrf:
                        csrf = m_csrf.group(1)
                        sess.cookies.set("csrftoken", csrf, domain=".instagram.com", path="/")
            except Exception as e:
                logger.warning(f"Gagal auto-bootstrap csrftoken Instagram: {e}")

        if csrf:
            sess.headers["X-CSRFToken"] = csrf

        return sess, csrf

    def _resolve_profile_posts_via_api(
        self, sess: requests.Session, username: str, max_posts: int = 2
    ) -> List[Tuple[str, str]]:
        """Ambil daftar (media_id, shortcode) terbaru dari profil publik via Web API."""
        _IG_RATE_LIMITER.wait()
        url = f"https://www.instagram.com/api/v1/users/web_profile_info/?username={quote_plus(username)}"
        resp = sess.get(
            url,
            headers={"Referer": f"https://www.instagram.com/{username}/"},
            timeout=15,
        )
        if resp.status_code == 429:
            _IG_RATE_LIMITER.record_rate_limit(resp.headers.get("Retry-After"))
            raise RuntimeError("Instagram rate limit (HTTP 429) saat membaca profil.")
        if resp.status_code in (401, 403):
            raise RuntimeError("Sesi Instagram (sessionid / csrftoken) tidak valid atau kedaluwarsa.")
        if resp.status_code != 200:
            return []

        payload = resp.json()
        edges = (
            payload.get("data", {})
            .get("user", {})
            .get("edge_owner_to_timeline_media", {})
            .get("edges", [])
        )
        posts: List[Tuple[str, str]] = []
        for edge in edges[:max_posts]:
            node = edge.get("node", {})
            mid = str(node.get("id") or "")
            sc = str(node.get("shortcode") or "")
            if mid and sc:
                posts.append((mid, sc))
        return posts

    def _scrape_via_web_api(
        self, shortcode: Optional[str], username: Optional[str], limit: int
    ) -> Tuple[List[ScrapedComment], Optional[str]]:
        """
        Stage 1 (Tercepat & Real-time): Tarik komentar langsung via Instagram Web API
        menggunakan sessionid + csrftoken + polite rate limiter.
        """
        if not self.session_id:
            return [], "INSTAGRAM_SESSION_ID belum diisi."

        sess, csrf = self._build_session()
        if not csrf:
            logger.info("Instagram csrftoken kosong; melanjutkan dengan sessionid saja.")

        targets: List[Tuple[str, str]] = []
        if shortcode:
            mid = self._shortcode_to_media_id(shortcode)
            if mid:
                targets.append((mid, shortcode))
        elif username:
            targets = self._resolve_profile_posts_via_api(sess, username, max_posts=2)

        if not targets:
            return [], None

        comments: List[ScrapedComment] = []
        seen = set()
        per_post_limit = max(3, (limit + len(targets) - 1) // len(targets))
        confirmed_empty_by_api = False

        for media_id, sc in targets:
            if len(comments) >= limit:
                break
            next_min_id: Optional[str] = None
            post_collected = 0
            # Pagination sesuai jumlah komentar yang diminta (maks 15 halaman)
            max_pages = max(1, min(15, (per_post_limit // 12) + 2))

            for _ in range(max_pages):
                if len(comments) >= limit or post_collected >= per_post_limit:
                    break

                _IG_RATE_LIMITER.wait()
                api_url = f"https://www.instagram.com/api/v1/media/{media_id}/comments/"
                params = {
                    "can_support_threading": "true",
                    "permalink_enabled": "false",
                }
                if next_min_id:
                    params["min_id"] = next_min_id

                resp = sess.get(
                    api_url,
                    params=params,
                    headers={"Referer": f"https://www.instagram.com/p/{sc}/"},
                    timeout=18,
                )

                if resp.status_code == 429:
                    _IG_RATE_LIMITER.record_rate_limit(resp.headers.get("Retry-After"))
                    return comments, "Instagram rate limit (HTTP 429) tercapai — tunggu beberapa menit sebelum mencoba lagi."

                if resp.status_code in (401, 403):
                    return comments, "Sesi Instagram (sessionid/csrftoken) ditolak atau sudah kedaluwarsa. Perbarui dari DevTools -> Application -> Cookies."

                if resp.status_code != 200:
                    break

                content_type = resp.headers.get("content-type") or ""
                if "application/json" not in content_type:
                    # Biasanya redirect ke halaman login / challenge
                    if "login" in resp.url.lower() or "challenge" in resp.url.lower():
                        return comments, "Instagram meminta verifikasi login/challenge ulang pada sesi ini."
                    break

                data = resp.json()
                if data.get("require_login") or data.get("message") == "challenge_required":
                    return comments, "Sesi Instagram memerlukan verifikasi ulang (login/challenge_required)."

                if data.get("comments_disabled"):
                    return [], "Komentar dinonaktifkan pada postingan Instagram tersebut."

                raw_list = data.get("comments") or []
                if not raw_list:
                    if data.get("status") == "ok":
                        confirmed_empty_by_api = True
                    break

                for c in raw_list:
                    txt = (c.get("text") or "").strip()
                    if not txt:
                        continue
                    pk = str(c.get("pk") or "")
                    cid = pk or _stable_id("ig", (c.get("user") or {}).get("username", ""), txt[:40])
                    if cid in seen:
                        continue
                    seen.add(cid)

                    uname = (c.get("user") or {}).get("username") or "instagram_user"
                    ts_val = c.get("created_at_utc") or c.get("created_at")
                    created_at = (
                        datetime.fromtimestamp(float(ts_val), tz=timezone.utc)
                        if ts_val
                        else None
                    )
                    source_url = (
                        f"https://www.instagram.com/p/{sc}/c/{pk}/"
                        if pk
                        else f"https://www.instagram.com/p/{sc}/"
                    )
                    comments.append(
                        ScrapedComment(
                            id=cid,
                            platform=self.platform,
                            user=uname,
                            text=txt,
                            created_at=created_at,
                            source_url=source_url,
                            likes=_parse_int_count(c.get("comment_like_count")),
                            replies=_parse_int_count(c.get("child_comment_count")),
                        )
                    )
                    post_collected += 1
                    if len(comments) >= limit or post_collected >= per_post_limit:
                        break

                next_min_id = data.get("next_min_id")
                if not next_min_id:
                    break

        comments.sort(
            key=lambda item: item.created_at or datetime.min.replace(tzinfo=timezone.utc),
            reverse=True,
        )
        if not comments and confirmed_empty_by_api:
            return [], "Postingan Instagram ditemukan, namun belum memiliki komentar publik."
        return comments, None

    def _scrape_via_playwright(self, target_url: str, limit: int) -> List[ScrapedComment]:
        """Stage 2: Playwright Headless dengan injeksi sessionid + csrftoken + ds_user_id."""
        from playwright.sync_api import sync_playwright

        comments: List[ScrapedComment] = []
        captured_json_comments: List[Dict] = []

        with sync_playwright() as p:
            browser = p.chromium.launch(
                headless=True,
                args=["--disable-blink-features=AutomationControlled", "--no-sandbox"],
            )
            context = browser.new_context(
                user_agent=DEFAULT_USER_AGENT,
                viewport={"width": 1280, "height": 900},
                locale="id-ID",
            )
            cookies_to_add = []
            if self.session_id:
                cookies_to_add.append(
                    {
                        "name": "sessionid",
                        "value": self.session_id,
                        "domain": ".instagram.com",
                        "path": "/",
                        "httpOnly": True,
                        "secure": True,
                    }
                )
                ds_uid = self._extract_ds_user_id(self.session_id)
                if ds_uid:
                    cookies_to_add.append(
                        {
                            "name": "ds_user_id",
                            "value": ds_uid,
                            "domain": ".instagram.com",
                            "path": "/",
                            "secure": True,
                        }
                    )
            csrf_val = self.csrf_token
            if not csrf_val and self.session_id:
                try:
                    _, csrf_val = self._build_session()
                except Exception:
                    csrf_val = ""
            if csrf_val:
                cookies_to_add.append(
                    {
                        "name": "csrftoken",
                        "value": csrf_val,
                        "domain": ".instagram.com",
                        "path": "/",
                        "secure": True,
                    }
                )
            if cookies_to_add:
                context.add_cookies(cookies_to_add)

            page = context.new_page()

            def _handle_response(response):
                try:
                    url = response.url
                    if "/comments/" in url or "graphql" in url:
                        ct = (response.headers.get("content-type") or "").lower()
                        if response.status == 200 and any(t in ct for t in ("json", "javascript", "text/plain")):
                            raw_text = response.text().lstrip()
                            if raw_text.startswith("for (;;);"):
                                raw_text = raw_text[9:].lstrip()
                            # Instagram /api/graphql kadang mengirim JSON tunggal atau multi-line NDJSON
                            payloads = []
                            try:
                                payloads.append(json.loads(raw_text))
                            except json.JSONDecodeError:
                                for line in raw_text.splitlines():
                                    line = line.strip()
                                    if line.startswith("{"):
                                        try:
                                            payloads.append(json.loads(line))
                                        except Exception:
                                            pass

                            def _walk(obj):
                                if isinstance(obj, dict):
                                    # Format 1: GraphQL baru Reels/Posts (comments_connection / xdt_api__v1__media__media_id__comments__connection)
                                    for conn_key in (
                                        "comments_connection",
                                        "xdt_api__v1__media__media_id__comments__connection",
                                        "edge_media_to_parent_comment",
                                    ):
                                        conn = obj.get(conn_key)
                                        if isinstance(conn, dict) and isinstance(conn.get("edges"), list):
                                            for edge in conn["edges"]:
                                                node = (edge or {}).get("node") or {}
                                                txt = (node.get("text") or "").strip()
                                                if not txt:
                                                    continue
                                                user_obj = node.get("user") or node.get("owner") or {}
                                                likes_val = node.get("comment_like_count")
                                                if likes_val is None:
                                                    likes_val = (node.get("edge_liked_by") or {}).get("count", 0)
                                                captured_json_comments.append(
                                                    {
                                                        "id": str(node.get("pk") or node.get("id") or ""),
                                                        "user": user_obj.get("username") or "ig_user",
                                                        "text": txt,
                                                        "created_at": node.get("created_at_utc") or node.get("created_at"),
                                                        "likes": likes_val,
                                                        "replies": node.get("child_comment_count", 0),
                                                    }
                                                )
                                    for v in obj.values():
                                        _walk(v)
                                elif isinstance(obj, list):
                                    for item in obj:
                                        _walk(item)

                            for payload in payloads:
                                if isinstance(payload, dict) and isinstance(payload.get("comments"), list):
                                    for c in payload["comments"]:
                                        txt = (c.get("text") or "").strip()
                                        if txt:
                                            captured_json_comments.append(
                                                {
                                                    "id": str(c.get("pk") or c.get("id") or ""),
                                                    "user": (c.get("user") or {}).get("username", "ig_user"),
                                                    "text": txt,
                                                    "created_at": c.get("created_at_utc") or c.get("created_at"),
                                                    "likes": c.get("comment_like_count", 0),
                                                    "replies": c.get("child_comment_count", 0),
                                                }
                                            )
                                _walk(payload)
                except Exception:
                    pass

            page.on("response", _handle_response)

            try:
                _IG_RATE_LIMITER.wait()
                page.goto(target_url, wait_until="domcontentloaded", timeout=30000)
                page.wait_for_timeout(int(random.uniform(3500, 5000)))

                # Jika target adalah profil (bukan /p/ atau /reel/), buka postingan pertama
                if not self._extract_shortcode(page.url):
                    post_link = page.locator('a[href*="/p/"], a[href*="/reel/"]').first
                    if post_link.count() > 0:
                        href = post_link.get_attribute("href")
                        if href:
                            full_post_url = href if href.startswith("http") else f"https://www.instagram.com{href}"
                            _IG_RATE_LIMITER.wait()
                            page.goto(full_post_url, wait_until="domcontentloaded", timeout=30000)
                            page.wait_for_timeout(int(random.uniform(3500, 5000)))

                # Untuk Reels, panel komentar baru terbuka setelah klik tombol Komentar/Comment
                for sel in [
                    'div[role="button"]:has(svg[aria-label*="Komentar"])',
                    'div[role="button"]:has(svg[aria-label*="Comment"])',
                    'svg[aria-label="Komentar"]',
                    'svg[aria-label="Comment"]',
                ]:
                    try:
                        btn = page.locator(sel).first
                        if btn.count() > 0 and btn.is_visible(timeout=1500):
                            btn.click(timeout=2500)
                            page.wait_for_timeout(int(random.uniform(3000, 4500)))
                            break
                    except Exception:
                        pass

                canonical_url = page.url
                sc = self._extract_shortcode(canonical_url)

                # Anti-bot: maksimal 1 scroll ringan (0 scroll jika komentar awal sudah cukup)
                for _ in range(1):
                    if len(captured_json_comments) >= limit:
                        break
                    page.evaluate(
                        """() => {
                            const dialogs = Array.from(document.querySelectorAll('div[role="dialog"] div, section div'));
                            const scrollable = dialogs.find(el => el.scrollHeight > el.clientHeight + 50 && el.clientHeight > 200);
                            if (scrollable) {
                                scrollable.scrollTop = scrollable.scrollHeight;
                            } else {
                                window.scrollBy(0, 500);
                            }
                        }"""
                    )
                    page.wait_for_timeout(int(random.uniform(2200, 3600)))

                seen = set()
                for c in captured_json_comments:
                    cid = c["id"] or _stable_id("ig", c["user"], c["text"][:40])
                    if cid in seen:
                        continue
                    seen.add(cid)
                    ts = (
                        datetime.fromtimestamp(float(c["created_at"]), tz=timezone.utc)
                        if c.get("created_at")
                        else None
                    )
                    src_url = (
                        f"https://www.instagram.com/p/{sc}/c/{c['id']}/"
                        if sc and c["id"]
                        else canonical_url
                    )
                    comments.append(
                        ScrapedComment(
                            id=cid,
                            platform=self.platform,
                            user=c["user"],
                            text=c["text"],
                            created_at=ts,
                            source_url=src_url,
                            likes=_parse_int_count(c.get("likes")),
                            replies=_parse_int_count(c.get("replies")),
                        )
                    )
                    if len(comments) >= limit:
                        break

                if not comments:
                    dom_items = page.evaluate(
                        """(maxCount) => {
                            const results = [];
                            for (const el of document.querySelectorAll('ul._a9ym, div._a9zs')) {
                                const text = (el.innerText || '').trim();
                                if (text && text.length > 2) {
                                    results.push({ user: 'instagram_user', text });
                                    if (results.length >= maxCount) break;
                                }
                            }
                            return results;
                        }""",
                        limit,
                    )
                    for item in dom_items:
                        txt = item["text"].strip()
                        cid = _stable_id("ig_dom", txt[:50])
                        if cid in seen:
                            continue
                        seen.add(cid)
                        comments.append(
                            ScrapedComment(
                                id=cid,
                                platform=self.platform,
                                user=item["user"],
                                text=txt,
                                created_at=None,
                                source_url=canonical_url,
                                likes=0,
                                replies=0,
                            )
                        )
            finally:
                browser.close()

        return comments

    def _scrape_via_instaloader(self, shortcode: str, limit: int) -> List[ScrapedComment]:
        """Stage 3: Fallback Instaloader dengan injeksi sessionid + csrftoken."""
        import instaloader

        L = instaloader.Instaloader(
            download_pictures=False,
            download_videos=False,
            download_video_thumbnails=False,
            save_metadata=False,
            quiet=True,
        )
        if self.session_id:
            L.context._session.cookies.set("sessionid", self.session_id, domain=".instagram.com")
        if self.csrf_token:
            L.context._session.cookies.set("csrftoken", self.csrf_token, domain=".instagram.com")

        _IG_RATE_LIMITER.wait()
        post = instaloader.Post.from_shortcode(L.context, shortcode)
        canonical_url = f"https://www.instagram.com/p/{shortcode}/"
        comments: List[ScrapedComment] = []

        for c in post.get_comments():
            txt = (c.text or "").strip()
            if not txt:
                continue
            comments.append(
                ScrapedComment(
                    id=str(c.id),
                    platform=self.platform,
                    user=c.owner.username if c.owner else "instagram_user",
                    text=txt,
                    created_at=c.created_at_utc.replace(tzinfo=timezone.utc) if c.created_at_utc else None,
                    source_url=f"https://www.instagram.com/p/{shortcode}/c/{c.id}/",
                    likes=int(getattr(c, "likes_count", 0) or 0),
                    replies=0,
                )
            )
            if len(comments) >= limit:
                break
        return comments

    def scrape(self, identifier: str, limit: int = 15) -> Tuple[List[ScrapedComment], str]:
        reload_scraper_env()
        if not identifier or not identifier.strip():
            return [], "URL postingan atau profil Instagram kosong."

        safe_limit = self._safe_comment_cap(limit)
        shortcode = self._extract_shortcode(identifier)
        username = self._extract_username(identifier)

        if shortcode:
            is_reel = "/reel/" in identifier.lower() or "/reels/" in identifier.lower()
            target_url = (
                f"https://www.instagram.com/reel/{shortcode}/"
                if is_reel
                else f"https://www.instagram.com/p/{shortcode}/"
            )
        elif username:
            target_url = f"https://www.instagram.com/{username}/"
        else:
            target_url = identifier.strip()

        api_warning: Optional[str] = None

        # Stage 1: Direct Authenticated Web API (sessionid + csrftoken + rate limiter)
        if self.session_id:
            try:
                api_comments, api_warning = self._scrape_via_web_api(shortcode, username, safe_limit)
                if api_comments:
                    mode_note = "sessionid + csrftoken" if self.csrf_token else "sessionid + auto-csrf"
                    return (
                        api_comments[:safe_limit],
                        f"Berhasil menarik {len(api_comments[:safe_limit])} komentar terbaru Instagram ({mode_note}, anti-bot limit={safe_limit}).",
                    )
            except Exception as e:
                api_warning = str(e)
                logger.warning(f"Instagram Web API error: {e}")

            # HENTIKAN segera jika terkena HTTP 429, 401/403, challenge, atau sudah dikonfirmasi kosong
            # agar tidak memicu request berulang yang mencurigakan bagi anti-bot Instagram.
            if api_warning and any(
                kw in api_warning.lower()
                for kw in (
                    "429",
                    "rate limit",
                    "kedaluwarsa",
                    "ditolak",
                    "login",
                    "challenge",
                    "dinonaktifkan",
                    "belum memiliki komentar",
                )
            ):
                return [], f"Instagram: {api_warning}"

        # Stage 2: Playwright dengan injeksi sessionid + csrftoken + jeda manusiawi
        try:
            pw_comments = self._scrape_via_playwright(target_url, safe_limit)
            if pw_comments:
                pw_comments.sort(
                    key=lambda item: item.created_at or datetime.min.replace(tzinfo=timezone.utc),
                    reverse=True,
                )
                return (
                    pw_comments[:safe_limit],
                    f"Berhasil menarik {len(pw_comments[:safe_limit])} komentar terbaru dari Instagram (Playwright session, anti-bot limit={safe_limit}).",
                )
        except Exception as e:
            logger.warning(f"Instagram Playwright error: {e}")

        # Stage 3: Fallback Instaloader HANYA jika tanpa session_id
        # (Mencampur User-Agent Instaloader & Chrome pada sessionid yang sama berisiko memicu deteksi bot)
        if shortcode and not self.session_id:
            try:
                il_comments = self._scrape_via_instaloader(shortcode, safe_limit)
                if il_comments:
                    return (
                        il_comments[:safe_limit],
                        f"Berhasil menarik {len(il_comments[:safe_limit])} komentar nyata dari Instagram (Instaloader).",
                    )
            except Exception as e:
                logger.warning(f"Instagram Instaloader error: {e}")

        if api_warning:
            return [], f"Instagram: {api_warning}"

        hint = (
            "Pastikan link mengarah ke postingan publik (https://instagram.com/p/SHORTCODE/) dan sessionid + csrftoken masih aktif."
            if self.session_id
            else "INSTAGRAM_SESSION_ID dan INSTAGRAM_CSRF_TOKEN belum dikonfigurasi (isi di Settings atau ai/.env)."
        )
        return [], f"Instagram: tidak ada komentar yang dapat ditarik. {hint}"


# ==============================================================================
# 4. X / TWITTER SCRAPER (Official API v2 -> Nitter Public Instances -> Syndication)
# ==============================================================================

NITTER_INSTANCES = [
    "https://xcancel.com",
    "https://nitter.poast.org",
    "https://nitter.privacyredirect.com",
    "https://nitter.net",
]


class TwitterScraper(BaseScraper):
    """
    Zero-budget X (Twitter) Scraper:
    1. Jika TWITTER_BEARER_TOKEN tersedia -> Twitter API v2.
    2. Jika tidak -> Nitter public instances (RSS & HTML timeline/search).
    3. Fallback terakhir -> Twitter public syndication embed via Playwright.
    """

    def __init__(self, bearer_token: Optional[str] = None):
        super().__init__()
        self.platform = "twitter"
        self.bearer_token = bearer_token or os.getenv("TWITTER_BEARER_TOKEN")

    @staticmethod
    def _extract_username(raw: str) -> Optional[str]:
        s = raw.strip()
        if s.startswith("@"):
            return s[1:].split()[0].strip("/")
        m = re.search(r"(?:twitter\.com|x\.com)/([A-Za-z0-9_]{1,15})(?:/|$)", s)
        if m and m.group(1).lower() not in {"search", "explore", "home", "i", "hashtag"}:
            return m.group(1)
        if re.fullmatch(r"[A-Za-z0-9_]{1,15}", s):
            return s
        return None

    def _scrape_api_v2(self, query: str, limit: int) -> List[ScrapedComment]:
        url = "https://api.twitter.com/2/tweets/search/recent"
        headers = {"Authorization": f"Bearer {self.bearer_token}"}
        params = {
            "query": f"{query} lang:id -is:retweet",
            "max_results": max(10, min(limit, 100)),
            "tweet.fields": "created_at,public_metrics,author_id",
        }
        resp = requests.get(url, headers=headers, params=params, timeout=15)
        resp.raise_for_status()
        data = resp.json()
        comments: List[ScrapedComment] = []
        for tweet in data.get("data", []):
            tid = tweet["id"]
            comments.append(
                ScrapedComment(
                    id=tid,
                    platform=self.platform,
                    user=f"user_{tweet.get('author_id', 'unknown')}",
                    text=tweet["text"],
                    created_at=datetime.fromisoformat(tweet["created_at"].replace("Z", "+00:00")) if tweet.get("created_at") else None,
                    source_url=f"https://x.com/i/status/{tid}",
                    likes=tweet.get("public_metrics", {}).get("like_count", 0),
                    replies=tweet.get("public_metrics", {}).get("reply_count", 0),
                )
            )
        return comments

    def _scrape_nitter(self, identifier: str, limit: int) -> List[ScrapedComment]:
        username = self._extract_username(identifier)
        headers = {"User-Agent": DEFAULT_USER_AGENT}

        for base in NITTER_INSTANCES:
            try:
                if username:
                    urls_to_try = [
                        (f"{base}/{username}/rss", "rss"),
                        (f"{base}/{username}", "html"),
                        (f"{base}/search?f=tweets&q={quote_plus(username)}", "html"),
                    ]
                else:
                    urls_to_try = [(f"{base}/search?f=tweets&q={quote_plus(identifier)}", "html")]

                for url, mode in urls_to_try:
                    resp = requests.get(url, headers=headers, timeout=10)
                    if resp.status_code != 200 or not resp.text:
                        continue

                    comments: List[ScrapedComment] = []
                    if mode == "rss" and "<item>" in resp.text:
                        soup = BeautifulSoup(resp.text, "xml")
                        for item in soup.find_all("item"):
                            desc = item.find("description")
                            link = item.find("link")
                            creator = item.find("dc:creator")
                            pub_date = item.find("pubDate")
                            raw_html = desc.text if desc else ""
                            text = BeautifulSoup(raw_html, "html.parser").get_text(" ", strip=True)
                            if not text:
                                continue
                            raw_link = link.text.strip() if link else ""
                            m_status = re.search(r"/([A-Za-z0-9_]+)/status/(\d+)", raw_link)
                            if m_status:
                                uname, tid = m_status.group(1), m_status.group(2)
                                source_url = f"https://x.com/{uname}/status/{tid}"
                            else:
                                uname = (creator.text if creator else username or "x_user").lstrip("@")
                                tid = _stable_id("tw", uname, text[:40])
                                source_url = None

                            created_at = None
                            if pub_date and pub_date.text:
                                try:
                                    from email.utils import parsedate_to_datetime
                                    created_at = parsedate_to_datetime(pub_date.text.strip())
                                except Exception:
                                    pass

                            comments.append(
                                ScrapedComment(
                                    id=tid,
                                    platform=self.platform,
                                    user=uname,
                                    text=text,
                                    created_at=created_at,
                                    source_url=source_url,
                                    likes=0,
                                    replies=0,
                                )
                            )
                            if len(comments) >= limit:
                                break
                    else:
                        soup = BeautifulSoup(resp.text, "html.parser")
                        for item in soup.select("div.timeline-item"):
                            content_el = item.select_one("div.tweet-content")
                            if not content_el:
                                continue
                            text = content_el.get_text(" ", strip=True)
                            if not text:
                                continue
                            user_el = item.select_one("a.username")
                            uname = user_el.get_text(strip=True).lstrip("@") if user_el else (username or "x_user")
                            link_el = item.select_one("a.tweet-link")
                            href = link_el.get("href", "") if link_el else ""
                            m_status = re.search(r"/([A-Za-z0-9_]+)/status/(\d+)", href)
                            if m_status:
                                tid = m_status.group(2)
                                source_url = f"https://x.com/{m_status.group(1)}/status/{tid}"
                            else:
                                tid = _stable_id("tw", uname, text[:40])
                                source_url = None

                            comments.append(
                                ScrapedComment(
                                    id=tid,
                                    platform=self.platform,
                                    user=uname,
                                    text=text,
                                    created_at=None,
                                    source_url=source_url,
                                    likes=0,
                                    replies=0,
                                )
                            )
                            if len(comments) >= limit:
                                break

                    if comments:
                        return comments
            except Exception as e:
                logger.debug(f"Nitter instance {base} gagal: {e}")
                continue
        return []

    def _scrape_syndication(self, username: str, limit: int) -> List[ScrapedComment]:
        """Fallback gratis via Twitter public embed syndication timeline."""
        url = f"https://syndication.twitter.com/srv/timeline-profile/screen-name/{username}"
        resp = requests.get(url, headers={"User-Agent": DEFAULT_USER_AGENT}, timeout=12)
        if resp.status_code != 200:
            return []

        m = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', resp.text)
        if not m:
            return []
        payload = json.loads(m.group(1))
        entries = (
            payload.get("props", {})
            .get("pageProps", {})
            .get("timeline", {})
            .get("entries", [])
        )
        comments: List[ScrapedComment] = []
        for entry in entries:
            tweet = entry.get("content", {}).get("tweet", {})
            text = (tweet.get("full_text") or tweet.get("text") or "").strip()
            tid = str(tweet.get("id_str") or "")
            if not text or not tid:
                continue
            uname = (tweet.get("user") or {}).get("screen_name", username)
            created_at = None
            if tweet.get("created_at"):
                try:
                    created_at = datetime.strptime(tweet["created_at"], "%a %b %d %H:%M:%S %z %Y")
                except Exception:
                    pass
            comments.append(
                ScrapedComment(
                    id=tid,
                    platform=self.platform,
                    user=uname,
                    text=text,
                    created_at=created_at,
                    source_url=f"https://x.com/{uname}/status/{tid}",
                    likes=int(tweet.get("favorite_count", 0) or 0),
                    replies=int(tweet.get("reply_count", 0) or 0),
                )
            )
            if len(comments) >= limit:
                break
        return comments

    def scrape(self, identifier: str, limit: int = 30) -> Tuple[List[ScrapedComment], str]:
        if not identifier or not identifier.strip():
            return [], "Username atau query X (Twitter) kosong."

        username = self._extract_username(identifier)

        if self.bearer_token:
            try:
                api_comments = self._scrape_api_v2(username or identifier, limit)
                if api_comments:
                    return api_comments, f"Berhasil menarik {len(api_comments)} post nyata via Twitter API v2."
            except Exception as e:
                logger.warning(f"Twitter API v2 error: {e}")

        nitter_comments = self._scrape_nitter(identifier, limit)
        if nitter_comments:
            return nitter_comments, f"Berhasil menarik {len(nitter_comments)} post nyata dari X (via Nitter)."

        if username:
            try:
                syn_comments = self._scrape_syndication(username, limit)
                if syn_comments:
                    return syn_comments, f"Berhasil menarik {len(syn_comments)} post nyata dari X (@{username})."
            except Exception as e:
                logger.warning(f"Twitter syndication error: {e}")

        return [], f"X (Twitter): publik instance sedang terbatas atau akun '{identifier}' tidak ditemukan."


# ==============================================================================
# MULTI-PLATFORM PARALLEL SCRAPER
# ==============================================================================

class MultiPlatformScraper:
    """Unified parallel scraper (100% REAL DATA ONLY, tanpa fallback demo)."""

    def __init__(self):
        self.scrapers: Dict[str, BaseScraper] = {
            "youtube": YouTubeScraper(),
            "google": GoogleReviewScraper(),
            "instagram": InstagramScraper(),
            "twitter": TwitterScraper(),
        }

    def _scrape_one(self, config: Dict[str, str], limit: int) -> PlatformScrapeResult:
        platform = (config.get("platform") or "").strip().lower()
        url = (config.get("url") or "").strip()

        if platform not in self.scrapers:
            return PlatformScrapeResult(
                platform=platform or "unknown",
                url=url,
                status="unsupported",
                comments=[],
                message=f"Platform '{platform}' belum didukung untuk penarikan data nyata.",
            )

        print(f"📥 [Parallel] Scraping {platform}: {url}")
        scraper = self.scrapers[platform]
        try:
            comments, msg = scraper.scrape(url, limit)
            status = "ok" if comments else "empty"
            with_url = sum(1 for c in comments if c.source_url)
            print(f"  {'✅' if comments else '⚠️'} [{platform}] {len(comments)} comments ({with_url} real URLs) - {msg}")
            return PlatformScrapeResult(
                platform=platform,
                url=url,
                status=status,
                comments=comments,
                message=msg,
            )
        except Exception as e:
            err_msg = f"Gagal menarik data {platform}: {str(e)}"
            print(f"  ❌ [{platform}] {err_msg}")
            return PlatformScrapeResult(
                platform=platform,
                url=url,
                status="error",
                comments=[],
                message=err_msg,
            )

    def scrape_all_with_status(
        self,
        platform_configs: List[Dict[str, str]],
        limit_per_platform: int = 30,
    ) -> Tuple[List[ScrapedComment], List[Dict]]:
        """Jalankan semua scraper secara paralel via ThreadPoolExecutor."""
        if not platform_configs:
            return [], []

        all_comments: List[ScrapedComment] = []
        platform_status: List[Dict] = []
        max_workers = min(len(platform_configs), 4)

        with ThreadPoolExecutor(max_workers=max_workers) as executor:
            future_to_idx = {
                executor.submit(self._scrape_one, cfg, limit_per_platform): idx
                for idx, cfg in enumerate(platform_configs)
            }
            ordered_results: Dict[int, PlatformScrapeResult] = {}
            for future in as_completed(future_to_idx):
                idx = future_to_idx[future]
                try:
                    ordered_results[idx] = future.result(timeout=60)
                except Exception as e:
                    cfg = platform_configs[idx]
                    ordered_results[idx] = PlatformScrapeResult(
                        platform=(cfg.get("platform") or "unknown").lower(),
                        url=cfg.get("url") or "",
                        status="error",
                        comments=[],
                        message=f"Timeout / error saat scraping: {e}",
                    )

        for idx in sorted(ordered_results.keys()):
            res = ordered_results[idx]
            all_comments.extend(res.comments)
            platform_status.append(
                {
                    "platform": res.platform,
                    "url": res.url,
                    "status": res.status,
                    "count": len(res.comments),
                    "message": res.message,
                }
            )

        return all_comments, platform_status

    def scrape_all(
        self,
        platform_configs: List[Dict[str, str]],
        limit_per_platform: int = 30,
    ) -> List[ScrapedComment]:
        comments, _ = self.scrape_all_with_status(platform_configs, limit_per_platform)
        return comments


def _serialize_comments(comments: List[ScrapedComment]) -> List[Dict]:
    return [
        {
            "id": c.id,
            "platform": c.platform,
            "username": c.user,
            "text": c.text,
            "timestamp": c.created_at.isoformat() if c.created_at else None,
            "url": c.source_url,
            "likes": c.likes,
            "replies": c.replies,
            "has_real_url": c.source_url is not None,
        }
        for c in comments
    ]


def scrape_comments_with_status(
    platform_configs: List[Dict[str, str]],
    limit: int = 50,
) -> Tuple[List[Dict], List[Dict]]:
    """Scrape paralel 100% data nyata + kembalikan status per platform (maks 200 komentar/platform)."""
    reload_scraper_env()
    safe_limit = max(1, min(int(limit or 50), 200))
    scraper = MultiPlatformScraper()
    comments, status = scraper.scrape_all_with_status(platform_configs, safe_limit)
    return _serialize_comments(comments), status


def scrape_comments(
    platform_configs: List[Dict[str, str]],
    limit: int = 50,
) -> List[Dict]:
    """Convenience function kompatibel mundur untuk scraping 100% data nyata."""
    comments, _ = scrape_comments_with_status(platform_configs, limit)
    return comments


if __name__ == "__main__":
    print("🔍 Testing 100% Real Parallel Multi-Platform Scraper")
    print("=" * 60)
    sample_configs = [
        {"platform": "youtube", "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ"},
    ]
    data, statuses = scrape_comments_with_status(sample_configs, limit=5)
    print("\nPlatform Status:", json.dumps(statuses, indent=2, ensure_ascii=False))
    print(f"\n📊 Total real comments: {len(data)}")
    for c in data[:5]:
        print(f"  [{c['platform']}] @{c['username']}: {c['text'][:80]} | URL: {c['url']}")
