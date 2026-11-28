"""
SENTRA Pulse - Business Health, Issue Radar, Clickable Insights & Action Tracker Engine (v2.5.0)
=================================================================================================
Mengubah hasil analisis mentah menjadi pengalaman SENTRA Pulse yang simpel untuk owner UMKM:
- Business Health Score (0-100) + Trend Status (Improving / Stable / Declining)
- Pulse Home Payload (1 panggilan cepat untuk seluruh layar Home)
- Issue Radar + Issue Detail dengan Evidence Nyata & Trend Delta antar periode
- Clickable Insights (7/30/90 hari + drilldown per run_id)
- Action Plan AI Generator + Before/After Retention Loop Measurement
"""

import json
from typing import Dict, List, Optional

from database import (
    compute_health_score,
    get_business_profile,
    get_analysis_runs,
    get_run_snapshot,
    get_crisis_events,
    get_crisis_event_by_id,
    list_action_plans,
)
from assistant import _build_llm_client, _extract_json_object


ISSUE_WHY_IT_MATTERS = {
    "Delivery & Wait Time Issues": "Keluhan waktu tunggu atau pengiriman yang berulang berdampak langsung pada kepuasan pelanggan dan peluang pembelian ulang.",
    "Service & CS Issues": "Respons atau keramahan layanan pelanggan adalah kesan pertama yang paling sering diceritakan kembali ke calon pelanggan lain.",
    "Product Quality Issues": "Ketidaksesuaian kualitas produk berisiko menurunkan kepercayaan merek dan memicu ulasan bintang rendah.",
    "Pricing Complaints": "Persepsi harga yang tidak sepadan dengan nilai produk membuat pelanggan ragu untuk kembali atau merekomendasikan bisnis Anda.",
    "Refund & Trust Issues": "Kendala kepercayaan dan proses pengembalian dana dapat cepat berkembang menjadi krisis reputasi jika tidak ditangani transparan.",
    "Packaging Issues": "Kemasan yang kurang aman memengaruhi kondisi produk saat diterima serta citra profesionalitas bisnis.",
    "Technical & App Issues": "Kendala teknis menghambat transaksi pelanggan dan berpotensi memindahkan mereka ke kompetitor.",
}

ISSUE_DEFAULT_STEPS = {
    "Delivery & Wait Time Issues": [
        "Evaluasi jadwal dan kecukupan staf pada jam sibuk",
        "Ukur rata-rata waktu tunggu / pengiriman pesanan saat ini",
        "Informasikan estimasi waktu secara transparan kepada pelanggan",
        "Lakukan analisis ulang dalam 7 hari untuk memantau perubahan",
    ],
    "Service & CS Issues": [
        "Tinjau SOP respons dan keramahan tim frontliner / CS",
        "Siapkan template balasan cepat untuk pertanyaan & komplain umum",
        "Tetapkan target waktu respons maksimal pada jam operasional",
        "Lakukan analisis ulang dalam 7 hari untuk mengukur perbaikan",
    ],
    "Product Quality Issues": [
        "Audit proses quality control sebelum produk diserahkan ke pelanggan",
        "Tindak lanjuti keluhan spesifik pelanggan dengan solusi penggantian/perbaikan",
        "Catat jenis cacat atau keluhan produk yang paling sering muncul",
        "Lakukan analisis ulang dalam 7 hari untuk memantau tren keluhan",
    ],
    "Pricing Complaints": [
        "Evaluasi persepsi value-for-money dibanding produk sejenis",
        "Komunikasikan keunggulan kualitas dan porsi/manfaat produk secara jelas",
        "Pertimbangkan paket bundling atau promo loyalitas pelanggan",
        "Lakukan analisis ulang dalam 7 hari setelah penyesuaian",
    ],
    "Packaging Issues": [
        "Evaluasi material kemasan dan ketahanannya selama pengiriman",
        "Tambahkan lapisan pelindung pada item yang rentan rusak/bocor",
        "Minta feedback pelanggan terhadap kemasan baru",
        "Lakukan analisis ulang dalam 7 hari",
    ],
}


def _count_issues_in_snapshot(snapshot: Optional[Dict]) -> Dict[str, int]:
    counts: Dict[str, int] = {}
    if not snapshot:
        return counts
    for c in snapshot.get("analyzed_comments") or []:
        if c.get("sentiment") == "Negative":
            lbl = c.get("issue_label") or "Customer Complaint"
            counts[lbl] = counts.get(lbl, 0) + 1
    return counts


