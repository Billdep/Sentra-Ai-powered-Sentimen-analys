package com.sentra.mobile.core.network

import com.google.gson.annotations.SerializedName

// ============================================================================
// 1. SYSTEM & HEALTH (GET /health)
// ============================================================================

data class InstagramRateLimitDto(
    @SerializedName("min_delay_sec") val minDelaySec: Double = 2.5,
    @SerializedName("max_delay_sec") val maxDelaySec: Double = 5.5,
    @SerializedName("max_req_per_min") val maxReqPerMin: Int = 10
)

data class HealthResponse(
    val status: String = "unknown",
    val version: String? = null,
    @SerializedName("model_loaded") val modelLoaded: Boolean = false,
    @SerializedName("indobert_available") val indobertAvailable: Boolean = false,
    @SerializedName("available_engines") val availableEngines: List<String>? = null,
    @SerializedName("db_ready") val dbReady: Boolean = false,
    @SerializedName("pulse_enabled") val pulseEnabled: Boolean = false,
    @SerializedName("action_tracker_enabled") val actionTrackerEnabled: Boolean = false,
    @SerializedName("async_jobs_enabled") val asyncJobsEnabled: Boolean = false,
    @SerializedName("assistant_enabled") val assistantEnabled: Boolean = false,
    @SerializedName("llm_configured") val llmConfigured: Boolean = false,
    @SerializedName("llm_model") val llmModel: String? = null,
    @SerializedName("llm_base_url") val llmBaseUrl: String? = null,
    @SerializedName("instagram_session_configured") val instagramSessionConfigured: Boolean = false,
    @SerializedName("instagram_csrf_configured") val instagramCsrfConfigured: Boolean = false,
    @SerializedName("instagram_rate_limit") val instagramRateLimit: InstagramRateLimitDto? = null,
    val timestamp: String? = null
) {
    fun safeEngines(): List<String> = availableEngines?.filter { it.isNotBlank() }.orEmpty()
        .ifEmpty { listOf("hybrid", "svm") }
}

// ============================================================================
// 2. AUTHENTICATION (POST /auth/signup, POST /auth/login, GET /auth/me)
// ============================================================================

data class AuthLoginRequest(
    val email: String,
    val password: String
)

data class AuthSignUpRequest(
    val name: String,
    val email: String,
    val password: String
)

data class UserProfileDto(
    val id: String? = null,
    val name: String? = null,
    val email: String? = null,
    @SerializedName("created_at") val createdAt: String? = null
)

data class AuthResponse(
    val status: String? = null,
    @SerializedName("access_token") val accessToken: String? = null,
    @SerializedName("token_type") val tokenType: String? = null,
    @SerializedName("expires_at") val expiresAt: String? = null,
    val user: UserProfileDto? = null
)

data class AuthMeResponse(
    val status: String? = null,
    val user: UserProfileDto? = null
)

// ============================================================================
// 3. BUSINESS PROFILES CRUD (/brands)
// ============================================================================

data class PlatformSourceDto(
    val platform: String = "", // "google" | "instagram" | "youtube" | "twitter"
    val url: String = ""
)

data class BrandProfileRequest(
    @SerializedName("brand_name") val brandName: String,
    val industry: String = "",
    val location: String = "",
    val positioning: String = "",
    val values: List<String> = emptyList(),
    val platforms: List<PlatformSourceDto> = emptyList(),
    @SerializedName("default_engine") val defaultEngine: String = "hybrid",
    @SerializedName("default_limit_per_platform") val defaultLimitPerPlatform: Int = 100
)

data class BrandProfileUpdateRequest(
    val industry: String? = null,
    val location: String? = null,
    val positioning: String? = null,
    val values: List<String>? = null,
    val platforms: List<PlatformSourceDto>? = null,
    @SerializedName("default_engine") val defaultEngine: String? = null,
    @SerializedName("default_limit_per_platform") val defaultLimitPerPlatform: Int? = null
)

data class BrandProfileDto(
    val id: Int? = null,
    @SerializedName("brand_name") val brandName: String? = null,
    val industry: String? = null,
    val location: String? = null,
    val positioning: String? = null,
    val values: List<String>? = null,
    val platforms: List<PlatformSourceDto>? = null,
    @SerializedName("default_engine") val defaultEngine: String? = null,
    @SerializedName("default_limit_per_platform") val defaultLimitPerPlatform: Int? = null,
    @SerializedName("created_at") val createdAt: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null
) {
    fun safeName(): String = brandName.orEmpty()
    fun safeIndustry(): String = industry.orEmpty()
    fun safeLocation(): String = location.orEmpty()
    fun safePlatforms(): List<PlatformSourceDto> = platforms.orEmpty()
}

