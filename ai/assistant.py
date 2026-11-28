"""
SENTRA - AI Business Assistant & Customer Reply Generator (v2.4.0)
===================================================================
Grounded strictly in actual SENTRA SQLite data:
- Latest / requested analysis run snapshot (summary, platform_breakdown, analyzed_comments, active_crisis_feed)
- Historical sentiment trend runs (real deltas)
- Persisted crisis events (Monitoring / In Progress / Resolved)
- Business profile (industry, positioning, values)
- Multi-turn conversation memory stored in SQLite

TIDAK BOLEH mengarang angka, persentase, komentar, atau URL palsu.
"""

import os
import json
from pathlib import Path
from datetime import datetime
from typing import Dict, List, Optional

# Ensure ai/.env is loaded
_ENV_PATH = Path(__file__).parent / ".env"
if _ENV_PATH.exists():
    with open(_ENV_PATH, "r", encoding="utf-8") as _f:
        for _line in _f:
            _line = _line.strip()
            if _line and not _line.startswith("#") and "=" in _line:
                _k, _v = _line.split("=", 1)
                os.environ.setdefault(_k.strip(), _v.strip().strip('"').strip("'"))

try:
    from openai import OpenAI
except ImportError:
    OpenAI = None

from database import (
    get_business_profile,
    get_run_snapshot,
    get_analysis_runs,
    get_crisis_events,
    create_or_get_conversation,
    append_assistant_message,
    get_conversation_messages,
)


ASSISTANT_SYSTEM_PROMPT = """You are SENTRA AI Business Assistant for Indonesian UMKM owners.

STRICT GROUNDING RULES:
1. You MUST base every number, complaint, trend, and insight strictly on the provided `business_context` JSON.
2. NEVER invent metrics, percentages, URLs, or customer quotes that are not present in `business_context`.
3. If `latest_analysis` is null or `total_comments` is 0, clearly state that no analysis data is available yet and guide the user to run their first analysis.
4. Never claim absolute causal certainty if the evidence only shows correlation or small sample size; be transparent about sample size.
5. Respond in clear, practical, warm Bahasa Indonesia suitable for busy UMKM owners.

OUTPUT FORMAT (STRICT JSON ONLY, no extra prose outside JSON):
{
  "answer": "<direct, clear, actionable answer in Indonesian Markdown>",
  "evidence": [
    "<concise factual bullet grounded in the provided data>"
  ],
  "recommendations": [
    "<practical next action step for the UMKM owner>"
  ],
  "suggested_follow_ups": [
    "<natural next question the user might ask in Indonesian>"
  ],
  "suggested_action_plan": {
    "title": "<short practical action plan title>",
    "related_issue": "<issue category or empty string>",
    "priority": "High",
    "items": ["<concrete checklist step 1>", "<step 2>", "<step 3>", "<step 4>"]
  }
}"""


REPLY_SYSTEM_PROMPT = """You are a Senior Customer Relations & PR Copywriter inside SENTRA for Indonesian UMKM.

TASK:
Draft empathetic, professional, ready-to-copy Indonesian replies to a specific customer comment.
Tailor the voice to the brand's industry, positioning, values, and requested tone.

RULES:
- Never publish or claim the reply is already sent.
- Never fabricate promo codes, refund policies, phone numbers, or URLs not given in the input.
- Keep replies concise and natural for social media / Google Reviews comments.

OUTPUT FORMAT (STRICT JSON ONLY):
{
  "reply": "<primary recommended reply in Indonesian>",
  "alternatives": [
    "<shorter / alternate version 1>",
    "<alternate version 2>"
  ]
}"""


def _build_llm_client(
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    model: Optional[str] = None,
):
    key = (
        api_key
        or os.getenv("LLM_API_KEY")
        or os.getenv("OPENROUTER_API_KEY")
        or os.getenv("OPENAI_API_KEY")
    )
    url = (
        base_url
        or os.getenv("LLM_BASE_URL")
        or os.getenv("OPENROUTER_BASE_URL")
        or (
            "https://openrouter.ai/api/v1"
            if (key and key.startswith("sk-or-"))
            else "https://api-plan.vikey.ai/v1"
        )
    )
    mdl = (
        model
        or os.getenv("LLM_MODEL")
        or os.getenv("OPENROUTER_MODEL")
        or ("google/gemini-2.5-flash" if "openrouter.ai" in (url or "") else "vikey/plan")
    )
    if not key or not OpenAI:
        return None, mdl

    kwargs = {"api_key": key, "base_url": url}
    if url and "openrouter.ai" in url:
        kwargs["default_headers"] = {
            "HTTP-Referer": "https://sentra.app",
            "X-Title": "SENTRA AI Business Assistant",
        }
    return OpenAI(**kwargs), mdl


