package com.sentra.mobile

import com.google.gson.Gson
import com.google.gson.JsonParser
import com.sentra.mobile.core.network.*
import org.junit.Assert.*
import org.junit.Test

/**
 * Verifies 1:1 JSON contract compatibility between FastAPI Backend v2.5.0
 * (ai/api.py, ai/pulse_engine.py, ai/assistant.py, ai/database.py) and Android Gson DTOs.
 */
class ApiModelsContractTest {

    private val gson = Gson()

    @Test
    fun parseBrandsListWrapperAndUpsertResponse() {
        val listJson = """
            {
              "brands": [
                {
                  "id": 1,
                  "brand_name": "Kopi Senja",
                  "industry": "Food & Beverage",
                  "location": "Malang, Indonesia",
                  "positioning": "Kopi lokal hangat",
                  "values": ["Kualitas", "Ramah"],
                  "platforms": [{"platform": "google", "url": "Kopi Senja Malang"}],
                  "default_engine": "hybrid",
                  "default_limit_per_platform": 30
                }
              ]
            }
        """.trimIndent()

        val parsed = gson.fromJson(listJson, BrandsListResponse::class.java)
        assertEquals(1, parsed.brands?.size)
        assertEquals("Kopi Senja", parsed.brands?.first()?.safeName())
        assertEquals("Malang, Indonesia", parsed.brands?.first()?.safeLocation())

        val mutationJson = """{"status": "ok", "brand": {"id": 1, "brand_name": "Kopi Senja", "location": "Malang"}}"""
        val mutated = gson.fromJson(mutationJson, BrandMutationResponse::class.java)
        assertEquals("ok", mutated.status)
        assertEquals("Kopi Senja", mutated.brand?.safeName())
    }

    @Test
    fun parseAuthMeWrapper() {
        val json = """
            {
              "status": "ok",
              "user": {
                "id": 7,
                "name": "Budi Santoso",
                "email": "budi@umkm.id",
                "created_at": "2026-12-09T10:00:00"
              }
            }
        """.trimIndent()
        val parsed = gson.fromJson(json, AuthMeResponse::class.java)
        assertEquals("ok", parsed.status)
        assertEquals("7", parsed.user?.id)
        assertEquals("Budi Santoso", parsed.user?.name)
    }

    @Test
    fun parsePulseHomeWithRealDataAndHighlightsObjects() {
        val json = """
            {
              "has_data": true,
              "run_id": 12,
              "brand": {"id": 1, "brand_name": "Kopi Senja", "industry": "Food & Beverage", "location": "Malang"},
              "last_analyzed": "2026-12-09T09:20:10",
              "engine_used": "hybrid",
              "health": {"score": 78, "delta": 5, "status": "Improving", "summary": "Sentimen membaik (+5 poin)."},
              "sentiment": {"total_comments": 25, "positive": 15, "neutral": 5, "negative": 5, "positive_pct": 60, "neutral_pct": 20, "negative_pct": 20, "alert_level": "Medium"},
              "needs_attention": {"crisis_id": "3", "issue": "Service & CS Issues", "platform": "Instagram", "mentions": 3, "severity": "High", "trend_label": "Baru terdeteksi", "delta_pct": null, "summary": "Service & CS Issues muncul pada 3 komentar."},
              "highlights": [
                {"type": "positive", "text": "60% pelanggan memberikan respons positif."},
                {"type": "attention", "text": "Aspek Service & CS Issues paling banyak dikeluhkan."}
              ],
              "recommended_action": {
                "type": "existing_plan",
                "plan_id": 4,
                "title": "Perbaikan SOP Kasir",
                "related_issue": "Service & CS Issues",
                "progress_pct": 50,
                "cta_label": "Lanjutkan Action Plan"
              },
              "improvement_banner": {
                "plan_id": 4,
                "plan_title": "Perbaikan SOP Kasir",
                "before_mentions": 6,
                "after_mentions": 3,
                "direction": "improved",
                "summary": "Keluhan turun dari 6 menjadi 3 mentions."
              },
              "recent_feedback": [
                {"id": "c1", "platform": "Instagram", "user": "@andi", "text": "Kopinya enak", "sentiment": "Positive", "confidence": 0.91, "issue_label": null, "source_url": "https://instagram.com/p/1", "relative_time": "1h ago"}
              ],
              "active_action_plans_count": 1
            }
        """.trimIndent()

        val parsed = gson.fromJson(json, PulseHomeResponse::class.java)
        assertTrue(parsed.hasData)
        assertEquals(78, parsed.health?.score)
        assertEquals(5, parsed.health?.delta)
        assertEquals(60, parsed.sentiment?.resolvedPositivePct())
        assertEquals("3", parsed.needsAttention?.crisisId)
        assertNull(parsed.needsAttention?.deltaPct)
        assertEquals(2, parsed.highlights?.size)
        assertEquals("positive", parsed.highlights?.first()?.type)
        assertEquals("existing_plan", parsed.recommendedAction?.type)
        assertEquals(4, parsed.recommendedAction?.planId)
        assertEquals("improved", parsed.improvementBanner?.direction)
        assertEquals(1, parsed.recentFeedback?.size)
    }