def _compute_delta(current: int, previous: int) -> Dict:
    if previous <= 0:
        if current > 0:
            return {"delta_pct": None, "trend_direction": "new", "trend_label": "Baru terdeteksi"}
        return {"delta_pct": 0, "trend_direction": "stable", "trend_label": "Tidak ada perubahan"}
    pct = int(round(((current - previous) / previous) * 100))
    if pct > 5:
        return {"delta_pct": pct, "trend_direction": "up", "trend_label": f"↑ {pct}% dibanding analisis sebelumnya"}
    if pct < -5:
        return {"delta_pct": pct, "trend_direction": "down", "trend_label": f"↓ {abs(pct)}% dibanding analisis sebelumnya"}
    return {"delta_pct": pct, "trend_direction": "stable", "trend_label": "Stabil dibanding analisis sebelumnya"}


def attach_plan_impact(plan: Dict, latest_run: Optional[Dict], latest_snapshot: Optional[Dict]) -> Dict:
    """
    Hitung perbandingan Before vs After untuk Retention Loop secara jujur
    (tanpa mengklaim aksi tersebut satu-satunya penyebab perubahan).
    """
    enriched = dict(plan)
    baseline_run_id = plan.get("baseline_run_id")
    if not latest_run or not baseline_run_id or latest_run["id"] <= baseline_run_id:
        enriched["impact"] = None
        return enriched

    issue_counts = _count_issues_in_snapshot(latest_snapshot)
    rel_issue = plan.get("related_issue") or ""
    after_mentions = issue_counts.get(rel_issue, 0) if rel_issue else latest_run["negative"]
    before_mentions = int(plan.get("baseline_mentions") or 0)
    before_neg = round(float(plan.get("baseline_negative_pct") or 0.0), 1)
    after_neg = float(latest_run["negative_pct"])

    mention_delta_pct = (
        int(round(((after_mentions - before_mentions) / before_mentions) * 100))
        if before_mentions > 0
        else None
    )

    if before_mentions > 0 and after_mentions < before_mentions:
        msg = (
            f"Pada analisis terbaru sejak rencana ini dibuat, keluhan terkait '{rel_issue or 'pelanggan'}' "
            f"tercatat turun dari {before_mentions} menjadi {after_mentions} mentions ({abs(mention_delta_pct)}%)."
        )
        direction = "improved"
    elif after_neg < before_neg:
        msg = (
            f"Sentimen negatif tercatat menurun dari {before_neg}% menjadi {after_neg}% pada analisis terbaru."
        )
        direction = "improved"
    elif before_mentions > 0 and after_mentions > before_mentions:
        msg = (
            f"Keluhan terkait '{rel_issue or 'pelanggan'}' masih meningkat dari {before_mentions} menjadi {after_mentions} mentions — perlu evaluasi lanjutan."
        )
        direction = "worsened"
    else:
        msg = "Belum terlihat perubahan signifikan dibanding analisis sebelum rencana dijalankan."
        direction = "stable"

    enriched["impact"] = {
        "latest_run_id": latest_run["id"],
        "before_mentions": before_mentions,
        "after_mentions": after_mentions,
        "mention_delta_pct": mention_delta_pct,
        "before_negative_pct": before_neg,
        "after_negative_pct": after_neg,
        "direction": direction,
        "summary": msg,
        "note": "Perbandingan berbasis data analisis SENTRA sebelum dan sesudah periode perbaikan.",
    }
    return enriched