data class BrandsListResponse(
    val brands: List<BrandProfileDto>? = null
)

data class BrandMutationResponse(
    val status: String? = null,
    val brand: BrandProfileDto? = null
)

data class BrandDeleteResponse(
    val status: String? = null,
    val deleted: String? = null
)

// ============================================================================
// 4. ASYNC ANALYSIS JOBS & SNAPSHOT (/analyze/jobs, /history/latest)
// ============================================================================

data class AnalyzeJobRequest(
    @SerializedName("brand_name") val brandName: String,
    val platforms: List<PlatformSourceDto> = emptyList(),
    @SerializedName("limit_per_platform") val limitPerPlatform: Int = 100,
    val engine: String = "hybrid"
)

data class PlatformStatusDto(
    val platform: String? = null,
    val url: String? = null,
    val status: String? = null, // "ok" | "empty" | "error" | "unsupported"
    val count: Int = 0,
    val message: String? = null
)

data class AiSummaryDto(
    @SerializedName("analysis_markdown") val analysisMarkdown: String? = null,
    @SerializedName("suggested_response") val suggestedResponse: String? = null
)

data class AnalyzeMetaDto(
    val brand: String? = null,
    val platforms: List<String>? = null,
    @SerializedName("since_hours") val sinceHours: Int? = null,
    @SerializedName("last_updated") val lastUpdated: String? = null,
    @SerializedName("alert_level") val alertLevel: String? = null,
    val engine: String? = null,
    @SerializedName("health_score") val healthScore: Int? = null
)

data class AnalyzeSnapshotPayload(
    @SerializedName("run_id") val runId: Int? = null,
    val meta: AnalyzeMetaDto? = null,
    val summary: SentimentSummaryDto? = null,
    @SerializedName("ai_summary") val aiSummary: AiSummaryDto? = null,
    @SerializedName("crisis_history") val crisisHistory: List<CrisisEventDto>? = null,
    @SerializedName("platform_status") val platformStatus: List<PlatformStatusDto>? = null,
    @SerializedName("platform_breakdown") val platformBreakdown: Map<String, PlatformBreakdownDto>? = null,
    @SerializedName("analyzed_comments") val analyzedComments: List<FeedbackCommentDto>? = null
)

data class AnalyzeJobResponse(
    @SerializedName("job_id") val jobId: String? = null,
    @SerializedName("brand_name") val brandName: String? = null,
    val status: String? = null, // queued | running | completed | failed
    val stage: String? = null,  // queued | connecting | collecting_feedback | analyzing_sentiment | generating_insights | completed | failed
    @SerializedName("progress_pct") val progressPct: Int = 0,
    val message: String? = null,
    @SerializedName("poll_url") val pollUrl: String? = null,
    @SerializedName("run_id") val runId: Int? = null,
    val result: AnalyzeSnapshotPayload? = null,
    val error: String? = null,
    @SerializedName("created_at") val createdAt: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null
)

data class AnalyzeJobsListResponse(
    val jobs: List<AnalyzeJobResponse>? = null
)

// ============================================================================
// 5. PULSE HOME (GET /pulse/home)
// ============================================================================

data class PulseHomeResponse(
    @SerializedName("has_data") val hasData: Boolean = false,
    @SerializedName("run_id") val runId: Int? = null,
    val brand: BrandProfileDto? = null,
    @SerializedName("last_analyzed") val lastAnalyzed: String? = null,
    @SerializedName("engine_used") val engineUsed: String? = null,
    val health: HealthSummaryDto? = null,
    val sentiment: SentimentSummaryDto? = null,
    @SerializedName("needs_attention") val needsAttention: NeedsAttentionDto? = null,
    val highlights: List<HighlightItemDto>? = null,
    @SerializedName("recommended_action") val recommendedAction: RecommendedActionDto? = null,
    @SerializedName("improvement_banner") val improvementBanner: ImprovementBannerDto? = null,
    @SerializedName("platform_status") val platformStatus: List<PlatformStatusDto>? = null,
    @SerializedName("platform_breakdown") val platformBreakdown: Map<String, PlatformBreakdownDto>? = null,
    @SerializedName("recent_feedback") val recentFeedback: List<FeedbackCommentDto>? = null,
    @SerializedName("ai_summary") val aiSummary: AiSummaryDto? = null,
    @SerializedName("active_action_plans_count") val activeActionPlansCount: Int = 0
)

