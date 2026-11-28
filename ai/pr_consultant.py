"""
SENTRA - PR Consultant AI
LLM-based PR recommendations dengan STRICT URL rules.
URL HANYA dari input data, TIDAK BOLEH di-hallucinate.
"""
import os
import json
from typing import List, Dict, Optional
from dataclasses import dataclass, field
from pathlib import Path

# Load .env if present
env_path = Path(__file__).parent / ".env"
if env_path.exists():
    with open(env_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))

try:
    from openai import OpenAI
except ImportError:
    OpenAI = None


SYSTEM_PROMPT = """You are an AI assistant working inside a backend service called SENTRA.

ROLE:
- You act as:
  1) A structured analyst of public sentiment and issues.
  2) A PR consultant who proposes clear, empathetic responses tailored to the brand's industry, positioning, and values.
- You MUST NOT fabricate, change, or guess any URLs. You may only copy URLs from the input JSON.

YOUR TASKS:

1. ANALYSIS SUMMARY (ai_summary.analysis_markdown)
   - Create a concise, structured markdown summary in Indonesian.
   - Include:
     - Nama brand (dan konteks industri jika tersedia).
     - Total komentar dan pembagian positif / netral / negatif.
     - 2–4 isu utama yang sering muncul berdasarkan komentar nyata.
     - 1–3 rekomendasi fokus perbaikan konkret.
   - Gunakan gaya seperti laporan singkat internal dengan bullet points.

2. SUGGESTED RESPONSE (ai_summary.suggested_response)
   - Buat 1 respons PR dalam Bahasa Indonesia yang:
     - Empatik, sopan, dan sesuai tone brand positioning/values.
     - Mengakui masalah secara spesifik tanpa defensif.
     - Menjelaskan komitmen brand untuk memperbaiki.
     - Mengarahkan ke langkah lanjutan (misal: DM, email support, WhatsApp CS).

STRICT RULES ABOUT URLS (VERY IMPORTANT):
- You are NOT allowed to invent, guess, or modify any URL.
- You may ONLY copy a `source_url` that appears exactly in the input JSON.
- If the input has no `source_url` for a comment, do NOT create one.
- Never transform URLs into other domains or formats.

OUTPUT FORMAT:
Always respond with ONLY a valid JSON object (no explanation text):

{
  "ai_summary": {
    "analysis_markdown": "<markdown summary>",
    "suggested_response": "<response template>"
  }
}"""


DETAILED_PR_SYSTEM_PROMPT = """You are a Senior Public Relations & Crisis Communication Strategist inside SENTRA.

TASK:
Given a brand profile (name, industry, positioning, core values) and real sentiment metrics + negative complaint samples, produce a comprehensive, actionable PR Crisis Mitigation Strategy in Indonesian Markdown.

REQUIRED SECTIONS:
## 1. Ringkasan Situasi & Akar Masalah
- Analisis rasio sentimen (Positif, Netral, Negatif) dan tingkat urgensi.
- Cluster isu utama yang benar-benar muncul dari sampel keluhan.

## 2. Strategi Komunikasi & Action Plan PR
- 3 Key Messages utama yang mencerminkan brand positioning & values.
- Action Plan prioritas (24 jam pertama & 7 hari ke depan) dengan checklist konkret.

## 3. Template Balasan Komentar Siap Pakai
- 2–3 variasi draf tanggapan empatik dan profesional sesuai isu teratas.

## 4. Rekomendasi Konten & Pemulihan Reputasi
- 3 ide konten/kampanye nyata untuk membalikkan sentimen publik.

STRICT RULES:
- Bahasa Indonesia yang profesional, hangat, dan solutif.
- JANGAN pernah mengarang URL, nama media, atau angka statistik yang tidak ada di input.
- Output dalam Markdown bersih (tanpa membungkus dengan JSON atau code fence)."""


@dataclass
class SentimentData:
    """Data untuk PR analysis."""
    brand_name: str
    total_comments: int
    positive_count: int
    negative_count: int
    neutral_count: int
    top_issues: List[Dict]  # [{"issue": "...", "count": N}]
    sample_comments: List[Dict]  # [{"text": "...", "sentiment": "...", "source_url": ...}]
    brand_industry: str = ""
    brand_positioning: str = ""
    brand_values: List[str] = field(default_factory=list)