def build_issue_radar(brand_name: str, severity_filter: Optional[str] = None, status_filter: Optional[str] = None) -> Dict:
    """Bangun daftar Issue Radar lengkap dengan trend delta antar run."""
    runs = get_analysis_runs(brand_name=brand_name, limit=5)
    latest_run = runs[-1] if runs else None
    prev_run = runs[-2] if len(runs) >= 2 else None

    latest_snap = get_run_snapshot(brand_name, run_id=latest_run["id"]) if latest_run else None
    prev_snap = get_run_snapshot(brand_name, run_id=prev_run["id"]) if prev_run else None

    prev_counts = _count_issues_in_snapshot(prev_snap)
    crises = get_crisis_events(brand_name=brand_name, limit=50)
    plans = list_action_plans(brand_name=brand_name)

    items = []
    for c in crises:
        if severity_filter and severity_filter.lower() != "all" and c["severity"].lower() != severity_filter.lower():
            continue
        if status_filter and status_filter.lower() != "all" and c["status"].lower() != status_filter.lower():
            continue

        prev_m = prev_counts.get(c["issue"], 0) if prev_run else 0
        delta_info = (
            _compute_delta(c["mentions"], prev_m)
            if prev_run
            else {"delta_pct": None, "trend_direction": "baseline", "trend_label": "Analisis pertama"}
        )

        # Hitung contoh komentar nyata dari snapshot terbaru
        evidence_count = 0
        if latest_snap:
            for cm in latest_snap.get("analyzed_comments") or []:
                if cm.get("sentiment") == "Negative" and (cm.get("issue_label") or "Customer Complaint") == c["issue"]:
                    evidence_count += 1

        linked_plans = [
            p["id"]
            for p in plans
            if str(p.get("crisis_id")) == str(c["id"]) or p.get("related_issue", "").lower() == c["issue"].lower()
        ]

        items.append(
            {
                "id": c["id"],
                "issue": c["issue"],
                "platform": c["platform"],
                "mentions": c["mentions"],
                "previous_mentions": prev_m if prev_run else None,
                "severity": c["severity"],
                "status": c["status"],
                "date": c["date"],
                "resolution": c["resolution"],
                "source_url": c["source_url"],
                "evidence_count": evidence_count,
                "linked_plan_ids": linked_plans,
                **delta_info,
            }
        )

    sev_rank = {"High": 0, "Medium": 1, "Low": 2}
    items.sort(key=lambda x: (x["status"] == "Resolved", sev_rank.get(x["severity"], 3), -x["mentions"]))

    return {
        "brand_name": brand_name,
        "has_comparison": prev_run is not None,
        "total_issues": len(items),
        "issues": items,
    }


def build_issue_detail(crisis_id: int) -> Optional[Dict]:
    """Bangun layar Issue Detail lengkap: Why it matters, real evidence comments, AI steps, linked action plans."""
    crisis = get_crisis_event_by_id(crisis_id)
    if not crisis:
        return None

    brand_name = crisis["brand_name"]
    runs = get_analysis_runs(brand_name=brand_name, limit=5)
    latest_run = runs[-1] if runs else None
    prev_run = runs[-2] if len(runs) >= 2 else None

    target_snap = (
        get_run_snapshot(brand_name, run_id=crisis["run_id"])
        if crisis.get("run_id")
        else (get_run_snapshot(brand_name, run_id=latest_run["id"]) if latest_run else None)
    )
    prev_snap = get_run_snapshot(brand_name, run_id=prev_run["id"]) if prev_run else None
    prev_m = _count_issues_in_snapshot(prev_snap).get(crisis["issue"], 0) if prev_run else 0
    delta_info = (
        _compute_delta(crisis["mentions"], prev_m)
        if prev_run
        else {"delta_pct": None, "trend_direction": "baseline", "trend_label": "Analisis pertama"}
    )

    evidence = []
    if target_snap:
        for cm in target_snap.get("analyzed_comments") or []:
            if cm.get("sentiment") == "Negative" and (cm.get("issue_label") or "Customer Complaint") == crisis["issue"]:
                evidence.append(
                    {
                        "id": cm.get("id"),
                        "user": cm.get("user"),
                        "platform": cm.get("platform"),
                        "text": cm.get("text"),
                        "relative_time": cm.get("relative_time"),
                        "source_url": cm.get("source_url"),
                        "confidence": cm.get("confidence"),
                    }
                )

    why_matters = ISSUE_WHY_IT_MATTERS.get(
        crisis["issue"],
        "Keluhan berulang pada aspek ini dapat memengaruhi kepercayaan pelanggan dan menurunkan retensi bisnis.",
    )
    recommendations = ISSUE_DEFAULT_STEPS.get(
        crisis["issue"],
        [
            f"Tinjau akar penyebab dari keluhan '{crisis['issue']}' bersama tim operasional",
            "Tanggapi komentar pelanggan yang terdampak secara empatik dan solutif",
            "Lakukan analisis ulang dalam 7 hari untuk memantau perbaikan",
        ],
    )

    plans = list_action_plans(brand_name=brand_name)
    linked_plans = [
        attach_plan_impact(p, latest_run, target_snap)
        for p in plans
        if str(p.get("crisis_id")) == str(crisis["id"]) or p.get("related_issue", "").lower() == crisis["issue"].lower()
    ]

    return {
        **crisis,
        "previous_mentions": prev_m if prev_run else None,
        **delta_info,
        "why_this_matters": why_matters,
        "evidence": evidence[:15],
        "ai_recommendations": recommendations,
        "linked_action_plans": linked_plans,
    }


