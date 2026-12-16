"""
SENTRA Pulse - Sentiment Analysis & Closed-Loop Business Improvement API (v2.5.0)
=================================================================================
Unified Backend untuk SENTRA Pulse Android Mobile App & Web Dashboard:
- 100% REAL DATA ONLY dari scraper paralel, TIDAK ADA demo fallback.
- Closed-loop Business Improvement: Monitor -> Understand -> Act -> Measure.
- Business Health Score (0-100), Pulse Home API, Issue Radar + Evidence Detail,
  Clickable Insights (7/30/90d + run drilldown), Action Tracker + Before/After Impact.
- Context-Aware AI Business Assistant (entry_context + suggested_action_plan) & Reply Generator.
- Business Profiles CRUD (termasuk location) & Lightweight MVP Email/Password Auth.
- Async Analysis Jobs (POST /analyze/jobs + GET /analyze/jobs/{job_id}) dengan real progress stages.
"""
from fastapi import FastAPI, HTTPException, Header, Query, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Literal, Callable
from pathlib import Path
import threading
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
    print("[WARNING] LLM_API_KEY / OPENROUTER_API_KEY / OPENAI_API_KEY not set. PR Consultant & Assistant will use fallback.")

from inference import SentimentPredictor
from scraper import scrape_comments_with_status, reload_scraper_env
from pr_consultant import get_pr_recommendations, get_detailed_pr_strategy
from assistant import chat_with_assistant, generate_customer_reply
from pulse_engine import (
    build_pulse_home,
    build_issue_radar,
    build_issue_detail,
    build_insights_overview,
    generate_ai_action_plan,
    attach_plan_impact,
)
from database import (
    init_db,
    create_user,
    authenticate_user,
    get_user_by_token,
    list_business_profiles,
    get_business_profile,
    upsert_business_profile,
    delete_business_profile,
    save_analysis_run,
    save_run_snapshot,
    get_run_snapshot,
    get_analysis_runs,
    get_crisis_events,
    update_crisis_status,
    create_action_plan,
    list_action_plans,
    get_action_plan,
    update_action_plan,
    toggle_action_plan_item,
    delete_action_plan,
    get_alert_settings,
    upsert_alert_settings,
    get_alert_logs,
    list_conversations,
    get_conversation_messages,
    delete_conversation,
    create_analysis_job,
    update_analysis_job,
    get_analysis_job,
    list_analysis_jobs,
)
from alerter import evaluate_and_dispatch_alerts

# Initialize SQLite persistence & additive migrations immediately
init_db()


def _is_indobert_available() -> bool:
    try:
        from inference_indobert import IndoBERTPredictor
        return IndoBERTPredictor().is_available()
    except Exception:
        return False