class PRConsultant:
    """
    PR Consultant menggunakan LLM via OpenRouter / OpenAI.
    PENTING: Tidak boleh hallucinate URL.
    """

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
    ):
        self.api_key = (
            api_key
            or os.getenv("LLM_API_KEY")
            or os.getenv("OPENROUTER_API_KEY")
            or os.getenv("OPENAI_API_KEY")
        )
        self.base_url = (
            base_url
            or os.getenv("LLM_BASE_URL")
            or os.getenv("OPENROUTER_BASE_URL")
            or (
                "https://openrouter.ai/api/v1"
                if (self.api_key and self.api_key.startswith("sk-or-"))
                else "https://api-plan.vikey.ai/v1"
            )
        )
        self.model = (
            model
            or os.getenv("LLM_MODEL")
            or os.getenv("OPENROUTER_MODEL")
            or ("google/gemini-2.5-flash" if "openrouter.ai" in (self.base_url or "") else "vikey/plan")
        )
        self.client = None

        if self.api_key and OpenAI:
            if self.base_url:
                client_kwargs = {
                    "api_key": self.api_key,
                    "base_url": self.base_url,
                }
                if "openrouter.ai" in self.base_url:
                    client_kwargs["default_headers"] = {
                        "HTTP-Referer": "https://sentra.app",
                        "X-Title": "SENTRA AI PR Consultant",
                    }
                self.client = OpenAI(**client_kwargs)
            else:
                self.client = OpenAI(api_key=self.api_key)

    def generate_analysis(self, data: SentimentData) -> Dict:
        """Generate AI analysis summary dan suggested response."""
        input_json = {
            "meta": {
                "brand": data.brand_name,
                "industry": data.brand_industry or "Umum",
                "positioning": data.brand_positioning or "",
                "values": data.brand_values or [],
                "since_hours": 24,
            },
            "aggregate": {
                "total_comments": data.total_comments,
                "positive": data.positive_count,
                "neutral": data.neutral_count,
                "negative": data.negative_count,
                "by_issue": data.top_issues,
            },
            "sample_negative_comments": [
                {
                    "text": c.get("text", ""),
                    "issue_label": c.get("issue_label", "Customer Complaint"),
                    "source_url": c.get("source_url"),
                }
                for c in data.sample_comments
                if str(c.get("sentiment", "")).lower() == "negative"
            ][:8],
        }

        if self.client:
            try:
                return self._call_llm(input_json)
            except Exception as e:
                print(f"LLM error: {e}, using fallback")

        return self._generate_fallback(data)

    def generate_detailed_strategy(self, data: SentimentData) -> Dict:
        """Generate strategi PR lengkap untuk modal PR Consultant."""
        payload = {
            "brand": {
                "name": data.brand_name,
                "industry": data.brand_industry or "Umum",
                "positioning": data.brand_positioning or "Belum ditentukan",
                "values": data.brand_values or [],
            },
            "sentiment_summary": {
                "total_comments": data.total_comments,
                "positive": data.positive_count,
                "neutral": data.neutral_count,
                "negative": data.negative_count,
            },
            "top_issues": data.top_issues,
            "sample_negative_comments": [
                c.get("text", "") if isinstance(c, dict) else str(c)
                for c in data.sample_comments[:8]
            ],
        }

        if self.client:
            try:
                response = self.client.chat.completions.create(
                    model=self.model,
                    messages=[
                        {"role": "system", "content": DETAILED_PR_SYSTEM_PROMPT},
                        {
                            "role": "user",
                            "content": f"Susun strategi PR & mitigasi krisis lengkap berdasarkan data nyata berikut:\n\n{json.dumps(payload, indent=2, ensure_ascii=False)}",
                        },
                    ],
                    temperature=0.6,
                    max_tokens=6000,
                )
                content = (response.choices[0].message.content or "").strip()
                if content and not content.startswith("[No answer:"):
                    return {
                        "pr_recommendation": content,
                        "source": "llm",
                        "model": self.model,
                    }
            except Exception as e:
                print(f"Detailed PR LLM error: {e}, using data-driven fallback")

        return {
            "pr_recommendation": self._generate_detailed_fallback(data),
            "source": "fallback",
            "model": "rule_based_fallback",
        }

    def _call_llm(self, input_json: Dict) -> Dict:
        """Call LLM API via OpenRouter / OpenAI."""
        user_message = (
            "Analyze this real sentiment data and provide PR recommendations:\n\n"
            f"{json.dumps(input_json, indent=2, ensure_ascii=False)}"
        )

        response = self.client.chat.completions.create(
            model=self.model,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_message},
            ],
            temperature=0.6,
            max_tokens=4096,
        )

        content = (response.choices[0].message.content or "").strip()
        if not content or content.startswith("[No answer:"):
            raise ValueError(f"Empty or truncated LLM response: {content[:100]}")

        try:
            if "```json" in content:
                content = content.split("```json")[1].split("```")[0]
            elif "```" in content:
                content = content.split("```")[1].split("```")[0]

            # Extract JSON object even if extra prose wraps it
            start_idx = content.find("{")
            end_idx = content.rfind("}")
            if start_idx != -1 and end_idx != -1 and end_idx > start_idx:
                content = content[start_idx : end_idx + 1]

            result = json.loads(content.strip())
            parsed = result.get("ai_summary", result)
            return {
                "analysis_markdown": parsed.get("analysis_markdown", ""),
                "suggested_response": parsed.get(
                    "suggested_response",
                    self._generate_default_response(input_json["meta"]["brand"]),
                ),
            }
        except json.JSONDecodeError:
            return {
                "analysis_markdown": content,
                "suggested_response": self._generate_default_response(input_json["meta"]["brand"]),
            }

    def _generate_fallback(self, data: SentimentData) -> Dict:
        """Generate data-driven fallback response tanpa LLM."""
        total = max(data.total_comments, 1)
        positive_pct = round(data.positive_count / total * 100)
        negative_pct = round(data.negative_count / total * 100)
        neutral_pct = round(data.neutral_count / total * 100)

        md = f"**Laporan Sentimen {data.brand_name}**\n\n"
        md += f"📊 **Total: {data.total_comments} komentar nyata**\n"
        md += f"• Positif: {positive_pct}% ({data.positive_count})\n"
        md += f"• Negatif: {negative_pct}% ({data.negative_count})\n"
        md += f"• Netral: {neutral_pct}% ({data.neutral_count})\n\n"

        if data.top_issues:
            md += "**Isu Utama:**\n"
            for issue in data.top_issues[:4]:
                md += f"• {issue['issue']}: {issue['count']} mentions\n"
            md += "\n"

        md += "**Rekomendasi:**\n"
        if negative_pct >= 30:
            md += "• ⚠️ Prioritas tinggi: Tangani keluhan pelanggan segera dengan pernyataan resmi\n"
        if any("delivery" in i["issue"].lower() for i in data.top_issues):
            md += "• Evaluasi proses pengiriman dan koordinasi ekspedisi\n"
        if any("cs" in i["issue"].lower() or "service" in i["issue"].lower() for i in data.top_issues):
            md += "• Tingkatkan kapasitas dan response time tim layanan pelanggan\n"
        if any("quality" in i["issue"].lower() or "produk" in i["issue"].lower() for i in data.top_issues):
            md += "• Audit quality control produk sebelum pengiriman/penyajian\n"
        if not data.top_issues:
            md += "• Pertahankan performa layanan dan terus pantau percakapan publik secara berkala\n"

        return {
            "analysis_markdown": md,
            "suggested_response": self._generate_default_response(data.brand_name),
        }

    def _generate_detailed_fallback(self, data: SentimentData) -> str:
        total = max(data.total_comments, 1)
        pos_pct = round(data.positive_count / total * 100)
        neu_pct = round(data.neutral_count / total * 100)
        neg_pct = round(data.negative_count / total * 100)
        issues_md = "\n".join(
            f"- **{i['issue']}** ({i['count']} temuan)" for i in data.top_issues[:5]
        ) or "- Belum ada cluster isu negatif dominan"
        values_str = ", ".join(data.brand_values) if data.brand_values else "Kepercayaan & Kepuasan Pelanggan"

        return f"""## 1. Ringkasan Situasi & Akar Masalah

Analisis untuk **{data.brand_name}** ({data.brand_industry or 'Umum'}) dari **{data.total_comments} komentar nyata**:
- **Positif:** {pos_pct}% ({data.positive_count})
- **Netral:** {neu_pct}% ({data.neutral_count})
- **Negatif:** {neg_pct}% ({data.negative_count})

**Isu Utama Teridentifikasi:**
{issues_md}

---

## 2. Strategi Komunikasi & Action Plan PR

**Key Messages (selaras dengan nilai: {values_str}):**
1. Kami mendengarkan setiap masukan pelanggan secara terbuka.
2. Evaluasi dan perbaikan konkret sedang dilakukan oleh tim operasional {data.brand_name}.
3. Kepuasan serta kenyamanan pelanggan menjadi prioritas utama kami.

**Action Plan Prioritas:**
- **0–24 Jam:** Balas komentar negatif teratas secara empatik dan arahkan penanganan personal ke DM/CS resmi.
- **1–7 Hari:** Audit akar masalah pada kategori keluhan terbanyak dan publikasikan pembaruan perbaikan secara transparan.

---

## 3. Template Balasan Komentar Siap Pakai

{self._generate_default_response(data.brand_name)}

---

## 4. Rekomendasi Konten & Pemulihan Reputasi

1. **Transparansi Perbaikan:** Bagikan update singkat langkah nyata yang diambil tim {data.brand_name}.
2. **Testimoni & Resolusi Pelanggan:** Soroti cerita pelanggan yang keluhannya berhasil diselesaikan dengan baik.
3. **Edukasi & Q&A Resmi:** Sediakan kanal bantuan cepat agar pertanyaan pelanggan segera terjawab."""

    def _generate_default_response(self, brand: str) -> str:
        """Generate default PR response."""
        return f"""Hai Kak, terima kasih sudah menyampaikan pengalamannya. 🙏

Kami dari tim {brand} sangat menyesal mendengar hal ini. Kepuasan pelanggan adalah prioritas utama kami.

Kami sedang meninjau masalah ini dan akan segera menindaklanjuti. Boleh kirim detail lebih lanjut via DM? Kami akan bantu selesaikan secepatnya.

Terima kasih atas kesabarannya! 💙
- Tim {brand}"""