def build_pulse_home(brand_name: str) -> Dict:
    """
    Endpoint terpadu untuk layar Home — Business Pulse.
    Menjawab 3 pertanyaan UMKM dalam < 10 detik:
    1. Kondisi bisnis sekarang bagaimana? (Health Score + Pos/Neu/Neg + Trend)
    2. Ada masalah apa? (Needs Your Attention)
    3. Harus melakukan apa? (Highlights + Recommended Action + Improvement Banner)
    """
    profile = get_business_profile(brand_name)
    runs = get_analysis_runs(brand_name=brand_name, limit=10)
    latest_run = runs[-1] if runs else None
    prev_run = runs[-2] if len(runs) >= 2 else None
    latest_snap = get_run_snapshot(brand_name, run_id=latest_run["id"]) if latest_run else None

    plans_raw = list_action_plans(brand_name=brand_name)
    plans = [attach_plan_impact(p, latest_run, latest_snap) for p in plans_raw]
    active_plans = [p for p in plans if p["status"] != "Completed"]
    improved_plans = [
        p for p in plans if p.get("impact") and p["impact"].get("direction") == "improved"
    ]

    if not latest_run:
        return {
            "has_data": False,
            "brand": profile or {"brand_name": brand_name, "industry": "", "location": "", "platforms": []},
            "last_analyzed": None,
            "health": None,
            "sentiment": None,
            "needs_attention": None,
            "highlights": [],
            "recommended_action": None,
            "improvement_banner": None,
            "platform_status": [],
            "recent_feedback": [],
            "ai_summary": None,
            "active_action_plans_count": len(active_plans),
        }

    health_score = latest_run["health_score"]
    health_delta = (health_score - prev_run["health_score"]) if prev_run else None
    if health_delta is None:
        trend_status = "Baseline"
        trend_summary = "Ini adalah Business Pulse pertama Anda. Jalankan analisis berkala untuk melihat tren perbaikan."
    elif health_delta >= 3:
        trend_status = "Improving"
        trend_summary = f"Sentimen pelanggan membaik (+{health_delta} poin) dibanding analisis sebelumnya."
    elif health_delta <= -3:
        trend_status = "Declining"
        trend_summary = f"Skor kesehatan bisnis turun ({health_delta} poin) dibanding analisis sebelumnya dan perlu perhatian."
    else:
        trend_status = "Stable"
        trend_summary = "Kondisi sentimen pelanggan relatif stabil dibanding analisis sebelumnya."

    radar = build_issue_radar(brand_name)
    open_issues = [i for i in radar["issues"] if i["status"] != "Resolved"]
    top_issue = open_issues[0] if open_issues else None

    needs_attention = None
    if top_issue:
        needs_attention = {
            "crisis_id": top_issue["id"],
            "issue": top_issue["issue"],
            "platform": top_issue["platform"],
            "mentions": top_issue["mentions"],
            "severity": top_issue["severity"],
            "trend_label": top_issue["trend_label"],
            "delta_pct": top_issue["delta_pct"],
            "summary": f"{top_issue['issue']} muncul pada {top_issue['mentions']} komentar ({top_issue['trend_label']}).",
        }

    # Business Highlights (plain language for UMKM)
    highlights: List[Dict] = []
    if latest_run["positive_pct"] >= 50:
        highlights.append(
            {
                "type": "positive",
                "text": f"{latest_run['positive_pct']}% pelanggan memberikan respons positif terhadap {brand_name}.",
            }
        )
    if top_issue:
        highlights.append(
            {
                "type": "attention",
                "text": f"Aspek '{top_issue['issue']}' paling banyak dikeluhkan ({top_issue['mentions']} mentions).",
            }
        )
    elif latest_run["negative"] == 0:
        highlights.append(
            {
                "type": "positive",
                "text": "Tidak ada keluhan negatif kritis yang terdeteksi pada analisis terakhir.",
            }
        )

    # Recommended Action
    if active_plans:
        p0 = active_plans[0]
        recommended_action = {
            "type": "existing_plan",
            "plan_id": p0["id"],
            "title": p0["title"],
            "related_issue": p0["related_issue"],
            "progress_pct": p0["progress_pct"],
            "cta_label": "Lanjutkan Action Plan",
        }
    elif top_issue:
        first_step = ISSUE_DEFAULT_STEPS.get(top_issue["issue"], ["Evaluasi keluhan pelanggan dan siapkan langkah perbaikan"])[0]
        recommended_action = {
            "type": "suggested_action",
            "crisis_id": top_issue["id"],
            "title": first_step,
            "related_issue": top_issue["issue"],
            "cta_label": "Buat Action Plan",
        }
    else:
        recommended_action = {
            "type": "maintain",
            "title": "Pertahankan kualitas layanan dan balas ulasan positif pelanggan secara aktif.",
            "related_issue": "",
            "cta_label": "Tanya AI Assistant",
        }

    improvement_banner = None
    if improved_plans:
        imp = improved_plans[0]
        improvement_banner = {
            "plan_id": imp["id"],
            "plan_title": imp["title"],
            "related_issue": imp["related_issue"],
            **imp["impact"],
        }

    return {
        "has_data": True,
        "run_id": latest_run["id"],
        "brand": profile
        or {
            "brand_name": brand_name,
            "industry": latest_run.get("brand_industry", ""),
            "location": "",
            "platforms": [{"platform": p, "url": ""} for p in latest_run.get("platforms", [])],
        },
        "last_analyzed": latest_run["created_at"],
        "engine_used": latest_run["engine_used"],
        "health": {
            "score": health_score,
            "delta": health_delta,
            "status": trend_status,
            "summary": trend_summary,
        },
        "sentiment": {
            "total_comments": latest_run["total_comments"],
            "positive": latest_run["positive"],
            "neutral": latest_run["neutral"],
            "negative": latest_run["negative"],
            "positive_pct": latest_run["positive_pct"],
            "neutral_pct": latest_run["neutral_pct"],
            "negative_pct": latest_run["negative_pct"],
            "alert_level": latest_run["alert_level"],
        },
        "needs_attention": needs_attention,
        "highlights": highlights,
        "recommended_action": recommended_action,
        "improvement_banner": improvement_banner,
        "platform_status": (latest_snap or {}).get("platform_status", []),
        "platform_breakdown": (latest_snap or {}).get("platform_breakdown", {}),
        "recent_feedback": ((latest_snap or {}).get("analyzed_comments") or [])[:8],
        "ai_summary": (latest_snap or {}).get("ai_summary"),
        "active_action_plans_count": len(active_plans),
    }