data class HealthSummaryDto(
    val score: Int = 0,
    val delta: Int? = null,
    val status: String? = null, // "Baseline" | "Improving" | "Stable" | "Declining"
    val summary: String? = null
)

data class SentimentSummaryDto(
    @SerializedName("total_comments") val totalComments: Int = 0,
    val positive: Int = 0,
    val neutral: Int = 0,
    val negative: Int = 0,
    @SerializedName("positive_pct") val positivePct: Int? = null,
    @SerializedName("neutral_pct") val neutralPct: Int? = null,
    @SerializedName("negative_pct") val negativePct: Int? = null,
    @SerializedName("positive_ratio") val positiveRatio: Double? = null,
    @SerializedName("neutral_ratio") val neutralRatio: Double? = null,
    @SerializedName("negative_ratio") val negativeRatio: Double? = null,
    @SerializedName("alert_level") val alertLevel: String? = null
) {
    fun resolvedPositivePct(): Int = positivePct
        ?: positiveRatio?.let { (it * 100).toInt() }
        ?: if (totalComments > 0) (positive * 100) / totalComments else 0

    fun resolvedNeutralPct(): Int = neutralPct
        ?: neutralRatio?.let { (it * 100).toInt() }
        ?: if (totalComments > 0) (neutral * 100) / totalComments else 0

    fun resolvedNegativePct(): Int = negativePct
        ?: negativeRatio?.let { (it * 100).toInt() }
        ?: if (totalComments > 0) (negative * 100) / totalComments else 0
}

data class NeedsAttentionDto(
    @SerializedName("crisis_id") val crisisId: String? = null,
    val issue: String? = null,
    val platform: String? = null,
    val mentions: Int = 0,
    val severity: String? = null,
    @SerializedName("trend_label") val trendLabel: String? = null,
    @SerializedName("delta_pct") val deltaPct: Int? = null,
    val summary: String? = null
)

data class HighlightItemDto(
    val type: String? = null, // "positive" | "attention"
    val text: String? = null
)

data class RecommendedActionDto(
    val type: String? = null, // "existing_plan" | "suggested_action" | "maintain"
    @SerializedName("plan_id") val planId: Int? = null,
    @SerializedName("crisis_id") val crisisId: String? = null,
    val title: String? = null,
    @SerializedName("related_issue") val relatedIssue: String? = null,
    @SerializedName("progress_pct") val progressPct: Int? = null,
    @SerializedName("cta_label") val ctaLabel: String? = null
)

data class ImprovementBannerDto(
    @SerializedName("plan_id") val planId: Int? = null,
    @SerializedName("plan_title") val planTitle: String? = null,
    @SerializedName("related_issue") val relatedIssue: String? = null,
    @SerializedName("latest_run_id") val latestRunId: Int? = null,
    @SerializedName("before_mentions") val beforeMentions: Int = 0,
    @SerializedName("after_mentions") val afterMentions: Int = 0,
    @SerializedName("mention_delta_pct") val mentionDeltaPct: Int? = null,
    @SerializedName("before_negative_pct") val beforeNegativePct: Double = 0.0,
    @SerializedName("after_negative_pct") val afterNegativePct: Double = 0.0,
    val direction: String? = null, // "improved" | "worsened" | "stable"
    val summary: String? = null,
    val note: String? = null
)

data class FeedbackCommentDto(
    val id: String? = null,
    val platform: String? = null,
    val user: String? = null,
    val text: String? = null,
    val sentiment: String? = null, // "Positive" | "Neutral" | "Negative"
    val confidence: Double? = null,
    @SerializedName("issue_label") val issueLabel: String? = null,
    @SerializedName("source_url") val sourceUrl: String? = null,
    @SerializedName("relative_time") val relativeTime: String? = null
)

// ============================================================================
// 6. ISSUE RADAR & DETAIL (/pulse/issues, /history/crises)
// ============================================================================

data class PulseIssuesResponse(
    @SerializedName("brand_name") val brandName: String? = null,
    @SerializedName("has_comparison") val hasComparison: Boolean = false,
    @SerializedName("total_issues") val totalIssues: Int = 0,
    val issues: List<IssueItemDto>? = null
)

