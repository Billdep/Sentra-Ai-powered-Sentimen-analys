"""
SENTRA - PR Consultant AI
LLM-based PR recommendations dengan STRICT URL rules.
URL HANYA dari input data, TIDAK BOLEH di-hallucinate.
"""
import os
import json
from typing import List, Dict, Optional
from dataclasses import dataclass

try:
    from openai import OpenAI
except ImportError:
    OpenAI = None


SYSTEM_PROMPT = """You are an AI assistant working inside a backend service called SENTRA.

ROLE:
- You act as:
  1) A structured analyst of public sentiment and issues.
  2) A PR consultant who proposes clear, empathetic responses.
- You MUST NOT fabricate, change, or guess any URLs. You may only copy URLs from the input JSON.

YOUR TASKS:

1. ANALYSIS SUMMARY (ai_summary.analysis_markdown)
   - Create a concise, structured markdown summary in Indonesian.
   - Include:
     - Nama brand.
     - Total komentar dan pembagian positif / netral / negatif.
     - 2–4 isu utama yang sering muncul.
     - 1–3 rekomendasi fokus perbaikan.
   - Gunakan gaya seperti laporan singkat internal dengan bullet points.

2. SUGGESTED RESPONSE (ai_summary.suggested_response)
   - Buat 1 respons PR dalam Bahasa Indonesia yang:
     - Empatik dan sopan.
     - Mengakui masalah.
     - Menjelaskan komitmen brand untuk memperbaiki.
     - Mengarahkan ke langkah lanjutan (misal: DM, email support).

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


class PRConsultant:
    """
    PR Consultant menggunakan LLM.
    PENTING: Tidak boleh hallucinate URL.
    """
    
    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or os.getenv("OPENAI_API_KEY")
        self.client = None
        
        if self.api_key and OpenAI:
            self.client = OpenAI(api_key=self.api_key)
    
    def generate_analysis(self, data: SentimentData) -> Dict:
        """
        Generate AI analysis dan suggested response.
        
        Returns:
            {
                "analysis_markdown": "...",
                "suggested_response": "..."
            }
        """
        # Build input JSON untuk LLM
        input_json = {
            "meta": {
                "brand": data.brand_name,
                "since_hours": 24
            },
            "aggregate": {
                "total_comments": data.total_comments,
                "positive": data.positive_count,
                "neutral": data.neutral_count,
                "negative": data.negative_count,
                "by_issue": data.top_issues
            },
            "sample_negative_comments": [
                {
                    "text": c.get("text", ""),
                    "issue_label": c.get("issue_label", "Customer Complaint"),
                    "source_url": c.get("source_url")  # Bisa None
                }
                for c in data.sample_comments
                if c.get("sentiment") == "negative" or c.get("sentiment") == "Negative"
            ][:5]
        }
        
        # Try LLM first
        if self.client:
            try:
                return self._call_llm(input_json)
            except Exception as e:
                print(f"LLM error: {e}, using fallback")
        
        # Fallback response
        return self._generate_fallback(data)
    
    def _call_llm(self, input_json: Dict) -> Dict:
        """Call OpenAI API."""
        user_message = f"Analyze this sentiment data and provide PR recommendations:\n\n{json.dumps(input_json, indent=2, ensure_ascii=False)}"
        
        response = self.client.chat.completions.create(
            model="gpt-3.5-turbo",
            messages=[
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": user_message}
            ],
            temperature=0.7,
            max_tokens=1500
        )
        
        content = response.choices[0].message.content.strip()
        
        # Parse JSON response
        try:
            # Handle markdown code blocks
            if "```json" in content:
                content = content.split("```json")[1].split("```")[0]
            elif "```" in content:
                content = content.split("```")[1].split("```")[0]
            
            result = json.loads(content)
            return result.get("ai_summary", result)
        except json.JSONDecodeError:
            # Return as-is if not valid JSON
            return {
                "analysis_markdown": content,
                "suggested_response": self._generate_default_response(input_json["meta"]["brand"])
            }
    
    def _generate_fallback(self, data: SentimentData) -> Dict:
        """Generate fallback response tanpa LLM."""
        positive_pct = round(data.positive_count / max(data.total_comments, 1) * 100)
        negative_pct = round(data.negative_count / max(data.total_comments, 1) * 100)
        neutral_pct = round(data.neutral_count / max(data.total_comments, 1) * 100)
        
        # Build markdown
        md = f"**Laporan Sentimen {data.brand_name}**\n\n"
        md += f"📊 **Total: {data.total_comments} komentar**\n"
        md += f"• Positif: {positive_pct}% ({data.positive_count})\n"
        md += f"• Negatif: {negative_pct}% ({data.negative_count})\n"
        md += f"• Netral: {neutral_pct}% ({data.neutral_count})\n\n"
        
        if data.top_issues:
            md += "**Isu Utama:**\n"
            for issue in data.top_issues[:3]:
                md += f"• {issue['issue']}: {issue['count']} mentions\n"
            md += "\n"
        
        # Recommendations
        md += "**Rekomendasi:**\n"
        if negative_pct >= 30:
            md += "• ⚠️ Prioritas tinggi: Tangani keluhan pelanggan segera\n"
        if any("delivery" in i["issue"].lower() for i in data.top_issues):
            md += "• Evaluasi proses pengiriman dan koordinasi ekspedisi\n"
        if any("cs" in i["issue"].lower() or "service" in i["issue"].lower() for i in data.top_issues):
            md += "• Tingkatkan kapasitas dan response time CS\n"
        if any("quality" in i["issue"].lower() or "produk" in i["issue"].lower() for i in data.top_issues):
            md += "• Review quality control produk\n"
        
        return {
            "analysis_markdown": md,
            "suggested_response": self._generate_default_response(data.brand_name)
        }
    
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
    api_key: Optional[str] = None
) -> Dict:
    """
    Convenience function untuk mendapatkan PR recommendations.
    
    Args:
        brand_name: Nama brand
        summary: {"positive": N, "negative": N, "neutral": N, "total_comments": N}
        negative_comments: List of negative comment dicts
        api_key: OpenAI API key (optional)
    
    Returns:
        {
            "analysis_markdown": "...",
            "suggested_response": "..."
        }
    """
    # Group by issue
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
        sample_comments=negative_comments[:10]
    )
    
    consultant = PRConsultant(api_key=api_key)
    return consultant.generate_analysis(data)


if __name__ == "__main__":
    # Test
    result = get_pr_recommendations(
        brand_name="Test Brand",
        summary={"total_comments": 100, "positive": 60, "negative": 30, "neutral": 10},
        negative_comments=[
            {"text": "Pengiriman lama", "issue_label": "Delivery Complaints", "sentiment": "negative"},
            {"text": "CS tidak responsif", "issue_label": "CS Response Issues", "sentiment": "negative"},
        ]
    )
    
    print("Analysis:")
    print(result["analysis_markdown"])
    print("\nSuggested Response:")
    print(result["suggested_response"])