    @Test
    fun parsePulseInsightsAndRunDrilldownWithNestedObjects() {
        val insightsJson = """
            {
              "brand_name": "Kopi Senja",
              "period_days": 30,
              "total_runs": 2,
              "latest_summary": {"total_comments": 25, "positive": 15, "neutral": 5, "negative": 5, "positive_pct": 60, "neutral_pct": 20, "negative_pct": 20, "health_score": 78, "alert_level": "Medium", "created_at": "2026-12-09T09:20:10"},
              "comparison": {"positive_before_pct": 50, "positive_after_pct": 60, "positive_delta_pp": 10, "negative_before_pct": 30, "negative_after_pct": 20, "negative_delta_pp": -10, "health_before": 68, "health_after": 78, "health_delta": 10},
              "trend_points": [{"run_id": 12, "date": "2026-12-09T09:20:10", "health_score": 78, "positive_pct": 60, "neutral_pct": 20, "negative_pct": 20, "total_comments": 25, "alert_level": "Medium"}],
              "top_topics": [{"topic": "Service & CS Issues", "mentions": 3}],
              "platform_breakdown": {"instagram": {"total_comments": 10, "positive": 6, "neutral": 1, "negative": 3, "positive_ratio": 0.6, "neutral_ratio": 0.1, "negative_ratio": 0.3}}
            }
        """.trimIndent()
        val insights = gson.fromJson(insightsJson, PulseInsightsResponse::class.java)
        assertEquals(30, insights.periodDays)
        assertEquals(10, insights.comparison?.positiveDeltaPp)
        assertEquals("09/12", insights.trendPoints?.first()?.shortDateLabel())
        assertEquals(3, insights.topTopics?.first()?.mentions)

        val drilldownJson = """
            {
              "run_id": 12,
              "meta": {"brand": "Kopi Senja", "last_updated": "2026-12-09T09:20:10", "health_score": 78},
              "summary": {"total_comments": 25, "positive": 15, "neutral": 5, "negative": 5, "positive_ratio": 0.6, "neutral_ratio": 0.2, "negative_ratio": 0.2},
              "negative_feedback": [{"id": "n1", "platform": "Instagram", "user": "@u1", "text": "Antri lama", "sentiment": "Negative", "confidence": 0.88}],
              "top_issues": [{"id": "3", "issue": "Delivery & Wait Time Issues", "mentions": 3, "severity": "High"}],
              "ai_summary": {"analysis_markdown": "### Ringkasan\nAntrean panjang.", "suggested_response": "Mohon maaf Kak"}
            }
        """.trimIndent()
        val drill = gson.fromJson(drilldownJson, RunDrilldownResponse::class.java)
        assertEquals(12, drill.runId)
        assertEquals("Delivery & Wait Time Issues", drill.topIssues?.first()?.issue)
        assertTrue(drill.aiSummary?.analysisMarkdown?.contains("Antrean panjang") == true)
        assertEquals(1, drill.negativeFeedback?.size)
    }

    @Test
    fun parseActionPlansGenerateAndChecklistTextField() {
        val genReqJson = gson.toJson(GenerateActionPlanRequest("Kopi Senja", "Service & CS Issues", 3, true))
        val genReqObj = JsonParser.parseString(genReqJson).asJsonObject
        assertEquals("Service & CS Issues", genReqObj.get("issue").asString)
        assertEquals(3, genReqObj.get("crisis_id").asInt)
        assertTrue(genReqObj.get("auto_save").asBoolean)
        assertFalse(genReqObj.has("issue_label"))

        val genRespJson = """
            {
              "status": "ok",
              "draft": {"title": "Perbaikan: Service & CS Issues", "priority": "High", "items": ["Briefing tim"]},
              "saved_action_plan": {
                "id": 9,
                "brand_name": "Kopi Senja",
                "title": "Perbaikan: Service & CS Issues",
                "related_issue": "Service & CS Issues",
                "priority": "High",
                "status": "Active",
                "total_items": 2,
                "completed_items": 1,
                "progress_pct": 50,
                "items": [
                  {"id": 101, "text": "Tinjau SOP keramahan kasir", "is_completed": true},
                  {"id": 102, "text": "Buat template balasan cepat", "is_completed": false}
                ],
                "impact": {
                  "before_mentions": 5,
                  "after_mentions": 2,
                  "before_negative_pct": 30.0,
                  "after_negative_pct": 15.0,
                  "direction": "improved",
                  "summary": "Keluhan turun dari 5 menjadi 2 mentions."
                }
              }
            }
        """.trimIndent()

        val resp = gson.fromJson(genRespJson, ActionPlanGenerateResponse::class.java)
        val plan = resp.savedActionPlan
        assertNotNull(plan)
        assertEquals(9, plan?.id)
        assertEquals("Tinjau SOP keramahan kasir", plan?.items?.first()?.text)
        assertEquals("improved", plan?.impact?.direction)
    }

    @Test
    fun parseAssistantChatSuggestedActionPlan() {
        val json = """
            {
              "conversation_id": "conv_abc123",
              "brand_name": "Kopi Senja",
              "answer": "Keluhan utama minggu ini adalah waktu tunggu.",
              "evidence": ["Delivery & Wait Time Issues: 4 mentions"],
              "recommendations": ["Tambah staf jam makan siang"],
              "suggested_follow_ups": ["Buatkan template balasan"],
              "suggested_action_plan": {
                "title": "Percepatan Jam Sibuk",
                "related_issue": "Delivery & Wait Time Issues",
                "priority": "High",
                "items": ["Audit waktu tunggu", "Tambah barista shift siang"]
              },
              "source": "llm",
              "model": "vikey/plan"
            }
        """.trimIndent()

        val resp = gson.fromJson(json, AssistantChatResponse::class.java)
        assertEquals("conv_abc123", resp.conversationId)
        assertEquals("Percepatan Jam Sibuk", resp.suggestedActionPlan?.title)
        assertEquals(2, resp.suggestedActionPlan?.items?.size)
    }
}