data class IssueItemDto(
    val id: String? = null,
    val issue: String? = null,
    val platform: String? = null,
    val mentions: Int = 0,
    @SerializedName("previous_mentions") val previousMentions: Int? = null,
    val severity: String? = null, // "High" | "Medium" | "Low"
    val status: String? = null,   // "Monitoring" | "In Progress" | "Resolved"
    val date: String? = null,
    val resolution: String? = null,
    @SerializedName("source_url") val sourceUrl: String? = null,
    @SerializedName("evidence_count") val evidenceCount: Int = 0,
    @SerializedName("linked_plan_ids") val linkedPlanIds: List<Int>? = null,
    @SerializedName("delta_pct") val deltaPct: Int? = null,
    @SerializedName("trend_direction") val trendDirection: String? = null, // "up" | "down" | "stable" | "new" | "baseline"
    @SerializedName("trend_label") val trendLabel: String? = null
)

data class IssueDetailResponse(
    val id: String? = null,
    @SerializedName("run_id") val runId: Int? = null,
    @SerializedName("brand_name") val brandName: String? = null,
    val issue: String? = null,
    val platform: String? = null,
    val mentions: Int = 0,
    @SerializedName("previous_mentions") val previousMentions: Int? = null,
    val severity: String? = null,
    val status: String? = null,
    val date: String? = null,
    val resolution: String? = null,
    @SerializedName("source_url") val sourceUrl: String? = null,
    @SerializedName("delta_pct") val deltaPct: Int? = null,
    @SerializedName("trend_direction") val trendDirection: String? = null,
    @SerializedName("trend_label") val trendLabel: String? = null,
    @SerializedName("why_this_matters") val whyThisMatters: String? = null,
    val evidence: List<FeedbackCommentDto>? = null,
    @SerializedName("ai_recommendations") val aiRecommendations: List<String>? = null,
    @SerializedName("linked_action_plans") val linkedActionPlans: List<ActionPlanDto>? = null
)

data class CrisisEventDto(
    val id: String? = null,
    val issue: String? = null,
    val platform: String? = null,
    val mentions: Int = 0,
    val severity: String? = null,
    val status: String? = null,
    val date: String? = null,
    val resolution: String? = null,
    @SerializedName("source_url") val sourceUrl: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null
)

data class UpdateCrisisStatusRequest(
    val status: String, // "Monitoring" | "In Progress" | "Resolved"
    val resolution: String? = null
)

data class UpdateCrisisStatusResponse(
    val status: String? = null,
    val crisis: CrisisEventDto? = null
)

// ============================================================================
// 7. CLICKABLE INSIGHTS (/pulse/insights, /pulse/insights/run/{run_id})
// ============================================================================

data class PulseInsightsResponse(
    @SerializedName("brand_name") val brandName: String? = null,
    @SerializedName("period_days") val periodDays: Int = 30,
    @SerializedName("total_runs") val totalRuns: Int = 0,
    @SerializedName("latest_summary") val latestSummary: InsightsLatestSummaryDto? = null,
    val comparison: PeriodComparisonDto? = null,
    @SerializedName("trend_points") val trendPoints: List<TrendPointDto>? = null,
    @SerializedName("top_topics") val topTopics: List<TopicShareDto>? = null,
    @SerializedName("platform_breakdown") val platformBreakdown: Map<String, PlatformBreakdownDto>? = null
)

data class InsightsLatestSummaryDto(
    @SerializedName("total_comments") val totalComments: Int = 0,
    val positive: Int = 0,
    val neutral: Int = 0,
    val negative: Int = 0,
    @SerializedName("positive_pct") val positivePct: Int = 0,
    @SerializedName("neutral_pct") val neutralPct: Int = 0,
    @SerializedName("negative_pct") val negativePct: Int = 0,
    @SerializedName("health_score") val healthScore: Int = 0,
    @SerializedName("alert_level") val alertLevel: String? = null,
    @SerializedName("created_at") val createdAt: String? = null
)

data class PeriodComparisonDto(
    @SerializedName("positive_before_pct") val positiveBeforePct: Int = 0,
    @SerializedName("positive_after_pct") val positiveAfterPct: Int = 0,
    @SerializedName("positive_delta_pp") val positiveDeltaPp: Int = 0,
    @SerializedName("negative_before_pct") val negativeBeforePct: Int = 0,
    @SerializedName("negative_after_pct") val negativeAfterPct: Int = 0,
    @SerializedName("negative_delta_pp") val negativeDeltaPp: Int = 0,
    @SerializedName("health_before") val healthBefore: Int = 0,
    @SerializedName("health_after") val healthAfter: Int = 0,
    @SerializedName("health_delta") val healthDelta: Int = 0
)