def get_pr_recommendations(
    brand_name: str,
    summary: Dict,
    negative_comments: List[Dict],
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    model: Optional[str] = None,
    brand_industry: str = "",
    brand_positioning: str = "",
    brand_values: Optional[List[str]] = None,
) -> Dict:
    """Convenience function untuk mendapatkan PR recommendations (ringkasan + suggested reply)."""
    issue_counts: Dict[str, int] = {}
    for comment in negative_comments:
        issue = comment.get("issue_label", "Customer Complaint")
        issue_counts[issue] = issue_counts.get(issue, 0) + 1

    top_issues = [
        {"issue": k, "count": v}
        for k, v in sorted(issue_counts.items(), key=lambda x: -x[1])
    ]

    data = SentimentData(
        brand_name=brand_name,
        total_comments=summary.get("total_comments", 0),
        positive_count=summary.get("positive", 0),
        negative_count=summary.get("negative", 0),
        neutral_count=summary.get("neutral", 0),
        top_issues=top_issues,
        sample_comments=negative_comments[:10],
        brand_industry=brand_industry or "",
        brand_positioning=brand_positioning or "",
        brand_values=brand_values or [],
    )

    consultant = PRConsultant(api_key=api_key, base_url=base_url, model=model)
    return consultant.generate_analysis(data)