# Initialize FastAPI
app = FastAPI(
    title="SENTRA Pulse — Business Health & AI Assistant API",
    description="Backend REST API v2.5.0 untuk SENTRA Pulse Android Mobile App & Web Dashboard.",
    version="2.5.0",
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

# ============ Pydantic Models ============

EngineType = Literal["hybrid", "svm", "indobert"]
ReplyTone = Literal["empathetic", "formal", "friendly", "apologetic"]
PriorityLevel = Literal["High", "Medium", "Low"]
PlanStatus = Literal["Active", "Completed"]
AssistantEntryContext = Literal["general", "home", "issue", "trend", "action_plan"]


class AuthSignupRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: str = Field(..., min_length=4, max_length=150)
    password: str = Field(..., min_length=6, max_length=128)


class AuthLoginRequest(BaseModel):
    email: str = Field(..., min_length=4, max_length=150)
    password: str = Field(..., min_length=1, max_length=128)


class PlatformConfig(BaseModel):
    platform: str = Field(..., max_length=50)
    url: str = Field(default="", max_length=500)


class BusinessProfileRequest(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=100)
    industry: Optional[str] = Field(default="", max_length=100)
    location: Optional[str] = Field(default="", max_length=150)
    positioning: Optional[str] = Field(default="", max_length=500)
    values: Optional[List[str]] = Field(default_factory=list, max_length=20)
    platforms: Optional[List[PlatformConfig]] = Field(default_factory=list, max_length=10)
    default_engine: EngineType = Field(default="hybrid")
    default_limit_per_platform: int = Field(default=50, ge=1, le=200)


class BusinessProfileUpdateRequest(BaseModel):
    industry: Optional[str] = Field(default=None, max_length=100)
    location: Optional[str] = Field(default=None, max_length=150)
    positioning: Optional[str] = Field(default=None, max_length=500)
    values: Optional[List[str]] = Field(default=None, max_length=20)
    platforms: Optional[List[PlatformConfig]] = Field(default=None, max_length=10)
    default_engine: Optional[EngineType] = Field(default=None)
    default_limit_per_platform: Optional[int] = Field(default=None, ge=1, le=200)


class AnalyzeRequest(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=100)
    platforms: List[PlatformConfig] = Field(default_factory=list, max_length=10)
    limit_per_platform: int = Field(default=50, ge=1, le=200)
    engine: EngineType = Field(default="hybrid")
    brand_industry: Optional[str] = Field(default="", max_length=100)
    brand_positioning: Optional[str] = Field(default="", max_length=500)
    brand_values: Optional[List[str]] = Field(default_factory=list, max_length=20)
    api_key: Optional[str] = Field(default=None, max_length=200)
    model: Optional[str] = Field(default=None, max_length=100)


class ActionPlanCreateRequest(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=100)
    title: str = Field(..., min_length=1, max_length=200)
    items: List[str] = Field(..., min_length=1, max_length=15)
    related_issue: Optional[str] = Field(default="", max_length=150)
    crisis_id: Optional[int] = Field(default=None, ge=1)
    priority: PriorityLevel = Field(default="High")


class ActionPlanGenerateRequest(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=100)
    issue: str = Field(..., min_length=1, max_length=150)
    crisis_id: Optional[int] = Field(default=None, ge=1)
    auto_save: bool = Field(default=False)
    api_key: Optional[str] = Field(default=None, max_length=200)
    model: Optional[str] = Field(default=None, max_length=100)


class ActionPlanUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, max_length=200)
    priority: Optional[PriorityLevel] = Field(default=None)
    status: Optional[PlanStatus] = Field(default=None)


class ActionPlanItemToggleRequest(BaseModel):
    is_completed: bool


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


class AssistantChatRequest(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=100)
    message: str = Field(..., min_length=1, max_length=2000)
    conversation_id: Optional[str] = Field(default=None, max_length=100)
    context_run_id: Optional[int] = Field(default=None, ge=1)
    entry_context: Optional[AssistantEntryContext] = Field(default="general")
    focus_issue: Optional[str] = Field(default=None, max_length=150)
    api_key: Optional[str] = Field(default=None, max_length=200)
    model: Optional[str] = Field(default=None, max_length=100)


class AssistantReplyRequest(BaseModel):
    brand_name: str = Field(..., min_length=1, max_length=100)
    comment_text: str = Field(..., min_length=1, max_length=3000)
    platform: Optional[str] = Field(default="", max_length=50)
    issue_label: Optional[str] = Field(default="", max_length=100)
    tone: ReplyTone = Field(default="empathetic")
    brand_industry: Optional[str] = Field(default="", max_length=100)
    brand_positioning: Optional[str] = Field(default="", max_length=500)
    brand_values: Optional[List[str]] = Field(default=None, max_length=20)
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
    max_comments: Optional[int] = Field(default=None, ge=1, le=200)


class TextInput(BaseModel):
    text: str = Field(..., min_length=1, max_length=5000)
    engine: Optional[EngineType] = Field(default="svm")


class BatchTextInput(BaseModel):
    texts: List[str] = Field(..., max_length=200)
    engine: Optional[EngineType] = Field(default="svm")


# ============ Helper Functions ============


def _persist_env_updates(updates: Dict[str, str]) -> None:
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


def _run_sentiment_engine(texts: List[str], requested_engine: str) -> tuple[List[Dict], str]:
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
    if confidence >= 0.85:
        return "High"
    if confidence >= 0.55:
        return "Medium"
    return "Low"


def get_alert_level(negative_pct: float) -> str:
    if negative_pct >= 40:
        return "Critical"
    if negative_pct >= 25:
        return "High"
    if negative_pct >= 15:
        return "Medium"
    return "Low"