data class TrendPointDto(
    @SerializedName("run_id") val runId: Int = 0,
    val date: String? = null,
    @SerializedName("health_score") val healthScore: Int = 0,
    @SerializedName("positive_pct") val positivePct: Int = 0,
    @SerializedName("neutral_pct") val neutralPct: Int = 0,
    @SerializedName("negative_pct") val negativePct: Int = 0,
    @SerializedName("total_comments") val totalComments: Int = 0,
    @SerializedName("alert_level") val alertLevel: String? = null
) {
    fun shortDateLabel(): String {
        val raw = date.orEmpty()
        if (raw.length >= 10 && raw[4] == '-' && raw[7] == '-') {
            // YYYY-MM-DD -> DD/MM
            return "${raw.substring(8, 10)}/${raw.substring(5, 7)}"
        }
        return raw.take(10).ifBlank { "#$runId" }
    }
}

data class TopicShareDto(
    val topic: String? = null,
    val mentions: Int = 0
)

data class PlatformBreakdownDto(
    @SerializedName("total_comments") val totalComments: Int = 0,
    val positive: Int = 0,
    val neutral: Int = 0,
    val negative: Int = 0,
    @SerializedName("positive_ratio") val positiveRatio: Double = 0.0,
    @SerializedName("neutral_ratio") val neutralRatio: Double = 0.0,
    @SerializedName("negative_ratio") val negativeRatio: Double = 0.0
)

data class RunDrilldownResponse(
    @SerializedName("run_id") val runId: Int = 0,
    val meta: AnalyzeMetaDto? = null,
    val summary: SentimentSummaryDto? = null,
    @SerializedName("platform_breakdown") val platformBreakdown: Map<String, PlatformBreakdownDto>? = null,
    @SerializedName("negative_feedback") val negativeFeedback: List<FeedbackCommentDto>? = null,
    @SerializedName("all_feedback") val allFeedback: List<FeedbackCommentDto>? = null,
    @SerializedName("top_issues") val topIssues: List<CrisisEventDto>? = null,
    @SerializedName("ai_summary") val aiSummary: AiSummaryDto? = null
)

// ============================================================================
// 8. AI BUSINESS ASSISTANT & REPLY GENERATOR (/assistant/*)
// ============================================================================

data class AssistantChatRequest(
    @SerializedName("brand_name") val brandName: String,
    val message: String,
    @SerializedName("conversation_id") val conversationId: String? = null,
    @SerializedName("context_run_id") val contextRunId: Int? = null,
    @SerializedName("entry_context") val entryContext: String = "general", // general | home | issue | trend | action_plan
    @SerializedName("focus_issue") val focusIssue: String? = null
)

data class SuggestedActionPlanDto(
    val title: String? = null,
    @SerializedName("related_issue") val relatedIssue: String? = null,
    val priority: String? = null,
    val items: List<String>? = null
)

data class AssistantChatResponse(
    @SerializedName("conversation_id") val conversationId: String? = null,
    @SerializedName("brand_name") val brandName: String? = null,
    val answer: String? = null,
    val evidence: List<String>? = null,
    val recommendations: List<String>? = null,
    @SerializedName("suggested_follow_ups") val suggestedFollowUps: List<String>? = null,
    @SerializedName("suggested_action_plan") val suggestedActionPlan: SuggestedActionPlanDto? = null,
    @SerializedName("source_run_id") val sourceRunId: Int? = null,
    @SerializedName("source_run_timestamp") val sourceRunTimestamp: String? = null,
    @SerializedName("is_ai_generated") val isAiGenerated: Boolean = true,
    val source: String? = null,
    val model: String? = null,
    val timestamp: String? = null
)

data class ConversationSummaryDto(
    val id: String? = null,
    @SerializedName("brand_name") val brandName: String? = null,
    val title: String? = null,
    @SerializedName("message_count") val messageCount: Int = 0,
    @SerializedName("created_at") val createdAt: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null
)

data class ConversationsListResponse(
    val conversations: List<ConversationSummaryDto>? = null
)