def _extract_json_object(raw: str) -> Dict:
    content = (raw or "").strip()
    if not content or content.startswith("[No answer:"):
        raise ValueError(f"Empty or truncated LLM output: {content[:100]}")
    if "```json" in content:
        content = content.split("```json")[1].split("```")[0]
    elif "```" in content:
        content = content.split("```")[1].split("```")[0]
    start = content.find("{")
    end = content.rfind("}")
    if start != -1 and end != -1 and end > start:
        content = content[start : end + 1]
    return json.loads(content.strip())


def _build_business_context(brand_name: str, context_run_id: Optional[int] = None) -> Dict:
    profile = get_business_profile(brand_name)
    snapshot = get_run_snapshot(brand_name, run_id=context_run_id)
    runs = get_analysis_runs(brand_name=brand_name, limit=5)
    crises = get_crisis_events(brand_name=brand_name, limit=15)

    trend_summary = []
    for r in runs:
        trend_summary.append(
            {
                "run_id": r["id"],
                "date": r["created_at"],
                "total": r["total_comments"],
                "positive_pct": r["positive_pct"],
                "neutral_pct": r["neutral_pct"],
                "negative_pct": r["negative_pct"],
                "alert_level": r["alert_level"],
                "engine": r["engine_used"],
            }
        )

    latest_compact = None
    if snapshot:
        comments = snapshot.get("analyzed_comments") or []
        neg_samples = [
            {"platform": c.get("platform"), "user": c.get("user"), "text": c.get("text"), "issue": c.get("issue_label")}
            for c in comments
            if c.get("sentiment") == "Negative"
        ][:8]
        pos_samples = [
            {"platform": c.get("platform"), "user": c.get("user"), "text": c.get("text")}
            for c in comments
            if c.get("sentiment") == "Positive"
        ][:5]
        latest_compact = {
            "run_id": snapshot.get("run_id"),
            "last_updated": (snapshot.get("meta") or {}).get("last_updated"),
            "alert_level": (snapshot.get("meta") or {}).get("alert_level"),
            "engine": (snapshot.get("meta") or {}).get("engine"),
            "summary": snapshot.get("summary"),
            "platform_breakdown": snapshot.get("platform_breakdown"),
            "platform_status": snapshot.get("platform_status"),
            "sample_negative_comments": neg_samples,
            "sample_positive_comments": pos_samples,
        }

    return {
        "brand_profile": profile
        or {
            "brand_name": brand_name,
            "industry": "",
            "positioning": "",
            "values": [],
        },
        "latest_analysis": latest_compact,
        "historical_runs": trend_summary,
        "tracked_crises": [
            {
                "id": c["id"],
                "issue": c["issue"],
                "platform": c["platform"],
                "mentions": c["mentions"],
                "severity": c["severity"],
                "status": c["status"],
                "resolution": c["resolution"],
            }
            for c in crises[:10]
        ],
    }


