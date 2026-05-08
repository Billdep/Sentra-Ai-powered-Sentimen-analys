"""
SENTRA - Sentiment Analysis REST API
PENTING: source_url HARUS dari scraper, TIDAK BOLEH di-hallucinate oleh LLM.
"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import List, Optional, Dict
import uvicorn
import os
import sys
from datetime import datetime

# Force utf-8 encoding for standard output to support emojis on Windows console
if sys.stdout.encoding.lower() != 'utf-8':
    sys.stdout.reconfigure(encoding='utf-8')

# OpenAI API Key is loaded from environment variable OPENAI_API_KEY
# Set it via .env file or system environment. See .env.example for reference.
if not os.getenv("OPENAI_API_KEY"):
    print("[WARNING] OPENAI_API_KEY not set. PR Consultant features will not work.")
    print("   Set it via: export OPENAI_API_KEY=sk-your-key-here")

from inference import predict_sentiment, SentimentPredictor
from scraper import scrape_comments
from pr_consultant import get_pr_recommendations

# Initialize FastAPI
app = FastAPI(
    title="SENTRA - Sentiment Analysis API",
    description="API untuk analisis sentimen real-time. URLs TIDAK di-hallucinate.",
    version="2.1.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ============ Models ============

class PlatformConfig(BaseModel):
    platform: str
    url: str

class AnalyzeRequest(BaseModel):
    brand_name: str
    platforms: List[PlatformConfig]
    limit_per_platform: int = 30

class TextInput(BaseModel):
    text: str

class BatchTextInput(BaseModel):
    texts: List[str]

# ============ Helper Functions ============

def detect_issue_label(text: str) -> str:
    """Detect issue type dari teks komentar."""
    text_lower = text.lower()
    
    if any(kw in text_lower for kw in ["pengiriman", "kirim", "sampai", "lama", "telat"]):
        return "Delivery Complaints"
    if any(kw in text_lower for kw in ["cs", "respon", "chat", "bales", "hubungi"]):
        return "CS Response Issues"
    if any(kw in text_lower for kw in ["kualitas", "rusak", "jelek", "zonk", "cacat"]):
        return "Product Quality Issues"
    if any(kw in text_lower for kw in ["harga", "mahal", "worth", "murah"]):
        return "Pricing Complaints"
    if any(kw in text_lower for kw in ["refund", "balikin", "uang", "return"]):
        return "Refund Issues"
    if any(kw in text_lower for kw in ["packing", "packaging", "bungkus", "penyok"]):
        return "Packaging Issues"
    
    return "Customer Complaint"

def get_severity(confidence: float) -> str:
    """Get severity based on confidence score."""
    if confidence >= 0.85:
        return "High"
    if confidence >= 0.7:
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
        return "Just now"
    
    try:
        if isinstance(dt, str):
            dt = datetime.fromisoformat(dt.replace("Z", "+00:00"))
        
        now = datetime.now(dt.tzinfo) if dt.tzinfo else datetime.now()
        diff = now - dt
        
        if diff.days > 0:
            return f"{diff.days}d ago"
        
        hours = diff.seconds // 3600
        if hours > 0:
            return f"{hours}h ago"
        
        minutes = diff.seconds // 60
        return f"{minutes}m ago" if minutes > 0 else "Just now"
    except:
        return "Recently"

# ============ Endpoints ============

@app.get("/")
async def root():
    return {
        "message": "SENTRA - Sentiment Analysis API",
        "version": "2.1.0",
        "note": "URLs are REAL from scrapers, never hallucinated",
        "endpoints": {
            "analyze": "POST /analyze - Real-time multi-platform analysis",
            "predict": "POST /predict_sentiment - Single text prediction",
            "batch": "POST /predict_batch - Batch prediction",
            "health": "GET /health"
        }
    }

@app.get("/health")
async def health():
    predictor = SentimentPredictor()
    try:
        predictor.load_models()
        model_loaded = True
    except:
        model_loaded = False
    
    return {
        "status": "healthy",
        "model_loaded": model_loaded,
        "timestamp": datetime.now().isoformat()
    }

@app.post("/predict_sentiment")
async def predict_single(input_data: TextInput):
    """Prediksi sentimen untuk satu teks."""
    try:
        result = predict_sentiment(input_data.text)
        return result
    except FileNotFoundError:
        raise HTTPException(status_code=503, detail="Model not loaded. Run train.py first.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/predict_batch")
async def predict_batch(input_data: BatchTextInput):
    """Prediksi sentimen untuk multiple teks."""
    try:
        predictor = SentimentPredictor()
        results = predictor.predict_batch(input_data.texts)
        return {"results": results, "total": len(results)}
    except FileNotFoundError:
        raise HTTPException(status_code=503, detail="Model not loaded.")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/analyze")
async def analyze_realtime(request: AnalyzeRequest):
    """
    🔥 MAIN ENDPOINT - Real-time sentiment analysis.
    
    PENTING:
    - source_url HARUS dari scraper data
    - Jika scraper tidak punya URL real, source_url = null
    - TIDAK BOLEH hallucinate/generate URL palsu
    """
    try:
        # 1. Scrape comments
        print(f"🔍 Analyzing {request.brand_name}...")
        platform_configs = [{"platform": p.platform, "url": p.url} for p in request.platforms]
        
        raw_comments = scrape_comments(platform_configs, request.limit_per_platform)
        
        if not raw_comments:
            raise HTTPException(status_code=404, detail="No comments found")
        
        # 2. Analyze sentiment
        print(f"🤖 Analyzing {len(raw_comments)} comments...")
        predictor = SentimentPredictor()
        
        analyzed_comments = []
        sentiment_counts = {"Positive": 0, "Negative": 0, "Neutral": 0}
        
        for comment in raw_comments:
            try:
                result = predictor.predict(comment["text"])
                sentiment = result["predicted_label"]
                confidence = result["confidence_score"]
                
                sentiment_counts[sentiment] += 1
                
                analyzed_comments.append({
                    "id": comment["id"],
                    "platform": comment["platform"],
                    "user": comment["username"],
                    "text": comment["text"],
                    "created_at": comment["timestamp"],
                    "source_url": comment["url"],  # DARI SCRAPER - bisa None
                    "has_real_url": comment["has_real_url"],
                    "sentiment": sentiment,
                    "confidence": confidence,
                    "issue_label": detect_issue_label(comment["text"]) if sentiment == "Negative" else None,
                    "likes": comment["likes"],
                    "replies": comment["replies"]
                })
            except Exception as e:
                print(f"Error analyzing: {e}")
                continue
        
        # 3. Calculate stats
        total = len(analyzed_comments)
        positive_ratio = sentiment_counts["Positive"] / max(total, 1)
        negative_ratio = sentiment_counts["Negative"] / max(total, 1)
        neutral_ratio = sentiment_counts["Neutral"] / max(total, 1)
        
        # 4. Build Active Crisis Feed
        # PENTING: Hanya gunakan data dari analyzed_comments, TIDAK generate URL baru
        negative_comments = [c for c in analyzed_comments if c["sentiment"] == "Negative"]
        
        active_crisis_feed = []
        for i, comment in enumerate(negative_comments[:10]):
            user_display = f"@{comment['user']}" if not comment['user'].startswith('@') else comment['user']
            active_crisis_feed.append({
                "id": f"crisis_{comment['id']}",
                "title": comment["issue_label"] or "Customer Complaint",
                "platform": comment["platform"].capitalize(),
                "severity": get_severity(comment["confidence"]),
                "status": "Ongoing",
                "snippet": comment["text"],
                "source": user_display,  # Frontend expects "source"
                "relative_time": get_relative_time(comment["created_at"]),
                "source_url": comment["source_url"] or "#",  # Default "#" jika None
            })
        
        # 5. Build Crisis History
        # Group by issue_label
        issue_groups: Dict[str, List] = {}
        for comment in negative_comments:
            label = comment["issue_label"] or "Customer Complaint"
            if label not in issue_groups:
                issue_groups[label] = []
            issue_groups[label].append(comment)
        
        crisis_history = []
        for i, (issue, comments_group) in enumerate(issue_groups.items()):
            # Ambil contoh komentar pertama
            example = comments_group[0]
            
            crisis_history.append({
                "id": f"hist_{i}",
                "issue": issue,
                "platform": example["platform"].capitalize(),
                "mentions": len(comments_group),
                "severity": get_severity(max(c["confidence"] for c in comments_group)),
                "status": "In Progress" if len(comments_group) > 3 else "Monitoring",
                "date": datetime.now().strftime("%b %d, %Y"),
                "resolution": "—",
                "source_url": example["source_url"] or "#",  # Frontend expects source_url directly
            })
        
        # 6. Generate AI Summary using PR Consultant
        # Prepare negative comments with source_url ASLI (tidak di-hallucinate)
        negative_for_pr = [
            {
                "text": c["text"],
                "issue_label": c["issue_label"],
                "sentiment": c["sentiment"],
                "source_url": c["source_url"]  # DARI DATA ASLI
            }
            for c in negative_comments
        ]
        
        pr_result = get_pr_recommendations(
            brand_name=request.brand_name,
            summary={
                "total_comments": total,
                "positive": sentiment_counts["Positive"],
                "negative": sentiment_counts["Negative"],
                "neutral": sentiment_counts["Neutral"]
            },
            negative_comments=negative_for_pr,
            api_key=os.getenv("OPENAI_API_KEY")
        )
        
        analysis_md = pr_result.get("analysis_markdown", "")
        suggested_response = pr_result.get("suggested_response", "")
        
        # 7. Build final response
        return {
            "meta": {
                "brand": request.brand_name,
                "platforms": [p.platform for p in request.platforms],
                "since_hours": 24,
                "last_updated": datetime.now().isoformat(),
                "alert_level": get_alert_level(negative_ratio * 100)
            },
            "summary": {
                "total_comments": total,
                "positive": sentiment_counts["Positive"],
                "neutral": sentiment_counts["Neutral"],
                "negative": sentiment_counts["Negative"],
                "positive_ratio": round(positive_ratio, 2),
                "neutral_ratio": round(neutral_ratio, 2),
                "negative_ratio": round(negative_ratio, 2)
            },
            "distribution_by_sentiment": [
                {"label": "Positive", "count": sentiment_counts["Positive"]},
                {"label": "Neutral", "count": sentiment_counts["Neutral"]},
                {"label": "Negative", "count": sentiment_counts["Negative"]}
            ],
            "active_crisis_feed": active_crisis_feed,
            "ai_summary": {
                "analysis_markdown": analysis_md,
                "suggested_response": suggested_response
            },
            "crisis_history": crisis_history,
            # Debug info
            "_debug": {
                "total_with_real_urls": sum(1 for c in analyzed_comments if c["has_real_url"]),
                "total_demo_data": sum(1 for c in analyzed_comments if not c["has_real_url"]),
                "note": "source_url is from real scraper data. null means demo/mock data."
            }
        }
        
    except HTTPException:
        raise
    except FileNotFoundError:
        raise HTTPException(status_code=503, detail="Model not loaded. Run train.py first.")
    except Exception as e:
        print(f"Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


def generate_response(brand: str, issue: str) -> str:
    """Generate suggested response template."""
    responses = {
        "Delivery Complaints": f"Hai Kak, mohon maaf atas keterlambatan pengiriman. 🙏\n\nKami sudah koordinasi dengan ekspedisi. Boleh DM nomor pesanan untuk kami prioritaskan?\n\nTerima kasih!\n- Tim {brand}",
        "CS Response Issues": f"Hai Kak, mohon maaf atas keterlambatan respons CS. 🙏\n\nKami sedang meningkatkan kapasitas tim. Silakan DM ulang, kami prioritaskan.\n\nTerima kasih!\n- Tim {brand}",
        "Product Quality Issues": f"Hai Kak, kami turut prihatin dengan pengalaman ini. 😔\n\nMohon kirim foto + nomor pesanan via DM untuk proses penggantian.\n\nMohon maaf! 🙏\n- Tim {brand}",
        "Pricing Complaints": f"Hai Kak, terima kasih atas masukannya. 🙏\n\nKami berusaha memberikan value terbaik. Follow kami untuk info promo!\n\n- Tim {brand}",
        "Refund Issues": f"Hai Kak, mohon maaf atas kendala refund. 🙏\n\nSilakan DM nomor pesanan + bukti transfer untuk kami prioritaskan.\n\nTerima kasih!\n- Tim {brand}",
        "Packaging Issues": f"Hai Kak, mohon maaf paket sampai kurang baik. 😔\n\nKirim foto kondisi paket via DM untuk kami proses penggantian.\n\nTerima kasih!\n- Tim {brand}",
        "Customer Complaint": f"Hai Kak, terima kasih sudah menyampaikan keluhan. 🙏\n\nTim kami akan segera menindaklanjuti. Boleh DM detail masalahnya?\n\nTerima kasih!\n- Tim {brand}",
    }
    return responses.get(issue, responses["Customer Complaint"])


if __name__ == "__main__":
    uvicorn.run("api:app", host="0.0.0.0", port=8080, reload=True)
