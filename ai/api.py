"""
SENTRA - Sentiment Analysis REST API (v2.3.0)
PENTING:
- 100% REAL DATA ONLY dari scraper paralel, TIDAK ADA demo fallback.
- source_url HARUS dari scraper, TIDAK BOLEH di-hallucinate oleh LLM.
- Mendukung pilihan engine sentimen: hybrid (LinearSVC + LLM), svm (LinearSVC lokal), indobert (Transformer).
- Dilengkapi SQLite persistence (riwayat tren, status krisis) & automated alerting (Webhook/Email).
"""
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Literal
from pathlib import Path
import uvicorn
import os
import sys
from datetime import datetime

# Force utf-8 encoding for standard output to support emojis on Windows console
if hasattr(sys.stdout, "reconfigure") and (not sys.stdout.encoding or sys.stdout.encoding.lower() != "utf-8"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
    except Exception:
        pass

# Load ai/.env FIRST so all modules see configured keys
_ENV_PATH = Path(__file__).parent / ".env"
if _ENV_PATH.exists():
    with open(_ENV_PATH, "r", encoding="utf-8") as _f:
        for _line in _f:
            _line = _line.strip()
            if _line and not _line.startswith("#") and "=" in _line:
                _k, _v = _line.split("=", 1)
                os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))

if not (os.getenv("LLM_API_KEY") or os.getenv("OPENROUTER_API_KEY") or os.getenv("OPENAI_API_KEY")):
    print("[WARNING] LLM_API_KEY / OPENROUTER_API_KEY / OPENAI_API_KEY not set. PR Consultant features will use fallback.")

from inference import predict_sentiment, SentimentPredictor
from scraper import scrape_comments_with_status
from pr_consultant import get_pr_recommendations, get_detailed_pr_strategy
from database import (
    init_db,
    save_analysis_run,
    get_analysis_runs,
    get_crisis_events,
    update_crisis_status,
    get_alert_settings,
    upsert_alert_settings,
    get_alert_logs,
)
from alerter import evaluate_and_dispatch_alerts

# Initialize SQLite persistence immediately
init_db()

# Check IndoBERT availability without eagerly loading weights at startup
def _is_indobert_available() -> bool:
    try:
        from inference_indobert import IndoBERTPredictor
        return IndoBERTPredictor().is_available()
    except Exception:
        return False


# Initialize FastAPI
app = FastAPI(
    title="SENTRA - Sentiment Analysis API",
    description="API untuk analisis sentimen real-time 100% data nyata, multi-engine (Hybrid/SVM/IndoBERT), SQLite persistence & alerting.",
    version="2.3.0",
)