def _fallback_chat_response(brand_name: str, message: str, ctx: Dict) -> Dict:
    latest = ctx.get("latest_analysis")
    if not latest or (latest.get("summary") or {}).get("total_comments", 0) == 0:
        return {
            "answer": (
                f"Belum ada data analisis tersimpan untuk **{brand_name}**. "
                "Jalankan analisis pertama (`POST /analyze` atau tombol **Analyze Now**) agar saya dapat memberikan insight berbasis data nyata pelanggan Anda."
            ),
            "evidence": ["Total komentar dianalisis: 0 (belum ada sesi analisis tersimpan)."],
            "recommendations": [
                "Hubungkan minimal 1 sumber platform nyata (YouTube, Google Maps, Instagram, atau X).",
                "Jalankan analisis pertama untuk memperoleh ringkasan sentimen & klaster isu.",
            ],
            "suggested_follow_ups": [
                "Platform apa saja yang bisa dihubungkan ke SENTRA?",
                "Bagaimana cara menghubungkan ulasan Google Maps atau Instagram?",
            ],
        }

    summary = latest["summary"]
    total = summary.get("total_comments", 0)
    pos_pct = round(summary.get("positive_ratio", 0) * 100)
    neu_pct = round(summary.get("neutral_ratio", 0) * 100)
    neg_pct = round(summary.get("negative_ratio", 0) * 100)
    crises = ctx.get("tracked_crises") or []
    top_issue = crises[0]["issue"] if crises else "tidak ada klaster keluhan dominan"

    evidence = [
        f"Total komentar nyata dianalisis: {total} (Positif {pos_pct}%, Netral {neu_pct}%, Negatif {neg_pct}%).",
        f"Alert Level saat ini: {latest.get('alert_level', 'Low')}.",
    ]
    if crises:
        evidence.append(
            f"Isu teratas: {crises[0]['issue']} ({crises[0]['mentions']} mentions, status: {crises[0]['status']})."
        )

    return {
        "answer": (
            f"Berdasarkan analisis terakhir untuk **{brand_name}** ({total} komentar nyata), "
            f"sentimen positif berada di **{pos_pct}%** dan negatif di **{neg_pct}%** (Alert Level: **{latest.get('alert_level')}**). "
            f"Fokus perhatian utama saat ini adalah **{top_issue}**."
        ),
        "evidence": evidence,
        "recommendations": [
            f"Prioritaskan evaluasi dan tindak lanjut pada isu '{top_issue}'." if crises else "Pertahankan kualitas layanan dan terus pantau sentimen berkala.",
            "Siapkan template balasan empatik untuk komentar negatif prioritas tinggi.",
            "Lakukan analisis ulang setelah perbaikan operasional untuk memantau perubahan tren.",
        ],
        "suggested_follow_ups": [
            "Buatkan action plan 7 hari untuk menangani keluhan teratas.",
            "Bantu saya membuat balasan untuk komentar negatif terbaru.",
            "Apa yang paling disukai pelanggan dari bisnis saya?",
        ],
    }