data class AssistantMessageMetadataDto(
    val evidence: List<String>? = null,
    val recommendations: List<String>? = null,
    @SerializedName("suggested_follow_ups") val suggestedFollowUps: List<String>? = null,
    @SerializedName("suggested_action_plan") val suggestedActionPlan: SuggestedActionPlanDto? = null,
    @SerializedName("source_run_id") val sourceRunId: Int? = null,
    val source: String? = null,
    val model: String? = null
)

data class ConversationMessageDto(
    val id: Int = 0,
    @SerializedName("conversation_id") val conversationId: String? = null,
    val role: String? = null, // "user" | "assistant"
    val content: String? = null,
    val metadata: AssistantMessageMetadataDto? = null,
    @SerializedName("created_at") val createdAt: String? = null
)

data class ConversationMessagesResponse(
    @SerializedName("conversation_id") val conversationId: String? = null,
    val messages: List<ConversationMessageDto>? = null
)

data class DeleteConversationResponse(
    val status: String? = null,
    val deleted: String? = null
)

data class AssistantReplyRequest(
    @SerializedName("brand_name") val brandName: String,
    @SerializedName("comment_text") val commentText: String,
    val platform: String = "",
    @SerializedName("issue_label") val issueLabel: String = "",
    val tone: String = "empathetic" // empathetic | formal | friendly | apologetic
)

data class AssistantReplyResponse(
    @SerializedName("brand_name") val brandName: String? = null,
    val reply: String? = null,
    val alternatives: List<String>? = null,
    val tone: String? = null,
    @SerializedName("is_ai_generated") val isAiGenerated: Boolean = true,
    val source: String? = null,
    val model: String? = null
)

// ============================================================================
// 9. ACTION TRACKER (/action-plans)
// ============================================================================

data class ActionPlansResponse(
    @SerializedName("brand_name") val brandName: String? = null,
    @SerializedName("action_plans") val actionPlans: List<ActionPlanDto>? = null
)

data class ActionPlanMutationResponse(
    val status: String? = null,
    @SerializedName("action_plan") val actionPlan: ActionPlanDto? = null
)

data class ActionPlanGenerateDraftDto(
    val title: String? = null,
    @SerializedName("related_issue") val relatedIssue: String? = null,
    @SerializedName("crisis_id") val crisisId: Int? = null,
    val priority: String? = null,
    val items: List<String>? = null,
    val source: String? = null,
    val model: String? = null
)

data class ActionPlanGenerateResponse(
    val status: String? = null,
    val draft: ActionPlanGenerateDraftDto? = null,
    @SerializedName("saved_action_plan") val savedActionPlan: ActionPlanDto? = null
)

data class ActionPlanDeleteResponse(
    val status: String? = null,
    val deleted: Int? = null
)

data class ActionPlanDto(
    val id: Int = 0,
    @SerializedName("brand_name") val brandName: String? = null,
    val title: String? = null,
    @SerializedName("related_issue") val relatedIssue: String? = null,
    @SerializedName("crisis_id") val crisisId: Int? = null,
    val priority: String? = null, // "High" | "Medium" | "Low"
    val status: String? = null,   // "Active" | "Completed"
    @SerializedName("baseline_run_id") val baselineRunId: Int? = null,
    @SerializedName("baseline_mentions") val baselineMentions: Int = 0,
    @SerializedName("baseline_negative_pct") val baselineNegativePct: Double = 0.0,
    val items: List<ActionPlanItemDto>? = null,
    @SerializedName("total_items") val totalItems: Int = 0,
    @SerializedName("completed_items") val completedItems: Int = 0,
    @SerializedName("progress_pct") val progressPct: Int = 0,
    @SerializedName("completed_at") val completedAt: String? = null,
    @SerializedName("created_at") val createdAt: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null,
    val impact: ActionImpactDto? = null
)

data class ActionPlanItemDto(
    val id: Int = 0,
    val text: String? = null,
    @SerializedName("is_completed") val isCompleted: Boolean = false,
    @SerializedName("completed_at") val completedAt: String? = null
)

data class ActionImpactDto(
    @SerializedName("latest_run_id") val latestRunId: Int? = null,
    @SerializedName("before_mentions") val beforeMentions: Int = 0,
    @SerializedName("after_mentions") val afterMentions: Int = 0,
    @SerializedName("mention_delta_pct") val mentionDeltaPct: Int? = null,
    @SerializedName("before_negative_pct") val beforeNegativePct: Double = 0.0,
    @SerializedName("after_negative_pct") val afterNegativePct: Double = 0.0,
    val direction: String? = null, // "improved" | "worsened" | "stable"
    val summary: String? = null,
    val note: String? = null
)