def build_insights_overview(brand_name: str, days: int = 30) -> Dict:
    """Bangun data layar Insights (filter 7/30/90 hari, trend clickable points, platform breakdown, perbandingan)."""
    runs = get_analysis_runs(brand_name=brand_name, limit=60, days=days)
    latest_run = runs[-1] if runs else None
    prev_run = runs[-2] if len(runs) >= 2 else None
    latest_snap = get_run_snapshot(brand_name, run_id=latest_run["id"]) if latest_run else None

    comparison = None
    if latest_run and prev_run:
        comparison = {
            "positive_before_pct": prev_run["positive_pct"],
            "positive_after_pct": latest_run["positive_pct"],
            "positive_delta_pp": latest_run["positive_pct"] - prev_run["positive_pct"],
            "negative_before_pct": prev_run["negative_pct"],
            "negative_after_pct": latest_run["negative_pct"],
            "negative_delta_pp": latest_run["negative_pct"] - prev_run["negative_pct"],
            "health_before": prev_run["health_score"],
            "health_after": latest_run["health_score"],
            "health_delta": latest_run["health_score"] - prev_run["health_score"],
        }

    top_topics = []
    if latest_snap:
        issue_counts = _count_issues_in_snapshot(latest_snap)
        top_topics = [
            {"topic": k, "mentions": v}
            for k, v in sorted(issue_counts.items(), key=lambda kv: -kv[1])
        ]

    return {
        "brand_name": brand_name,
        "period_days": days,
        "total_runs": len(runs),
        "latest_summary": {
            "total_comments": latest_run["total_comments"],
            "positive": latest_run["positive"],
            "neutral": latest_run["neutral"],
            "negative": latest_run["negative"],
            "positive_pct": latest_run["positive_pct"],
            "neutral_pct": latest_run["neutral_pct"],
            "negative_pct": latest_run["negative_pct"],
            "health_score": latest_run["health_score"],
            "alert_level": latest_run["alert_level"],
            "created_at": latest_run["created_at"],
        }
        if latest_run
        else None,
        "comparison": comparison,
        "trend_points": [
            {
                "run_id": r["id"],
                "date": r["created_at"],
                "health_score": r["health_score"],
                "positive_pct": r["positive_pct"],
                "neutral_pct": r["neutral_pct"],
                "negative_pct": r["negative_pct"],
                "total_comments": r["total_comments"],
                "alert_level": r["alert_level"],
            }
            for r in runs
        ],
        "top_topics": top_topics,
        "platform_breakdown": (latest_snap or {}).get("platform_breakdown", {}),
    }