def chat_with_assistant(
    brand_name: str,
    message: str,
    conversation_id: Optional[str] = None,
    context_run_id: Optional[int] = None,
    entry_context: Optional[str] = None,
    focus_issue: Optional[str] = None,
    api_key: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict:
    """Jalankan 1 turn percakapan AI Business Assistant dengan memori SQLite & grounding data nyata."""
    conv_id = create_or_get_conversation(
        brand_name=brand_name,
        conversation_id=conversation_id,
        title=message[:80],
    )
    prior_messages = get_conversation_messages(conv_id, limit=12)
    append_assistant_message(conv_id, "user", message)

    ctx = _build_business_context(brand_name, context_run_id=context_run_id)
    if entry_context or focus_issue:
        ctx["entry_focus"] = {
            "entry_context": entry_context or "general",
            "focus_issue": focus_issue or "",
        }
    latest = ctx.get("latest_analysis")
    source_run_id = latest.get("run_id") if latest else None
    source_run_ts = latest.get("last_updated") if latest else None

    client, active_model = _build_llm_client(api_key=api_key, model=model)
    source = "fallback"
    used_model = "rule_based_fallback"
    parsed: Optional[Dict] = None

    if client:
        try:
            chat_messages = [
                {"role": "system", "content": ASSISTANT_SYSTEM_PROMPT},
                {
                    "role": "system",
                    "content": f"REAL SENTRA BUSINESS CONTEXT JSON:\n{json.dumps(ctx, ensure_ascii=False)}",
                },
            ]
            for pm in prior_messages[-6:]:
                chat_messages.append({"role": pm["role"], "content": pm["content"]})
            chat_messages.append({"role": "user", "content": message})

            resp = client.chat.completions.create(
                model=active_model,
                messages=chat_messages,
                temperature=0.5,
                max_tokens=4096,
            )
            raw_content = resp.choices[0].message.content or ""
            parsed = _extract_json_object(raw_content)
            source = "llm"
            used_model = active_model
        except Exception as e:
            print(f"[Assistant LLM Error] {e} -> using grounded fallback")

    if not parsed or not parsed.get("answer"):
        parsed = _fallback_chat_response(brand_name, message, ctx)

    answer = str(parsed.get("answer", "")).strip()
    evidence = [str(x) for x in (parsed.get("evidence") or []) if str(x).strip()]
    recommendations = [str(x) for x in (parsed.get("recommendations") or []) if str(x).strip()]
    follow_ups = [str(x) for x in (parsed.get("suggested_follow_ups") or []) if str(x).strip()]
    raw_plan = parsed.get("suggested_action_plan")
    suggested_plan = None
    if isinstance(raw_plan, dict) and raw_plan.get("title") and isinstance(raw_plan.get("items"), list):
        plan_items = [str(x).strip() for x in raw_plan["items"] if str(x).strip()]
        if plan_items:
            suggested_plan = {
                "title": str(raw_plan["title"]).strip(),
                "related_issue": str(raw_plan.get("related_issue") or focus_issue or "").strip(),
                "priority": raw_plan.get("priority") if raw_plan.get("priority") in ("High", "Medium", "Low") else "High",
                "items": plan_items[:6],
            }

    now_iso = datetime.now().isoformat()
    meta = {
        "evidence": evidence,
        "recommendations": recommendations,
        "suggested_follow_ups": follow_ups,
        "suggested_action_plan": suggested_plan,
        "source_run_id": source_run_id,
        "source": source,
        "model": used_model,
    }
    append_assistant_message(conv_id, "assistant", answer, metadata=meta)

    return {
        "conversation_id": conv_id,
        "brand_name": brand_name,
        "answer": answer,
        "evidence": evidence,
        "recommendations": recommendations,
        "suggested_follow_ups": follow_ups,
        "suggested_action_plan": suggested_plan,
        "source_run_id": source_run_id,
        "source_run_timestamp": source_run_ts,
        "is_ai_generated": True,
        "source": source,
        "model": used_model,
        "timestamp": now_iso,
    }


def generate_customer_reply(
    brand_name: str,
    comment_text: str,
    platform: str = "",
    issue_label: str = "",
    tone: str = "empathetic",
    brand_industry: str = "",
    brand_positioning: str = "",
    brand_values: Optional[List[str]] = None,
    api_key: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict:
    """Generate draf balasan profesional & empatik untuk 1 komentar pelanggan (PRD Module B4)."""
    profile = get_business_profile(brand_name) or {}
    industry = brand_industry or profile.get("industry", "")
    positioning = brand_positioning or profile.get("positioning", "")
    values = brand_values if brand_values is not None else profile.get("values", [])

    payload = {
        "brand_name": brand_name,
        "industry": industry or "UMKM",
        "positioning": positioning,
        "values": values,
        "platform": platform or "media sosial",
        "issue_label": issue_label or "Customer Feedback",
        "requested_tone": tone or "empathetic",
        "customer_comment": comment_text,
    }

    client, active_model = _build_llm_client(api_key=api_key, model=model)
    if client:
        try:
            resp = client.chat.completions.create(
                model=active_model,
                messages=[
                    {"role": "system", "content": REPLY_SYSTEM_PROMPT},
                    {
                        "role": "user",
                        "content": f"Buatkan draf balasan komentar pelanggan berdasarkan konteks berikut:\n{json.dumps(payload, indent=2, ensure_ascii=False)}",
                    },
                ],
                temperature=0.6,
                max_tokens=2048,
            )
            parsed = _extract_json_object(resp.choices[0].message.content or "")
            if parsed.get("reply"):
                return {
                    "brand_name": brand_name,
                    "reply": str(parsed["reply"]).strip(),
                    "alternatives": [str(a).strip() for a in (parsed.get("alternatives") or []) if str(a).strip()],
                    "tone": tone,
                    "is_ai_generated": True,
                    "source": "llm",
                    "model": active_model,
                }
        except Exception as e:
            print(f"[Reply Generator LLM Error] {e} -> using template fallback")

    primary = (
        f"Halo Kak, mohon maaf atas ketidaknyamanan yang dialami. 🙏 "
        f"Masukan Kakak sangat berarti bagi tim {brand_name} dan sedang kami evaluasi agar layanan kami semakin baik. "
        f"Boleh kirim detailnya via DM agar tim kami dapat segera membantu menindaklanjuti? Terima kasih! 💙"
    )
    alts = [
        f"Hai Kak, terima kasih sudah menyampaikan masukannya untuk {brand_name}. Mohon maaf atas pengalaman kurang menyenangkan ini—silakan hubungi kami via DM agar bisa segera kami bantu selesaikan ya. 🙏",
        f"Halo Kak, kami dari tim {brand_name} turut menyesal mendengar hal ini. Kami berkomitmen memperbaiki layanan kami dan siap membantu menindaklanjuti kendala Kakak melalui DM.",
    ]
    return {
        "brand_name": brand_name,
        "reply": primary,
        "alternatives": alts,
        "tone": tone,
        "is_ai_generated": True,
        "source": "fallback",
        "model": "rule_based_fallback",
    }