def get_relative_time(dt: Optional[str]) -> str:
    if not dt:
        return "Recently"
    try:
        parsed_dt = datetime.fromisoformat(dt.replace("Z", "+00:00")) if isinstance(dt, str) else dt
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


def _execute_analysis_pipeline(
    request: AnalyzeRequest,
    progress_cb: Optional[Callable[[str, int, str], None]] = None,
) -> Dict:
    """Single Source of Truth pipeline analisis sentimen untuk /analyze dan /analyze/jobs."""
    def _emit(stage: str, pct: int, msg: str):
        if progress_cb:
            progress_cb(stage, pct, msg)

    saved_profile = get_business_profile(request.brand_name)
    platform_configs = [{"platform": p.platform, "url": p.url} for p in request.platforms]
    if not platform_configs and saved_profile and saved_profile.get("platforms"):
        platform_configs = saved_profile["platforms"]

    if not platform_configs:
        raise HTTPException(
            status_code=400,
            detail="Minimal 1 platform diperlukan (kirim di body 'platforms' atau simpan dulu di /brands).",
        )

    brand_industry = request.brand_industry or (saved_profile.get("industry", "") if saved_profile else "")
    brand_positioning = request.brand_positioning or (saved_profile.get("positioning", "") if saved_profile else "")
    brand_values = request.brand_values or (saved_profile.get("values", []) if saved_profile else [])

    _emit("connecting", 10, f"Menghubungkan ke {len(platform_configs)} sumber data nyata...")
    print(f"🔍 Analyzing {request.brand_name} [engine={request.engine}] across {len(platform_configs)} platform(s)...")

    _emit("collecting_feedback", 30, "Menarik ulasan & komentar nyata secara paralel...")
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
                "platforms": [p["platform"] for p in platform_configs],
                "since_hours": 24,
                "last_updated": datetime.now().isoformat(),
                "alert_level": "Low",
                "engine": request.engine,
                "health_score": None,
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

    # 2. Sentiment classification
    _emit("analyzing_sentiment", 65, f"Menganalisis sentimen {len(raw_comments)} komentar ({request.engine})...")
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

    # 3. Stats + per-platform breakdown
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

    # 4. Active Crisis Feed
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

    # 5. Crisis History & SQLite Persistence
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
        brand_industry=brand_industry,
        engine_used=engine_used,
        platforms=[p["platform"] for p in platform_configs],
        summary=summary_obj,
        alert_level=alert_level,
        crisis_history=raw_crisis_history,
    )
    run_id = persisted["run_id"]
    health_score = persisted["health_score"]
    persisted_crises = get_crisis_events(request.brand_name, limit=30)

    # 6. Automated Alerts
    alert_dispatch = evaluate_and_dispatch_alerts(
        brand_name=request.brand_name,
        run_id=run_id,
        alert_level=alert_level,
        summary=summary_obj,
        top_issues=[c["issue"] for c in raw_crisis_history[:5]],
    )

    # 7. AI PR Summary
    _emit("generating_insights", 85, "Menyusun Business Pulse & rekomendasi AI...")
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
        brand_industry=brand_industry,
        brand_positioning=brand_positioning,
        brand_values=brand_values,
    )

    final_payload = {
        "run_id": run_id,
        "meta": {
            "brand": request.brand_name,
            "platforms": [p["platform"] for p in platform_configs],
            "since_hours": 24,
            "last_updated": datetime.now().isoformat(),
            "alert_level": alert_level,
            "engine": engine_used,
            "health_score": health_score,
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

    save_run_snapshot(run_id, request.brand_name, final_payload)
    return final_payload


# ============ System & Health Endpoints ============


@app.get("/")
async def root():
    return {
        "message": "SENTRA Pulse — Business Health & AI Assistant API",
        "version": "2.5.0",
        "note": "100% REAL DATA ONLY. Closed-loop Business Improvement API for SENTRA Pulse Mobile & Web.",
        "endpoints": {
            "health": "GET /health",
            "auth": "POST /auth/signup, POST /auth/login, GET /auth/me",
            "pulse_home": "GET /pulse/home?brand_name=...",
            "pulse_issues": "GET /pulse/issues?brand_name=..., GET /pulse/issues/{crisis_id}",
            "pulse_insights": "GET /pulse/insights?brand_name=...&days=30, GET /pulse/insights/run/{run_id}",
            "action_plans": "GET/POST /action-plans, POST /action-plans/generate, PATCH/DELETE /action-plans/{plan_id}, PATCH /action-plans/{plan_id}/items/{item_id}",
            "brands": "GET/POST /brands, GET/PUT/DELETE /brands/{brand_name}",
            "analyze_sync": "POST /analyze",
            "analyze_async_jobs": "POST /analyze/jobs, GET /analyze/jobs/{job_id}, GET /analyze/jobs",
            "assistant": "POST /assistant/chat, POST /assistant/reply, GET/DELETE /assistant/conversations",
            "pr_recommendation": "POST /pr_recommendation",
            "history": "GET /history/latest, GET /history/runs, GET/PATCH /history/crises",
            "alerts": "GET/PUT /alerts/config, GET /alerts/logs, POST /alerts/test",
            "instagram_config": "GET/POST /config/instagram",
            "predict": "POST /predict_sentiment, POST /predict_batch",
        },
    }


@app.get("/health")
async def health():
    reload_scraper_env()
    predictor = SentimentPredictor()
    model_loaded = predictor.is_available()
    llm_ready = bool(os.getenv("LLM_API_KEY") or os.getenv("OPENROUTER_API_KEY") or os.getenv("OPENAI_API_KEY"))

    indobert_ready = _is_indobert_available()
    engines = ["hybrid", "svm"] + (["indobert"] if indobert_ready else [])

    return {
        "status": "healthy",
        "version": "2.5.0",
        "model_loaded": model_loaded or llm_ready,
        "local_svm_loaded": model_loaded,
        "indobert_available": indobert_ready,
        "available_engines": engines,
        "db_ready": True,
        "pulse_enabled": True,
        "action_tracker_enabled": True,
        "async_jobs_enabled": True,
        "assistant_enabled": True,
        "llm_configured": llm_ready,
        "llm_model": os.getenv("LLM_MODEL") or os.getenv("OPENROUTER_MODEL") or "vikey/plan",
        "llm_base_url": os.getenv("LLM_BASE_URL") or os.getenv("OPENROUTER_BASE_URL") or "https://api-plan.vikey.ai/v1",
        "instagram_session_configured": bool(os.getenv("INSTAGRAM_SESSION_ID")),
        "instagram_csrf_configured": bool(os.getenv("INSTAGRAM_CSRF_TOKEN")),
        "instagram_rate_limit": {
            "min_delay_sec": float(os.getenv("INSTAGRAM_MIN_DELAY_SEC", "2.5")),
            "max_delay_sec": float(os.getenv("INSTAGRAM_MAX_DELAY_SEC", "5.5")),
            "max_req_per_min": int(os.getenv("INSTAGRAM_MAX_REQ_PER_MIN", "10")),
            "max_comments": int(os.getenv("INSTAGRAM_MAX_COMMENTS", "100")),
        },
        "timestamp": datetime.now().isoformat(),
    }


# ============ Lightweight MVP Auth Endpoints ============


@app.post("/auth/signup", status_code=status.HTTP_201_CREATED)
async def api_auth_signup(payload: AuthSignupRequest):
    created = create_user(payload.name, payload.email, payload.password)
    if not created:
        raise HTTPException(status_code=409, detail="Email sudah terdaftar. Silakan login.")
    return {"status": "ok", **created}


@app.post("/auth/login")
async def api_auth_login(payload: AuthLoginRequest):
    session = authenticate_user(payload.email, payload.password)
    if not session:
        raise HTTPException(status_code=401, detail="Email atau password salah.")
    return {"status": "ok", **session}


@app.get("/auth/me")
async def api_auth_me(authorization: Optional[str] = Header(default=None)):
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(status_code=401, detail="Header Authorization Bearer token diperlukan.")
    token = authorization.split(" ", 1)[1].strip()
    user = get_user_by_token(token)
    if not user:
        raise HTTPException(status_code=401, detail="Token tidak valid atau sudah kedaluwarsa.")
    return {"status": "ok", "user": user}


# ============ SENTRA PULSE CORE ENDPOINTS (Home, Issue Radar, Clickable Insights) ============


@app.get("/pulse/home")
async def api_pulse_home(brand_name: str = Query(..., min_length=1)):
    """Layar Home SENTRA Pulse: Health Score (0-100), Needs Attention, Highlights, Recommended Action & Improvement Banner."""
    return build_pulse_home(brand_name)


@app.get("/pulse/issues")
async def api_pulse_issues(
    brand_name: str = Query(..., min_length=1),
    severity: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
):
    """Layar Issue Radar dengan delta trend dibanding analisis sebelumnya."""
    return build_issue_radar(brand_name, severity_filter=severity, status_filter=status_filter)


@app.get("/pulse/issues/{crisis_id}")
async def api_pulse_issue_detail(crisis_id: int):
    """Layar Issue Detail lengkap: Why this matters, bukti komentar nyata, rekomendasi AI, & linked action plans."""
    detail = build_issue_detail(crisis_id)
    if not detail:
        raise HTTPException(status_code=404, detail=f"Issue ID {crisis_id} tidak ditemukan.")
    return detail


@app.get("/pulse/insights")
async def api_pulse_insights(
    brand_name: str = Query(..., min_length=1),
    days: int = Query(default=30, ge=1, le=365),
):
    """Layar Insights: filter 7/30/90 hari, clickable trend points, perbandingan periode, top topics & platform breakdown."""
    return build_insights_overview(brand_name, days=days)


@app.get("/pulse/insights/run/{run_id}")
async def api_pulse_insight_run_detail(run_id: int):
    """Drilldown saat user tap satu titik data di grafik tren Insights."""
    snap = get_run_snapshot(run_id=run_id)
    if not snap:
        raise HTTPException(status_code=404, detail=f"Snapshot untuk run #{run_id} tidak ditemukan.")
    neg_comments = [c for c in (snap.get("analyzed_comments") or []) if c.get("sentiment") == "Negative"]
    return {
        "run_id": run_id,
        "meta": snap.get("meta"),
        "summary": snap.get("summary"),
        "platform_breakdown": snap.get("platform_breakdown", {}),
        "negative_feedback": neg_comments,
        "all_feedback": snap.get("analyzed_comments", []),
        "top_issues": snap.get("crisis_history", []),
        "ai_summary": snap.get("ai_summary"),
    }


# ============ ACTION TRACKER ENDPOINTS (Closed-Loop Retention) ============


@app.get("/action-plans")
async def api_list_action_plans(
    brand_name: str = Query(..., min_length=1),
    status_filter: Optional[str] = Query(default=None, alias="status"),
):
    """Daftar Action Plan lengkap dengan progress checklist & perbandingan Before/After terbaru."""
    plans = list_action_plans(brand_name=brand_name, status_filter=status_filter)
    runs = get_analysis_runs(brand_name=brand_name, limit=2)
    latest_run = runs[-1] if runs else None
    latest_snap = get_run_snapshot(brand_name, run_id=latest_run["id"]) if latest_run else None
    enriched = [attach_plan_impact(p, latest_run, latest_snap) for p in plans]
    return {"brand_name": brand_name, "action_plans": enriched}


@app.post("/action-plans", status_code=status.HTTP_201_CREATED)
async def api_create_action_plan(payload: ActionPlanCreateRequest):
    """Simpan Action Plan baru beserta baseline metrics dari run terakhir untuk pengukuran Before/After."""
    runs = get_analysis_runs(brand_name=payload.brand_name, limit=1)
    latest_run = runs[-1] if runs else None
    latest_snap = get_run_snapshot(payload.brand_name, run_id=latest_run["id"]) if latest_run else None

    baseline_mentions = 0
    if latest_snap and payload.related_issue:
        for c in latest_snap.get("analyzed_comments") or []:
            if c.get("sentiment") == "Negative" and (c.get("issue_label") or "") == payload.related_issue:
                baseline_mentions += 1
    elif latest_run:
        baseline_mentions = latest_run["negative"]

    plan = create_action_plan(
        brand_name=payload.brand_name,
        title=payload.title,
        items=payload.items,
        related_issue=payload.related_issue or "",
        crisis_id=payload.crisis_id,
        priority=payload.priority,
        baseline_run_id=latest_run["id"] if latest_run else None,
        baseline_mentions=baseline_mentions,
        baseline_negative_pct=float(latest_run["negative_pct"]) if latest_run else 0.0,
    )
    return {"status": "ok", "action_plan": plan}


@app.post("/action-plans/generate")
async def api_generate_action_plan(payload: ActionPlanGenerateRequest):
    """Generate checklist Action Plan menggunakan AI (opsional langsung simpan dengan auto_save=true)."""
    generated = generate_ai_action_plan(
        brand_name=payload.brand_name,
        issue=payload.issue,
        crisis_id=payload.crisis_id,
        api_key=payload.api_key,
        model=payload.model,
    )
    saved_plan = None
    if payload.auto_save:
        runs = get_analysis_runs(brand_name=payload.brand_name, limit=1)
        latest_run = runs[-1] if runs else None
        latest_snap = get_run_snapshot(payload.brand_name, run_id=latest_run["id"]) if latest_run else None
        base_m = 0
        if latest_snap:
            for c in latest_snap.get("analyzed_comments") or []:
                if c.get("sentiment") == "Negative" and (c.get("issue_label") or "") == payload.issue:
                    base_m += 1
        saved_plan = create_action_plan(
            brand_name=payload.brand_name,
            title=generated["title"],
            items=generated["items"],
            related_issue=payload.issue,
            crisis_id=payload.crisis_id,
            priority=generated["priority"],
            baseline_run_id=latest_run["id"] if latest_run else None,
            baseline_mentions=base_m,
            baseline_negative_pct=float(latest_run["negative_pct"]) if latest_run else 0.0,
        )
    return {"status": "ok", "draft": generated, "saved_action_plan": saved_plan}


@app.patch("/action-plans/{plan_id}")
async def api_update_action_plan(plan_id: int, payload: ActionPlanUpdateRequest):
    updated = update_action_plan(
        plan_id=plan_id,
        title=payload.title,
        priority=payload.priority,
        status=payload.status,
    )
    if not updated:
        raise HTTPException(status_code=404, detail=f"Action Plan #{plan_id} tidak ditemukan.")
    return {"status": "ok", "action_plan": updated}


@app.patch("/action-plans/{plan_id}/items/{item_id}")
async def api_toggle_action_plan_item(plan_id: int, item_id: int, payload: ActionPlanItemToggleRequest):
    updated = toggle_action_plan_item(plan_id=plan_id, item_id=item_id, is_completed=payload.is_completed)
    if not updated:
        raise HTTPException(status_code=404, detail="Action Plan atau item checklist tidak ditemukan.")
    return {"status": "ok", "action_plan": updated}


@app.delete("/action-plans/{plan_id}")
async def api_delete_action_plan(plan_id: int):
    if not delete_action_plan(plan_id):
        raise HTTPException(status_code=404, detail=f"Action Plan #{plan_id} tidak ditemukan.")
    return {"status": "ok", "deleted": plan_id}


# ============ Business Profiles CRUD Endpoints ============


@app.get("/brands")
async def api_list_brands():
    return {"brands": list_business_profiles()}


@app.get("/brands/{brand_name}")
async def api_get_brand(brand_name: str):
    profile = get_business_profile(brand_name)
    if not profile:
        raise HTTPException(status_code=404, detail=f"Profil bisnis '{brand_name}' tidak ditemukan.")
    return profile


@app.post("/brands", status_code=status.HTTP_201_CREATED)
async def api_create_or_upsert_brand(payload: BusinessProfileRequest):
    saved = upsert_business_profile(
        brand_name=payload.brand_name,
        industry=payload.industry or "",
        location=payload.location or "",
        positioning=payload.positioning or "",
        values=payload.values or [],
        platforms=[{"platform": p.platform, "url": p.url} for p in (payload.platforms or [])],
        default_engine=payload.default_engine,
        default_limit_per_platform=payload.default_limit_per_platform,
    )
    return {"status": "ok", "brand": saved}


@app.put("/brands/{brand_name}")
async def api_update_brand(brand_name: str, payload: BusinessProfileUpdateRequest):
    existing = get_business_profile(brand_name)
    if not existing:
        raise HTTPException(status_code=404, detail=f"Profil bisnis '{brand_name}' tidak ditemukan.")

    saved = upsert_business_profile(
        brand_name=existing["brand_name"],
        industry=payload.industry if payload.industry is not None else existing["industry"],
        location=payload.location if payload.location is not None else existing.get("location", ""),
        positioning=payload.positioning if payload.positioning is not None else existing["positioning"],
        values=payload.values if payload.values is not None else existing["values"],
        platforms=(
            [{"platform": p.platform, "url": p.url} for p in payload.platforms]
            if payload.platforms is not None
            else existing["platforms"]
        ),
        default_engine=payload.default_engine if payload.default_engine is not None else existing["default_engine"],
        default_limit_per_platform=(
            payload.default_limit_per_platform
            if payload.default_limit_per_platform is not None
            else existing["default_limit_per_platform"]
        ),
    )
    return {"status": "ok", "brand": saved}


@app.delete("/brands/{brand_name}")
async def api_delete_brand(brand_name: str):
    if not delete_business_profile(brand_name):
        raise HTTPException(status_code=404, detail=f"Profil bisnis '{brand_name}' tidak ditemukan.")
    return {"status": "ok", "deleted": brand_name}


# ============ Instagram Configuration Endpoints ============


@app.get("/config/instagram")
async def get_instagram_config():
    reload_scraper_env()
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
        "max_comments": int(os.getenv("INSTAGRAM_MAX_COMMENTS", "100")),
    }


@app.post("/config/instagram")
async def update_instagram_config(payload: InstagramConfigRequest):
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
    if payload.max_comments is not None:
        updates["INSTAGRAM_MAX_COMMENTS"] = str(max(1, min(payload.max_comments, 200)))

    if updates:
        _persist_env_updates(updates)

    return {"status": "ok", **(await get_instagram_config())}


# ============ Direct Text Prediction Endpoints ============


@app.post("/predict_sentiment")
async def predict_single(input_data: TextInput):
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
    try:
        results, used_engine = _run_sentiment_engine(input_data.texts, input_data.engine or "svm")
        return {"results": results, "total": len(results), "engine_used": used_engine}
    except FileNotFoundError:
        raise HTTPException(status_code=503, detail="Model not loaded.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ============ AI Business Assistant & PR Consultant Endpoints ============


@app.post("/assistant/chat")
async def api_assistant_chat(request: AssistantChatRequest):
    try:
        return chat_with_assistant(
            brand_name=request.brand_name,
            message=request.message,
            conversation_id=request.conversation_id,
            context_run_id=request.context_run_id,
            entry_context=request.entry_context,
            focus_issue=request.focus_issue,
            api_key=request.api_key,
            model=request.model,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI Assistant error: {str(e)}")


@app.get("/assistant/conversations")
async def api_list_conversations(
    brand_name: Optional[str] = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
):
    return {"conversations": list_conversations(brand_name=brand_name, limit=limit)}


@app.get("/assistant/conversations/{conversation_id}")
async def api_get_conversation(conversation_id: str, limit: int = Query(default=50, ge=1, le=200)):
    messages = get_conversation_messages(conversation_id, limit=limit)
    if not messages:
        raise HTTPException(status_code=404, detail=f"Percakapan '{conversation_id}' tidak ditemukan.")
    return {"conversation_id": conversation_id, "messages": messages}


@app.delete("/assistant/conversations/{conversation_id}")
async def api_delete_conversation(conversation_id: str):
    if not delete_conversation(conversation_id):
        raise HTTPException(status_code=404, detail=f"Percakapan '{conversation_id}' tidak ditemukan.")
    return {"status": "ok", "deleted": conversation_id}


@app.post("/assistant/reply")
async def api_assistant_reply(request: AssistantReplyRequest):
    try:
        return generate_customer_reply(
            brand_name=request.brand_name,
            comment_text=request.comment_text,
            platform=request.platform or "",
            issue_label=request.issue_label or "",
            tone=request.tone,
            brand_industry=request.brand_industry or "",
            brand_positioning=request.brand_positioning or "",
            brand_values=request.brand_values,
            api_key=request.api_key,
            model=request.model,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Reply Generator error: {str(e)}")


@app.post("/pr_recommendation")
async def pr_recommendation(request: PRRecommendationRequest):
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
        return {"status": "ok", "brand": request.brand_name, **result}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Gagal menghasilkan rekomendasi PR: {str(e)}")


# ============ Persistence & History Endpoints ============


@app.get("/history/latest")
async def api_history_latest(
    brand_name: str = Query(..., min_length=1),
    run_id: Optional[int] = Query(default=None, ge=1),
):
    snap = get_run_snapshot(brand_name=brand_name, run_id=run_id)
    if not snap:
        raise HTTPException(
            status_code=404,
            detail=f"Belum ada snapshot analisis tersimpan untuk brand '{brand_name}'.",
        )
    return snap


@app.get("/history/runs")
async def list_history_runs(
    brand_name: Optional[str] = Query(default=None),
    limit: int = Query(default=20, ge=1, le=100),
    days: Optional[int] = Query(default=None, ge=1, le=365),
):
    return {"runs": get_analysis_runs(brand_name=brand_name, limit=limit, days=days)}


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


# ============ Sync & Async Analysis Endpoints ============


@app.post("/analyze")
def analyze_realtime(request: AnalyzeRequest):
    """Jalankan pipeline di worker threadpool FastAPI agar tidak memblokir event loop utama."""
    reload_scraper_env()
    try:
        return _execute_analysis_pipeline(request)
    except HTTPException:
        raise
    except FileNotFoundError:
        raise HTTPException(status_code=503, detail="Model not loaded. Run train.py first.")
    except Exception as e:
        print(f"Error in /analyze: {e}")
        raise HTTPException(status_code=500, detail=str(e))


def _background_job_runner(job_id: str, request: AnalyzeRequest) -> None:
    try:
        def _progress(stage: str, pct: int, msg: str):
            update_analysis_job(job_id, "running", stage, pct, msg)

        result = _execute_analysis_pipeline(request, progress_cb=_progress)
        update_analysis_job(
            job_id=job_id,
            status="completed",
            stage="completed",
            progress_pct=100,
            message="Business Pulse siap dilihat.",
            run_id=result.get("run_id"),
            result=result,
        )
    except Exception as e:
        detail = getattr(e, "detail", str(e))
        update_analysis_job(
            job_id=job_id,
            status="failed",
            stage="failed",
            progress_pct=100,
            message="Analisis gagal.",
            error=str(detail),
        )


@app.post("/analyze/jobs", status_code=status.HTTP_202_ACCEPTED)
async def create_async_analysis_job(request: AnalyzeRequest):
    if not request.platforms:
        prof = get_business_profile(request.brand_name)
        if not prof or not prof.get("platforms"):
            raise HTTPException(
                status_code=400,
                detail="Minimal 1 platform diperlukan (kirim di body 'platforms' atau simpan dulu di /brands).",
            )

    job = create_analysis_job(request.brand_name)
    worker = threading.Thread(
        target=_background_job_runner,
        args=(job["job_id"], request),
        daemon=True,
    )
    worker.start()

    return {
        "job_id": job["job_id"],
        "brand_name": job["brand_name"],
        "status": "queued",
        "stage": "queued",
        "progress_pct": 0,
        "message": job["message"],
        "poll_url": f"/analyze/jobs/{job['job_id']}",
    }


@app.get("/analyze/jobs")
async def api_list_analysis_jobs(
    brand_name: Optional[str] = Query(default=None),
    limit: int = Query(default=10, ge=1, le=50),
):
    return {"jobs": list_analysis_jobs(brand_name=brand_name, limit=limit)}


@app.get("/analyze/jobs/{job_id}")
async def api_get_analysis_job(job_id: str):
    job = get_analysis_job(job_id, include_result=True)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job '{job_id}' tidak ditemukan.")
    return job


if __name__ == "__main__":
    uvicorn.run("api:app", host="0.0.0.0", port=8080, reload=True)