# CORS Configuration
cors_origins_env = os.getenv("ALLOWED_ORIGINS")
allowed_origins = (
    [o.strip() for o in cors_origins_env.split(",")]
    if cors_origins_env
    else [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:8080",
        "http://127.0.0.1:8080",
    ]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins if os.getenv("ENVIRONMENT") == "production" else ["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============ Models ============

EngineType = Literal["hybrid", "svm", "indobert"]


class PlatformConfig(BaseModel):
    platform: str = Field(..., max_length=50)
    url: str = Field(default="", max_length=500)


class AnalyzeRequest(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=100)
    platforms: List[PlatformConfig] = Field(..., max_length=10)
    limit_per_platform: int = Field(default=30, ge=1, le=100)
    engine: EngineType = Field(default="hybrid")
    brand_industry: Optional[str] = Field(default="", max_length=100)
    brand_positioning: Optional[str] = Field(default="", max_length=500)
    brand_values: Optional[List[str]] = Field(default_factory=list, max_length=20)
    api_key: Optional[str] = Field(default=None, max_length=200)
    model: Optional[str] = Field(default=None, max_length=100)


class PRRecommendationRequest(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=100)
    brand_industry: Optional[str] = Field(default="", max_length=100)
    brand_positioning: Optional[str] = Field(default="", max_length=500)
    brand_values: Optional[List[str]] = Field(default_factory=list, max_length=20)
    positive_count: int = Field(default=0, ge=0)
    negative_count: int = Field(default=0, ge=0)
    neutral_count: int = Field(default=0, ge=0)
    negative_topics: Optional[List[str]] = Field(default_factory=list, max_length=50)
    sample_negative_comments: Optional[List[str]] = Field(default_factory=list, max_length=20)
    api_key: Optional[str] = Field(default=None, max_length=200)
    model: Optional[str] = Field(default=None, max_length=100)


class CrisisUpdateRequest(BaseModel):
    status: Literal["Monitoring", "In Progress", "Resolved"]
    resolution: Optional[str] = Field(default=None, max_length=500)


class AlertConfigRequest(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=100)
    enabled: bool = Field(default=False)
    negative_threshold_pct: float = Field(default=25.0, ge=1.0, le=100.0)
    webhook_url: Optional[str] = Field(default="", max_length=500)
    email_to: Optional[str] = Field(default="", max_length=200)


class AlertTestRequest(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=100)


class InstagramConfigRequest(BaseModel):
    session_id: Optional[str] = Field(default=None, max_length=500)
    csrf_token: Optional[str] = Field(default=None, max_length=300)
    min_delay_sec: Optional[float] = Field(default=None, ge=1.0, le=30.0)
    max_delay_sec: Optional[float] = Field(default=None, ge=1.5, le=60.0)
    max_req_per_min: Optional[int] = Field(default=None, ge=1, le=30)


def _persist_env_updates(updates: Dict[str, str]) -> None:
    """Update key-value di ai/.env secara aman tanpa menghapus key lain."""
    existing_lines: List[str] = []
    if _ENV_PATH.exists():
        with open(_ENV_PATH, "r", encoding="utf-8") as f:
            existing_lines = f.read().splitlines()

    remaining = dict(updates)
    new_lines: List[str] = []
    for line in existing_lines:
        stripped = line.strip()
        if stripped and not stripped.startswith("#") and "=" in stripped:
            k = stripped.split("=", 1)[0].strip()
            if k in remaining:
                new_lines.append(f"{k}={remaining.pop(k)}")
                continue
        new_lines.append(line)

    for k, v in remaining.items():
        new_lines.append(f"{k}={v}")

    with open(_ENV_PATH, "w", encoding="utf-8") as f:
        f.write("\n".join(new_lines).rstrip("\n") + "\n")

    for k, v in updates.items():
        os.environ[k] = v


class TextInput(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    engine: Optional[EngineType] = Field(default="svm")


class BatchTextInput(BaseModel):
    texts: List[str] = Field(..., max_length=200)
    engine: Optional[EngineType] = Field(default="svm")


# ============ Helper Functions ============


def _run_sentiment_engine(texts: List[str], requested_engine: str) -> tuple[List[Dict], str]:
    """Jalankan prediksi batch sesuai engine yang dipilih dengan fallback aman."""
    engine = (requested_engine or "hybrid").lower()

    if engine == "indobert":
        try:
            from inference_indobert import IndoBERTPredictor
            predictor = IndoBERTPredictor()
            if predictor.is_available():
                return predictor.predict_batch(texts), "indobert"
            print("[WARNING] IndoBERT unavailable, fallback ke hybrid.")
        except Exception as e:
            print(f"[WARNING] IndoBERT error ({e}), fallback ke hybrid.")
        engine = "hybrid"

    if engine == "hybrid":
        try:
            from hybrid_classifier import get_hybrid_engine
            hyb = get_hybrid_engine()
            return hyb.predict_batch(texts), "hybrid"
        except Exception as e:
            print(f"[WARNING] Hybrid engine error ({e}), fallback ke svm.")

    predictor = SentimentPredictor()
    return predictor.predict_batch(texts), "svm"


def detect_issue_label(text: str) -> str:
    """Detect issue type dari teks komentar."""
    text_lower = text.lower()

    if any(kw in text_lower for kw in ["pengiriman", "kirim", "sampai", "lama", "telat", "ekspedisi", "kurir", "antri", "nunggu"]):
        return "Delivery & Wait Time Issues"
    if any(kw in text_lower for kw in ["cs", "respon", "chat", "bales", "hubungi", "pelayanan", "staff", "kasir", "waiter", "karyawan", "admin", "judes", "ramah"]):
        return "Service & CS Issues"
    if any(kw in text_lower for kw in ["kualitas", "rusak", "jelek", "zonk", "cacat", "basi", "dingin", "rasa", "kotor", "bau", "palsu", "kw"]):
        return "Product Quality Issues"
    if any(kw in text_lower for kw in ["harga", "mahal", "worth", "murah", "overprice", "kemahalan"]):
        return "Pricing Complaints"
    if any(kw in text_lower for kw in ["refund", "balikin", "uang", "return", "retur", "tipu", "scam", "bohong"]):
        return "Refund & Trust Issues"
    if any(kw in text_lower for kw in ["packing", "packaging", "bungkus", "penyok", "bocor", "pecah"]):
        return "Packaging Issues"
    if any(kw in text_lower for kw in ["aplikasi", "app", "error", "bug", "server", "lemot", "gangguan", "login"]):
        return "Technical & App Issues"

    return "Customer Complaint"


def get_severity(confidence: float) -> str:
    """Get severity based on confidence score."""
    if confidence >= 0.85:
        return "High"
    if confidence >= 0.55:
        return "Medium"
    return "Low"


def get_alert_level(negative_pct: float) -> str:
    """Get alert level based on negative percentage."""
    if negative_pct >= 40:
        return "Critical"
    if negative_pct >= 25:
        return "High"
    if negative_pct >= 15:
        return "Medium"
    return "Low"


def get_relative_time(dt: Optional[str]) -> str:
    """Convert timestamp to relative time."""
    if not dt:
        return "Recently"

    try:
        if isinstance(dt, str):
            parsed_dt = datetime.fromisoformat(dt.replace("Z", "+00:00"))
        else:
            parsed_dt = dt

        now = datetime.now(parsed_dt.tzinfo) if parsed_dt.tzinfo else datetime.now()
        diff = now - parsed_dt

        if diff.days > 0:
            return f"{diff.days}d ago"

        hours = diff.seconds // 3600
        if hours > 0:
            return f"{hours}h ago"

        minutes = diff.seconds // 60
        return f"{minutes}m ago" if minutes > 0 else "Just now"
    except Exception:
        return "Recently"


# ============ Endpoints ============


@app.get("/")
async def root():
    return {
        "message": "SENTRA - Sentiment Analysis API",
        "version": "2.3.0",
        "note": "100% REAL DATA ONLY. Supports Hybrid/SVM/IndoBERT, SQLite persistence & automated alerts.",
        "endpoints": {
            "analyze": "POST /analyze",
            "pr_recommendation": "POST /pr_recommendation",
            "history_runs": "GET /history/runs",
            "history_crises": "GET /history/crises",
            "update_crisis": "PATCH /history/crises/{crisis_id}",
            "alerts_config": "GET/PUT /alerts/config",
            "alerts_logs": "GET /alerts/logs",
            "alerts_test": "POST /alerts/test",
            "predict": "POST /predict_sentiment",
            "batch": "POST /predict_batch",
            "health": "GET /health",
        },
    }


@app.get("/health")
async def health():
    predictor = SentimentPredictor()
    try:
        predictor.load_models()
        model_loaded = True
    except Exception:
        model_loaded = False

    indobert_ready = _is_indobert_available()
    engines = ["hybrid", "svm"] + (["indobert"] if indobert_ready else [])

    return {
        "status": "healthy",
        "model_loaded": model_loaded,
        "indobert_available": indobert_ready,
        "available_engines": engines,
        "db_ready": True,
        "llm_configured": bool(os.getenv("LLM_API_KEY") or os.getenv("OPENROUTER_API_KEY") or os.getenv("OPENAI_API_KEY")),
        "llm_model": os.getenv("LLM_MODEL") or os.getenv("OPENROUTER_MODEL") or "vikey/plan",
        "llm_base_url": os.getenv("LLM_BASE_URL") or os.getenv("OPENROUTER_BASE_URL") or "https://api-plan.vikey.ai/v1",
        "instagram_session_configured": bool(os.getenv("INSTAGRAM_SESSION_ID")),
        "instagram_csrf_configured": bool(os.getenv("INSTAGRAM_CSRF_TOKEN")),
        "instagram_rate_limit": {
            "min_delay_sec": float(os.getenv("INSTAGRAM_MIN_DELAY_SEC", "2.5")),
            "max_delay_sec": float(os.getenv("INSTAGRAM_MAX_DELAY_SEC", "5.5")),
            "max_req_per_min": int(os.getenv("INSTAGRAM_MAX_REQ_PER_MIN", "10")),
        },
        "timestamp": datetime.now().isoformat(),
    }


@app.get("/config/instagram")
async def get_instagram_config():
    """Baca status konfigurasi Instagram (tanpa membocorkan nilai token mentah)."""
    sid = (os.getenv("INSTAGRAM_SESSION_ID") or "").strip()
    csrf = (os.getenv("INSTAGRAM_CSRF_TOKEN") or "").strip()
    return {
        "session_configured": bool(sid),
        "session_preview": f"{sid[:6]}...{sid[-4:]}" if len(sid) > 12 else ("***" if sid else ""),
        "csrf_configured": bool(csrf),
        "csrf_preview": f"{csrf[:6]}...{csrf[-4:]}" if len(csrf) > 12 else ("***" if csrf else ""),
        "min_delay_sec": float(os.getenv("INSTAGRAM_MIN_DELAY_SEC", "2.5")),
        "max_delay_sec": float(os.getenv("INSTAGRAM_MAX_DELAY_SEC", "5.5")),
        "max_req_per_min": int(os.getenv("INSTAGRAM_MAX_REQ_PER_MIN", "10")),
    }


@app.post("/config/instagram")
async def update_instagram_config(payload: InstagramConfigRequest):
    """Simpan sessionid, csrftoken, dan pengaturan rate limit Instagram ke ai/.env."""
    updates: Dict[str, str] = {}
    if payload.session_id is not None and payload.session_id.strip():
        updates["INSTAGRAM_SESSION_ID"] = payload.session_id.strip()
    if payload.csrf_token is not None and payload.csrf_token.strip():
        updates["INSTAGRAM_CSRF_TOKEN"] = payload.csrf_token.strip()
    if payload.min_delay_sec is not None:
        updates["INSTAGRAM_MIN_DELAY_SEC"] = str(payload.min_delay_sec)
    if payload.max_delay_sec is not None:
        updates["INSTAGRAM_MAX_DELAY_SEC"] = str(payload.max_delay_sec)
    if payload.max_req_per_min is not None:
        updates["INSTAGRAM_MAX_REQ_PER_MIN"] = str(payload.max_req_per_min)

    if updates:
        _persist_env_updates(updates)

    return {"status": "ok", **(await get_instagram_config())}


@app.post("/predict_sentiment")
async def predict_single(input_data: TextInput):
    """Prediksi sentimen untuk satu teks (mendukung pilihan engine)."""
    try:
        results, used_engine = _run_sentiment_engine([input_data.text], input_data.engine or "svm")
        res = results[0]
        res["engine_used"] = used_engine
        return res
    except FileNotFoundError:
        raise HTTPException(status_code=503, detail="Model not loaded. Run train.py first.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/predict_batch")
async def predict_batch(input_data: BatchTextInput):
    """Prediksi sentimen untuk multiple teks."""
    try:
        results, used_engine = _run_sentiment_engine(input_data.texts, input_data.engine or "svm")
        return {"results": results, "total": len(results), "engine_used": used_engine}
    except FileNotFoundError:
        raise HTTPException(status_code=503, detail="Model not loaded.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/pr_recommendation")
async def pr_recommendation(request: PRRecommendationRequest):
    """Generate strategi mitigasi krisis PR lengkap menggunakan LLM + konteks brand."""
    try:
        result = get_detailed_pr_strategy(
            brand_name=request.brand_name,
            positive_count=request.positive_count,
            negative_count=request.negative_count,
            neutral_count=request.neutral_count,
            negative_topics=request.negative_topics,
            sample_negative_comments=request.sample_negative_comments,
            brand_industry=request.brand_industry or "",
            brand_positioning=request.brand_positioning or "",
            brand_values=request.brand_values or [],
            api_key=request.api_key,
            model=request.model,
        )
        return {
            "status": "ok",
            "brand": request.brand_name,
            **result,
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal menghasilkan rekomendasi PR: {str(e)}")


# ============ Persistence & History Endpoints ============


@app.get("/history/runs")
async def list_history_runs(
    brand_name: Optional[str] = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
):
    return {"runs": get_analysis_runs(brand_name=brand_name, limit=limit)}


@app.get("/history/crises")
async def list_history_crises(
    brand_name: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
):
    return {"crises": get_crisis_events(brand_name=brand_name, limit=limit)}


@app.patch("/history/crises/{crisis_id}")
async def patch_crisis_status(crisis_id: int, payload: CrisisUpdateRequest):
    updated = update_crisis_status(
        crisis_id=crisis_id,
        status=payload.status,
        resolution=payload.resolution,
    )
    if not updated:
        raise HTTPException(status_code=404, detail=f"Crisis ID {crisis_id} tidak ditemukan.")
    return {"status": "ok", "crisis": updated}


# ============ Alerting Endpoints ============


@app.get("/alerts/config")
async def read_alert_config(brand_name: str = Query(..., min_length=1)):
    return get_alert_settings(brand_name)


@app.put("/alerts/config")
async def save_alert_config(payload: AlertConfigRequest):
    saved = upsert_alert_settings(
        brand_name=payload.brand_name,
        enabled=payload.enabled,
        negative_threshold_pct=payload.negative_threshold_pct,
        webhook_url=payload.webhook_url or "",
        email_to=payload.email_to or "",
    )
    return {"status": "ok", "config": saved}


@app.get("/alerts/logs")
async def read_alert_logs(
    brand_name: Optional[str] = Query(default=None),
    limit: int = Query(default=30, ge=1, le=100),
):
    return {"logs": get_alert_logs(brand_name=brand_name, limit=limit)}


@app.post("/alerts/test")
async def send_test_alert(payload: AlertTestRequest):
    result = evaluate_and_dispatch_alerts(
        brand_name=payload.brand_name,
        run_id=None,
        alert_level="High",
        summary={"total_comments": 10, "positive": 5, "neutral": 2, "negative": 3, "negative_ratio": 0.3},
        top_issues=["Test Alert SENTRA"],
        force_test=True,
    )
    return {"status": "ok", **result}


# ============ Main Real-Time Analyze Endpoint ============


@app.post("/analyze")
async def analyze_realtime(request: AnalyzeRequest):
    """
    MAIN ENDPOINT - Real-time sentiment analysis (100% REAL DATA ONLY).
    - Mendukung engine: hybrid | svm | indobert
    - Menyimpan otomatis hasil run & klaster krisis ke SQLite
    - Mengevaluasi & mengirim alert otomatis jika melampaui ambang batas
    """
    try:
        print(f"🔍 Analyzing {request.brand_name} [engine={request.engine}] across {len(request.platforms)} platform(s)...")
        platform_configs = [{"platform": p.platform, "url": p.url} for p in request.platforms]

        raw_comments, platform_status = scrape_comments_with_status(
            platform_configs, request.limit_per_platform
        )

        if not raw_comments:
            status_lines = "\n".join(
                f"• **{s['platform'].capitalize()}** ({s['status']}): {s['message']}"
                for s in platform_status
            )
            return {
                "meta": {
                    "brand": request.brand_name,
                    "platforms": [p.platform for p in request.platforms],
                    "since_hours": 24,
                    "last_updated": datetime.now().isoformat(),
                    "alert_level": "Low",
                    "engine": request.engine,
                },
                "summary": {
                    "total_comments": 0,
                    "positive": 0,
                    "neutral": 0,
                    "negative": 0,
                    "positive_ratio": 0.0,
                    "neutral_ratio": 0.0,
                    "negative_ratio": 0.0,
                },
                "distribution_by_sentiment": [
                    {"label": "Positive", "count": 0},
                    {"label": "Neutral", "count": 0},
                    {"label": "Negative", "count": 0},
                ],
                "active_crisis_feed": [],
                "ai_summary": {
                    "analysis_markdown": (
                        f"Belum ada ulasan atau komentar nyata yang berhasil ditarik untuk **{request.brand_name}**.\n\n"
                        f"**Status Penarikan Platform:**\n{status_lines}"
                    ),
                    "suggested_response": "Belum ada rekomendasi balasan karena belum ada keluhan negatif nyata yang ditemukan.",
                },
                "crisis_history": get_crisis_events(request.brand_name, limit=20),
                "platform_status": platform_status,
                "platform_breakdown": {},
                "analyzed_comments": [],
                "_debug": {
                    "total_with_real_urls": 0,
                    "total_demo_data": 0,
                    "note": "100% REAL DATA ONLY. No fallback.",
                },
            }

        # 2. Analyze sentiment dengan engine terpilih (hybrid / svm / indobert)
        print(f"🤖 Analyzing {len(raw_comments)} real comments using engine='{request.engine}'...")
        raw_texts = [c["text"] for c in raw_comments]
        results, engine_used = _run_sentiment_engine(raw_texts, request.engine)

        analyzed_comments = []
        sentiment_counts = {"Positive": 0, "Negative": 0, "Neutral": 0}

        for comment, result in zip(raw_comments, results):
            try:
                sentiment = result["predicted_label"]
                confidence = result["confidence_score"]
                sentiment_counts[sentiment] = sentiment_counts.get(sentiment, 0) + 1

                analyzed_comments.append(
                    {
                        "id": comment["id"],
                        "platform": comment["platform"],
                        "user": comment["username"],
                        "text": comment["text"],
                        "created_at": comment["timestamp"],
                        "source_url": comment["url"],
                        "has_real_url": comment["has_real_url"],
                        "sentiment": sentiment,
                        "confidence": confidence,
                        "issue_label": detect_issue_label(comment["text"]) if sentiment == "Negative" else None,
                        "likes": comment["likes"],
                        "replies": comment["replies"],
                    }
                )
            except Exception as e:
                print(f"Error analyzing comment: {e}")
                continue

        # 3. Calculate stats (overall + per-platform breakdown)
        total = len(analyzed_comments)
        positive_ratio = sentiment_counts["Positive"] / max(total, 1)
        negative_ratio = sentiment_counts["Negative"] / max(total, 1)
        neutral_ratio = sentiment_counts["Neutral"] / max(total, 1)
        alert_level = get_alert_level(negative_ratio * 100)

        platform_breakdown: Dict[str, Dict] = {}
        for comment in analyzed_comments:
            plat = comment["platform"].lower()
            bucket = platform_breakdown.setdefault(
                plat,
                {"total_comments": 0, "positive": 0, "neutral": 0, "negative": 0},
            )
            bucket["total_comments"] += 1
            s_key = comment["sentiment"].lower()
            if s_key in bucket:
                bucket[s_key] += 1

        for plat, bucket in platform_breakdown.items():
            p_total = max(bucket["total_comments"], 1)
            bucket["positive_ratio"] = round(bucket["positive"] / p_total, 2)
            bucket["neutral_ratio"] = round(bucket["neutral"] / p_total, 2)
            bucket["negative_ratio"] = round(bucket["negative"] / p_total, 2)

        # 4. Build Active Crisis Feed
        negative_comments = sorted(
            [c for c in analyzed_comments if c["sentiment"] == "Negative"],
            key=lambda x: x["confidence"],
            reverse=True,
        )

        active_crisis_feed = []
        for comment in negative_comments[:10]:
            user_display = f"@{comment['user']}" if not comment["user"].startswith("@") else comment["user"]
            active_crisis_feed.append(
                {
                    "id": f"crisis_{comment['id']}",
                    "title": comment["issue_label"] or "Customer Complaint",
                    "platform": comment["platform"].capitalize(),
                    "severity": get_severity(comment["confidence"]),
                    "status": "Ongoing",
                    "snippet": comment["text"],
                    "source": user_display,
                    "relative_time": get_relative_time(comment["created_at"]),
                    "source_url": comment["source_url"] or "#",
                }
            )

        # 5. Build Crisis History & Persist to SQLite
        issue_groups: Dict[str, List] = {}
        for comment in negative_comments:
            label = comment["issue_label"] or "Customer Complaint"
            issue_groups.setdefault(label, []).append(comment)

        raw_crisis_history = []
        for i, (issue, comments_group) in enumerate(
            sorted(issue_groups.items(), key=lambda kv: -len(kv[1]))
        ):
            example = comments_group[0]
            raw_crisis_history.append(
                {
                    "id": f"hist_{i}",
                    "issue": issue,
                    "platform": example["platform"].capitalize(),
                    "mentions": len(comments_group),
                    "severity": get_severity(max(c["confidence"] for c in comments_group)),
                    "status": "In Progress" if len(comments_group) > 3 else "Monitoring",
                    "date": datetime.now().strftime("%b %d, %Y"),
                    "resolution": "—",
                    "source_url": example["source_url"] or "#",
                }
            )

        summary_obj = {
            "total_comments": total,
            "positive": sentiment_counts["Positive"],
            "neutral": sentiment_counts["Neutral"],
            "negative": sentiment_counts["Negative"],
            "positive_ratio": round(positive_ratio, 2),
            "neutral_ratio": round(neutral_ratio, 2),
            "negative_ratio": round(negative_ratio, 2),
        }

        persisted = save_analysis_run(
            brand_name=request.brand_name,
            brand_industry=request.brand_industry or "",
            engine_used=engine_used,
            platforms=[p.platform for p in request.platforms],
            summary=summary_obj,
            alert_level=alert_level,
            crisis_history=raw_crisis_history,
        )
        run_id = persisted["run_id"]
        persisted_crises = get_crisis_events(request.brand_name, limit=30)

        # 6. Evaluate & Dispatch Automated Alerts if configured
        alert_dispatch = evaluate_and_dispatch_alerts(
            brand_name=request.brand_name,
            run_id=run_id,
            alert_level=alert_level,
            summary=summary_obj,
            top_issues=[c["issue"] for c in raw_crisis_history[:5]],
        )

        # 7. Generate AI Summary using PR Consultant
        negative_for_pr = [
            {
                "text": c["text"],
                "issue_label": c["issue_label"],
                "sentiment": c["sentiment"],
                "source_url": c["source_url"],
            }
            for c in negative_comments
        ]

        pr_result = get_pr_recommendations(
            brand_name=request.brand_name,
            summary=summary_obj,
            negative_comments=negative_for_pr,
            api_key=request.api_key,
            model=request.model,
            brand_industry=request.brand_industry or "",
            brand_positioning=request.brand_positioning or "",
            brand_values=request.brand_values or [],
        )

        return {
            "run_id": run_id,
            "meta": {
                "brand": request.brand_name,
                "platforms": [p.platform for p in request.platforms],
                "since_hours": 24,
                "last_updated": datetime.now().isoformat(),
                "alert_level": alert_level,
                "engine": engine_used,
            },
            "summary": summary_obj,
            "distribution_by_sentiment": [
                {"label": "Positive", "count": sentiment_counts["Positive"]},
                {"label": "Neutral", "count": sentiment_counts["Neutral"]},
                {"label": "Negative", "count": sentiment_counts["Negative"]},
            ],
            "active_crisis_feed": active_crisis_feed,
            "ai_summary": {
                "analysis_markdown": pr_result.get("analysis_markdown", ""),
                "suggested_response": pr_result.get("suggested_response", ""),
            },
            "crisis_history": persisted_crises if persisted_crises else persisted["crisis_history"],
            "platform_status": platform_status,
            "platform_breakdown": platform_breakdown,
            "analyzed_comments": [
                {
                    "id": c["id"],
                    "platform": c["platform"].capitalize(),
                    "user": f"@{c['user']}" if not str(c["user"]).startswith("@") else c["user"],
                    "text": c["text"],
                    "sentiment": c["sentiment"],
                    "confidence": round(float(c["confidence"]), 3),
                    "issue_label": c["issue_label"],
                    "source_url": c["source_url"] or "#",
                    "relative_time": get_relative_time(c["created_at"]),
                }
                for c in analyzed_comments
            ],
            "alert_dispatch": alert_dispatch,
            "_debug": {
                "total_with_real_urls": sum(1 for c in analyzed_comments if c["has_real_url"]),
                "total_demo_data": 0,
                "engine_used": engine_used,
                "note": "100% REAL DATA ONLY. Persisted in SQLite.",
            },
        }

    except HTTPException:
        raise
    except FileNotFoundError:
        raise HTTPException(status_code=503, detail="Model not loaded. Run train.py first.")
    except Exception as e:
        print(f"Error in /analyze: {e}")
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    uvicorn.run("api:app", host="0.0.0.0", port=8080, reload=True)
