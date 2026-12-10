package com.sentra.mobile.core.network

import retrofit2.Response
import retrofit2.http.*

interface SentraApiService {

    // 1. System & Health
    @GET("health")
    suspend fun getHealth(): Response<HealthResponse>

    // 2. Authentication (v2.5.0)
    @POST("auth/signup")
    suspend fun signUp(@Body body: AuthSignUpRequest): Response<AuthResponse>

    @POST("auth/login")
    suspend fun login(@Body body: AuthLoginRequest): Response<AuthResponse>

    @GET("auth/me")
    suspend fun getMe(): Response<AuthMeResponse>

    // 3. Business Profiles CRUD (/brands)
    @GET("brands")
    suspend fun getBrands(): Response<BrandsListResponse>

    @GET("brands/{brand_name}")
    suspend fun getBrand(@Path("brand_name") brandName: String): Response<BrandProfileDto>

    @POST("brands")
    suspend fun createOrUpsertBrand(@Body body: BrandProfileRequest): Response<BrandMutationResponse>

    @PUT("brands/{brand_name}")
    suspend fun updateBrand(
        @Path("brand_name") brandName: String,
        @Body body: BrandProfileUpdateRequest
    ): Response<BrandMutationResponse>

    @DELETE("brands/{brand_name}")
    suspend fun deleteBrand(@Path("brand_name") brandName: String): Response<BrandDeleteResponse>

    // 4. Asynchronous Analysis Jobs & History Snapshot
    @POST("analyze/jobs")
    suspend fun startAnalyzeJob(@Body body: AnalyzeJobRequest): Response<AnalyzeJobResponse>

    @GET("analyze/jobs/{job_id}")
    suspend fun getAnalyzeJob(@Path("job_id") jobId: String): Response<AnalyzeJobResponse>

    @GET("analyze/jobs")
    suspend fun listAnalyzeJobs(
        @Query("brand_name") brandName: String? = null,
        @Query("limit") limit: Int = 10
    ): Response<AnalyzeJobsListResponse>

    @GET("history/latest")
    suspend fun getLatestSnapshot(
        @Query("brand_name") brandName: String,
        @Query("run_id") runId: Int? = null
    ): Response<AnalyzeSnapshotPayload>

    // 5. SENTRA Pulse Core (Home, Issues, Insights)
    @GET("pulse/home")
    suspend fun getPulseHome(
        @Query("brand_name") brandName: String
    ): Response<PulseHomeResponse>

    @GET("pulse/issues")
    suspend fun getPulseIssues(
        @Query("brand_name") brandName: String,
        @Query("severity") severity: String? = null,
        @Query("status") status: String? = null
    ): Response<PulseIssuesResponse>

    @GET("pulse/issues/{crisis_id}")
    suspend fun getIssueDetail(
        @Path("crisis_id") crisisId: Int
    ): Response<IssueDetailResponse>

    @PATCH("history/crises/{crisis_id}")
    suspend fun updateCrisisStatus(
        @Path("crisis_id") crisisId: Int,
        @Body body: UpdateCrisisStatusRequest
    ): Response<UpdateCrisisStatusResponse>

    @GET("pulse/insights")
    suspend fun getPulseInsights(
        @Query("brand_name") brandName: String,
        @Query("days") days: Int = 30
    ): Response<PulseInsightsResponse>

    @GET("pulse/insights/run/{run_id}")
    suspend fun getRunDrilldown(
        @Path("run_id") runId: Int
    ): Response<RunDrilldownResponse>

    // 6. AI Business Assistant & Customer Reply Generator
    @POST("assistant/chat")
    suspend fun chatWithAssistant(
        @Body body: AssistantChatRequest
    ): Response<AssistantChatResponse>

    @GET("assistant/conversations")
    suspend fun listConversations(
        @Query("brand_name") brandName: String? = null,
        @Query("limit") limit: Int = 20
    ): Response<ConversationsListResponse>

    @GET("assistant/conversations/{conversation_id}")
    suspend fun getConversation(
        @Path("conversation_id") conversationId: String,
        @Query("limit") limit: Int = 50
    ): Response<ConversationMessagesResponse>

    @DELETE("assistant/conversations/{conversation_id}")
    suspend fun deleteConversation(
        @Path("conversation_id") conversationId: String
    ): Response<DeleteConversationResponse>

    @POST("assistant/reply")
    suspend fun generateReply(
        @Body body: AssistantReplyRequest
    ): Response<AssistantReplyResponse>

    // 7. Action Plans & Checklist Tracker (Closed-Loop Retention)
    @GET("action-plans")
    suspend fun getActionPlans(
        @Query("brand_name") brandName: String,
        @Query("status") status: String? = null
    ): Response<ActionPlansResponse>

    @POST("action-plans")
    suspend fun createActionPlan(
        @Body body: CreateActionPlanRequest
    ): Response<ActionPlanMutationResponse>

    @POST("action-plans/generate")
    suspend fun generateActionPlan(
        @Body body: GenerateActionPlanRequest
    ): Response<ActionPlanGenerateResponse>

    @PATCH("action-plans/{plan_id}")
    suspend fun updateActionPlan(
        @Path("plan_id") planId: Int,
        @Body body: UpdateActionPlanRequest
    ): Response<ActionPlanMutationResponse>

    @PATCH("action-plans/{plan_id}/items/{item_id}")
    suspend fun toggleActionItem(
        @Path("plan_id") planId: Int,
        @Path("item_id") itemId: Int,
        @Body body: ToggleActionItemRequest
    ): Response<ActionPlanMutationResponse>

    @DELETE("action-plans/{plan_id}")
    suspend fun deleteActionPlan(
        @Path("plan_id") planId: Int
    ): Response<ActionPlanDeleteResponse>

    // 8. Alerts, Instagram Session & Quick Sentiment Check
    @GET("alerts/config")
    suspend fun getAlertConfig(
        @Query("brand_name") brandName: String
    ): Response<AlertConfigDto>

    @PUT("alerts/config")
    suspend fun updateAlertConfig(
        @Body body: AlertConfigDto
    ): Response<AlertConfigMutationResponse>

    @GET("alerts/logs")
    suspend fun getAlertLogs(
        @Query("brand_name") brandName: String,
        @Query("limit") limit: Int = 30
    ): Response<AlertLogsResponse>

    @POST("alerts/test")
    suspend fun sendTestAlert(
        @Body body: AlertTestRequest
    ): Response<AlertTestResponse>

    @GET("config/instagram")
    suspend fun getInstagramConfig(): Response<InstagramConfigResponse>

    @POST("config/instagram")
    suspend fun updateInstagramConfig(
        @Body body: InstagramConfigRequest
    ): Response<InstagramConfigResponse>

    @POST("predict_sentiment")
    suspend fun predictSentiment(
        @Body body: QuickPredictRequest
    ): Response<QuickPredictResponse>
}