data class CreateActionPlanRequest(
    @SerializedName("brand_name") val brandName: String,
    val title: String,
    val items: List<String>,
    @SerializedName("related_issue") val relatedIssue: String = "",
    @SerializedName("crisis_id") val crisisId: Int? = null,
    val priority: String = "High"
)

data class GenerateActionPlanRequest(
    @SerializedName("brand_name") val brandName: String,
    val issue: String,
    @SerializedName("crisis_id") val crisisId: Int? = null,
    @SerializedName("auto_save") val autoSave: Boolean = true
)

data class UpdateActionPlanRequest(
    val title: String? = null,
    val priority: String? = null,
    val status: String? = null
)

data class ToggleActionItemRequest(
    @SerializedName("is_completed") val isCompleted: Boolean
)

// ============================================================================
// 10. ALERTS, INSTAGRAM CONFIG & QUICK PREDICT
// ============================================================================

data class AlertConfigDto(
    @SerializedName("brand_name") val brandName: String? = null,
    val enabled: Boolean = false,
    @SerializedName("negative_threshold_pct") val negativeThresholdPct: Double = 25.0,
    @SerializedName("webhook_url") val webhookUrl: String? = null,
    @SerializedName("email_to") val emailTo: String? = null,
    @SerializedName("updated_at") val updatedAt: String? = null
)

data class AlertConfigMutationResponse(
    val status: String? = null,
    val config: AlertConfigDto? = null
)

data class AlertTestRequest(
    @SerializedName("brand_name") val brandName: String
)

data class AlertDeliveryDto(
    val channel: String? = null,
    val status: String? = null,
    val message: String? = null
)

data class AlertTestResponse(
    val status: String? = null,
    val triggered: Boolean = false,
    @SerializedName("negative_pct") val negativePct: Double? = null,
    @SerializedName("threshold_pct") val thresholdPct: Double? = null,
    val reason: String? = null,
    val deliveries: List<AlertDeliveryDto>? = null
)

data class AlertLogsResponse(
    val logs: List<AlertLogDto>? = null
)

data class AlertLogDto(
    val id: Int = 0,
    @SerializedName("run_id") val runId: Int? = null,
    @SerializedName("brand_name") val brandName: String? = null,
    @SerializedName("alert_level") val alertLevel: String? = null,
    @SerializedName("negative_pct") val negativePct: Double = 0.0,
    val channel: String? = null,
    val status: String? = null,
    val message: String? = null,
    @SerializedName("created_at") val createdAt: String? = null
)

data class InstagramConfigRequest(
    @SerializedName("session_id") val sessionId: String? = null,
    @SerializedName("csrf_token") val csrfToken: String? = null,
    @SerializedName("min_delay_sec") val minDelaySec: Double? = null,
    @SerializedName("max_delay_sec") val maxDelaySec: Double? = null,
    @SerializedName("max_req_per_min") val maxReqPerMin: Int? = null
)

data class InstagramConfigResponse(
    val status: String? = null,
    @SerializedName("session_configured") val sessionConfigured: Boolean = false,
    @SerializedName("session_preview") val sessionPreview: String? = null,
    @SerializedName("csrf_configured") val csrfConfigured: Boolean = false,
    @SerializedName("csrf_preview") val csrfPreview: String? = null,
    @SerializedName("min_delay_sec") val minDelaySec: Double = 2.5,
    @SerializedName("max_delay_sec") val maxDelaySec: Double = 5.5,
    @SerializedName("max_req_per_min") val maxReqPerMin: Int = 10
)

data class QuickPredictRequest(
    val text: String,
    val engine: String = "hybrid"
)

data class QuickPredictResponse(
    @SerializedName("predicted_label") val predictedLabel: String? = null,
    @SerializedName("confidence_score") val confidenceScore: Double? = null,
    @SerializedName("processed_text") val processedText: String? = null,
    @SerializedName("original_text") val originalText: String? = null,
    @SerializedName("is_inquiry_filtered") val isInquiryFiltered: Boolean? = null,
    @SerializedName("engine_used") val engineUsed: String? = null
)

data class FastApiErrorResponse(
    val detail: Any? = null
)