def generate_ai_action_plan(
    brand_name: str,
    issue: str,
    crisis_id: Optional[int] = None,
    api_key: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict:
    """Generate checklist Action Plan konkret via LLM (dengan fallback berbasis kategori isu)."""
    profile = get_business_profile(brand_name) or {}
    detail = build_issue_detail(crisis_id) if crisis_id else None
    evidence_texts = [e["text"] for e in (detail.get("evidence") or [])[:6]] if detail else []

    client, active_model = _build_llm_client(api_key=api_key, model=model)
    if client:
        try:
            prompt_payload = {
                "brand_name": brand_name,
                "industry": profile.get("industry", "UMKM"),
                "location": profile.get("location", ""),
                "positioning": profile.get("positioning", ""),
                "issue": issue,
                "sample_complaints": evidence_texts,
            }
            resp = client.chat.completions.create(
                model=active_model,
                messages=[
                    {
                        "role": "system",
                        "content": (
                            "You are a practical UMKM Operations & PR Coach inside SENTRA Pulse.\n"
                            "Create a concise, realistic checklist Action Plan in Indonesian for the given issue.\n"
                            "Return STRICT JSON ONLY:\n"
                            '{"title": "<short action plan title>", "priority": "High"|"Medium"|"Low", "items": ["<step 1>", "<step 2>", "<step 3>", "<step 4>"]}'
                        ),
                    },
                    {
                        "role": "user",
                        "content": f"Buatkan Action Plan konkret berdasarkan data berikut:\n{json.dumps(prompt_payload, ensure_ascii=False)}",
                    },
                ],
                temperature=0.5,
                max_tokens=2048,
            )
            parsed = _extract_json_object(resp.choices[0].message.content or "")
            items = [str(x).strip() for x in (parsed.get("items") or []) if str(x).strip()]
            if parsed.get("title") and items:
                return {
                    "title": str(parsed["title"]).strip(),
                    "related_issue": issue,
                    "crisis_id": crisis_id,
                    "priority": parsed.get("priority") if parsed.get("priority") in ("High", "Medium", "Low") else "High",
                    "items": items[:6],
                    "source": "llm",
                    "model": active_model,
                }
        except Exception as e:
            print(f"[Action Plan LLM Error] {e} -> using structured fallback")

    steps = ISSUE_DEFAULT_STEPS.get(
        issue,
        [
            f"Audit akar penyebab keluhan '{issue}' bersama tim operasional",
            "Balas komentar pelanggan terdampak dengan empati dan solusi jelas",
            "Terapkan perbaikan SOP pada titik masalah utama",
            "Lakukan analisis ulang dalam 7 hari untuk memantau perubahan",
        ],
    )
    return {
        "title": f"Perbaikan: {issue}",
        "related_issue": issue,
        "crisis_id": crisis_id,
        "priority": (detail or {}).get("severity", "High"),
        "items": steps,
        "source": "fallback",
        "model": "rule_based_fallback",
    }