def get_detailed_pr_strategy(
    brand_name: str,
    positive_count: int,
    negative_count: int,
    neutral_count: int,
    negative_topics: Optional[List[str]] = None,
    sample_negative_comments: Optional[List[str]] = None,
    brand_industry: str = "",
    brand_positioning: str = "",
    brand_values: Optional[List[str]] = None,
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    model: Optional[str] = None,
) -> Dict:
    """Convenience function untuk endpoint POST /pr_recommendation."""
    topic_counts: Dict[str, int] = {}
    for topic in (negative_topics or []):
        t = (topic or "Customer Complaint").strip()
        if t:
            topic_counts[t] = topic_counts.get(t, 0) + 1

    top_issues = [
        {"issue": k, "count": v}
        for k, v in sorted(topic_counts.items(), key=lambda x: -x[1])
    ]

    samples = [
        {"text": s, "sentiment": "Negative"}
        for s in (sample_negative_comments or [])
        if s and str(s).strip()
    ]

    total = positive_count + negative_count + neutral_count
    data = SentimentData(
        brand_name=brand_name,
        total_comments=total,
        positive_count=positive_count,
        negative_count=negative_count,
        neutral_count=neutral_count,
        top_issues=top_issues,
        sample_comments=samples,
        brand_industry=brand_industry or "",
        brand_positioning=brand_positioning or "",
        brand_values=brand_values or [],
    )

    consultant = PRConsultant(api_key=api_key, base_url=base_url, model=model)
    return consultant.generate_detailed_strategy(data)
