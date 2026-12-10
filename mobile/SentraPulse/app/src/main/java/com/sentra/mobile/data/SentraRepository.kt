package com.sentra.mobile.data

import com.google.gson.Gson
import com.sentra.mobile.core.network.*
import com.sentra.mobile.core.storage.SessionPreferences
import retrofit2.Response

sealed class ApiResult<out T> {
    data class Success<T>(val data: T) : ApiResult<T>()
    data class Error(
        val message: String,
        val httpCode: Int? = null,
        val isNetworkError: Boolean = false
    ) : ApiResult<Nothing>()
}

data class NotificationUiItem(
    val id: String,
    val section: String,
    val badge: String,
    val time: String,
    val title: String,
    val subtitle: String,
    val type: String, // "spike" | "integration" | "info"
    val ctaLabel: String? = null,
    val isRead: Boolean = false
)

class SentraRepository(
    private val client: RetrofitClient,
    val prefs: SessionPreferences
) {
    private val gson = Gson()

    private fun extractError(resp: Response<*>): String {
        val raw = runCatching { resp.errorBody()?.string() }.getOrNull().orEmpty()
        if (raw.isNotBlank()) {
            val parsed = runCatching { gson.fromJson(raw, FastApiErrorResponse::class.java) }.getOrNull()
            when (val detail = parsed?.detail) {
                is String -> if (detail.isNotBlank()) return detail
                is List<*> -> {
                    val first = detail.firstOrNull()
                    if (first is Map<*, *>) {
                        val msg = first["msg"]?.toString()
                        val loc = (first["loc"] as? List<*>)?.joinToString(".")
                        if (!msg.isNullOrBlank()) {
                            return if (!loc.isNullOrBlank()) "$loc: $msg" else msg
                        }
                    }
                }
            }
        }
        return when (resp.code()) {
            400 -> "Permintaan tidak valid (HTTP 400)."
            401 -> "Sesi tidak valid atau email/password salah (HTTP 401)."
            404 -> "Data tidak ditemukan di server (HTTP 404)."
            409 -> "Data sudah terdaftar (HTTP 409)."
            422 -> "Format input tidak sesuai validasi backend (HTTP 422)."
            503 -> "Model AI backend belum dimuat (HTTP 503). Pastikan train.py sudah dijalankan."
            else -> "Server mengembalikan error HTTP ${resp.code()}."
        }
    }

    private suspend fun <T> safeCall(block: suspend () -> Response<T>): ApiResult<T> = try {
        val resp = block()
        val body = resp.body()
        if (resp.isSuccessful && body != null) {
            ApiResult.Success(body)
        } else {
            ApiResult.Error(extractError(resp), httpCode = resp.code())
        }
    } catch (e: Exception) {
        ApiResult.Error(
            message = "Server AI tidak terjangkau (${e.localizedMessage ?: "Connection refused"}). Pastikan backend FastAPI berjalan di ${prefs.baseUrl}",
            isNetworkError = true
        )
    }

    // ---------- 1. Health & Auth ----------

    suspend fun checkHealth(): ApiResult<HealthResponse> =
        safeCall { client.api().getHealth() }

    suspend fun checkSessionMe(): ApiResult<UserProfileDto> =
        when (val res = safeCall { client.api().getMe() }) {
            is ApiResult.Success -> {
                val user = res.data.user
                if (user != null) {
                    prefs.userName = user.name.orEmpty()
                    prefs.userEmail = user.email.orEmpty()
                    prefs.isLoggedIn = true
                    prefs.isGuestMode = false
                    ApiResult.Success(user)
                } else {
                    ApiResult.Error("Profil pengguna kosong dari /auth/me.")
                }
            }
            is ApiResult.Error -> res
        }

    suspend fun login(email: String, password: String): ApiResult<AuthResponse> =
        when (val res = safeCall { client.api().login(AuthLoginRequest(email.trim(), password)) }) {
            is ApiResult.Success -> {
                val body = res.data
                prefs.accessToken = body.accessToken
                prefs.userEmail = body.user?.email ?: email.trim()
                prefs.userName = body.user?.name?.takeIf { it.isNotBlank() }
                    ?: email.trim().substringBefore("@").replaceFirstChar { it.uppercase() }
                prefs.isLoggedIn = true
                prefs.isGuestMode = false
                ApiResult.Success(body)
            }
            is ApiResult.Error -> res
        }

    suspend fun signUp(name: String, email: String, password: String): ApiResult<AuthResponse> =
        when (val res = safeCall { client.api().signUp(AuthSignUpRequest(name.trim(), email.trim(), password)) }) {
            is ApiResult.Success -> {
                val body = res.data
                prefs.accessToken = body.accessToken
                prefs.userName = body.user?.name ?: name.trim()
                prefs.userEmail = body.user?.email ?: email.trim()
                prefs.isLoggedIn = true
                prefs.isGuestMode = false
                ApiResult.Success(body)
            }
            is ApiResult.Error -> res
        }

    // ---------- 2. Business Profiles CRUD (/brands) ----------

    suspend fun listBrands(): ApiResult<List<BrandProfileDto>> =
        when (val res = safeCall { client.api().getBrands() }) {
            is ApiResult.Success -> ApiResult.Success(res.data.brands.orEmpty())
            is ApiResult.Error -> res
        }

    suspend fun getBrand(brandName: String): ApiResult<BrandProfileDto> =
        safeCall { client.api().getBrand(brandName) }

    suspend fun saveBrandProfile(request: BrandProfileRequest): ApiResult<BrandProfileDto> =
        when (val res = safeCall { client.api().createOrUpsertBrand(request) }) {
            is ApiResult.Success -> {
                val saved = res.data.brand ?: BrandProfileDto(
                    brandName = request.brandName,
                    industry = request.industry,
                    location = request.location,
                    positioning = request.positioning,
                    values = request.values,
                    platforms = request.platforms,
                    defaultEngine = request.defaultEngine,
                    defaultLimitPerPlatform = request.defaultLimitPerPlatform
                )
                prefs.brandName = saved.safeName().ifBlank { request.brandName }
                prefs.brandCategory = saved.safeIndustry().ifBlank { request.industry }
                prefs.brandLocation = saved.safeLocation().ifBlank { request.location }
                prefs.isSetupComplete = true
                ApiResult.Success(saved)
            }
            is ApiResult.Error -> res
        }

    suspend fun updateBrandProfile(brandName: String, request: BrandProfileUpdateRequest): ApiResult<BrandProfileDto> =
        when (val res = safeCall { client.api().updateBrand(brandName, request) }) {
            is ApiResult.Success -> {
                val saved = res.data.brand
                if (saved != null) {
                    prefs.brandName = saved.safeName()
                    prefs.brandCategory = saved.safeIndustry()
                    prefs.brandLocation = saved.safeLocation()
                    ApiResult.Success(saved)
                } else {
                    ApiResult.Error("Respons update brand kosong.")
                }
            }
            is ApiResult.Error -> res
        }

    suspend fun deleteBrand(brandName: String): ApiResult<BrandDeleteResponse> =
        safeCall { client.api().deleteBrand(brandName) }

    // ---------- 3. Async Analysis Jobs & Snapshot ----------

    suspend fun startAnalyzeJob(
        brandName: String,
        engine: String,
        platforms: List<PlatformSourceDto> = emptyList(),
        limitPerPlatform: Int = 100
    ): ApiResult<AnalyzeJobResponse> = safeCall {
        client.api().startAnalyzeJob(
            AnalyzeJobRequest(
                brandName = brandName,
                platforms = platforms,
                limitPerPlatform = limitPerPlatform,
                engine = engine
            )
        )
    }

    suspend fun pollAnalyzeJob(jobId: String): ApiResult<AnalyzeJobResponse> =
        safeCall { client.api().getAnalyzeJob(jobId) }

    suspend fun fetchLatestSnapshot(brandName: String, runId: Int? = null): ApiResult<AnalyzeSnapshotPayload> =
        safeCall { client.api().getLatestSnapshot(brandName, runId) }

    // ---------- 4. Pulse Home, Issues & Insights ----------

    suspend fun fetchPulseHome(brandName: String): ApiResult<PulseHomeResponse> =
        when (val res = safeCall { client.api().getPulseHome(brandName) }) {
            is ApiResult.Success -> {
                prefs.saveCachedPulseHome(brandName, res.data)
                res
            }
            is ApiResult.Error -> res
        }

    suspend fun fetchIssues(
        brandName: String,
        severity: String? = null,
        status: String? = null
    ): ApiResult<PulseIssuesResponse> =
        when (val res = safeCall { client.api().getPulseIssues(brandName, severity, status) }) {
            is ApiResult.Success -> {
                if (severity == null && status == null) {
                    prefs.saveCachedIssues(brandName, res.data.issues.orEmpty())
                }
                res
            }
            is ApiResult.Error -> res
        }

    suspend fun fetchIssueDetail(crisisId: Int): ApiResult<IssueDetailResponse> =
        safeCall { client.api().getIssueDetail(crisisId) }

    suspend fun updateCrisisStatus(
        crisisId: Int,
        status: String,
        resolution: String? = null
    ): ApiResult<UpdateCrisisStatusResponse> =
        safeCall { client.api().updateCrisisStatus(crisisId, UpdateCrisisStatusRequest(status, resolution)) }

    suspend fun fetchInsights(brandName: String, days: Int): ApiResult<PulseInsightsResponse> =
        when (val res = safeCall { client.api().getPulseInsights(brandName, days) }) {
            is ApiResult.Success -> {
                prefs.saveCachedInsights(brandName, days, res.data)
                res
            }
            is ApiResult.Error -> res
        }

    suspend fun fetchRunDrilldown(runId: Int): ApiResult<RunDrilldownResponse> =
        safeCall { client.api().getRunDrilldown(runId) }

    // ---------- 5. AI Assistant, Conversations & Reply Generator ----------

    suspend fun sendAssistantChat(
        brandName: String,
        message: String,
        conversationId: String? = null,
        contextRunId: Int? = null,
        entryContext: String = "general",
        focusIssue: String? = null
    ): ApiResult<AssistantChatResponse> = safeCall {
        client.api().chatWithAssistant(
            AssistantChatRequest(
                brandName = brandName,
                message = message,
                conversationId = conversationId,
                contextRunId = contextRunId,
                entryContext = entryContext,
                focusIssue = focusIssue
            )
        )
    }

    suspend fun listConversations(brandName: String): ApiResult<List<ConversationSummaryDto>> =
        when (val res = safeCall { client.api().listConversations(brandName) }) {
            is ApiResult.Success -> ApiResult.Success(res.data.conversations.orEmpty())
            is ApiResult.Error -> res
        }

    suspend fun getConversationMessages(conversationId: String): ApiResult<List<ConversationMessageDto>> =
        when (val res = safeCall { client.api().getConversation(conversationId) }) {
            is ApiResult.Success -> ApiResult.Success(res.data.messages.orEmpty())
            is ApiResult.Error -> res
        }

    suspend fun deleteConversation(conversationId: String): ApiResult<DeleteConversationResponse> =
        safeCall { client.api().deleteConversation(conversationId) }

    suspend fun generateCustomerReply(
        brandName: String,
        commentText: String,
        platform: String,
        issueLabel: String?,
        tone: String = "empathetic"
    ): ApiResult<AssistantReplyResponse> = safeCall {
        client.api().generateReply(
            AssistantReplyRequest(
                brandName = brandName,
                commentText = commentText,
                platform = platform,
                issueLabel = issueLabel.orEmpty(),
                tone = tone
            )
        )
    }

    // ---------- 6. Action Plans CRUD ----------

    suspend fun fetchActionPlans(brandName: String, status: String? = null): ApiResult<List<ActionPlanDto>> =
        when (val res = safeCall { client.api().getActionPlans(brandName, status) }) {
            is ApiResult.Success -> {
                val plans = res.data.actionPlans.orEmpty()
                if (status == null) {
                    prefs.saveCachedActionPlans(brandName, plans)
                }
                ApiResult.Success(plans)
            }
            is ApiResult.Error -> res
        }

    suspend fun createActionPlan(request: CreateActionPlanRequest): ApiResult<ActionPlanDto> =
        when (val res = safeCall { client.api().createActionPlan(request) }) {
            is ApiResult.Success -> {
                val plan = res.data.actionPlan
                if (plan != null) ApiResult.Success(plan)
                else ApiResult.Error("Respons action_plan kosong dari server.")
            }
            is ApiResult.Error -> res
        }

    suspend fun generateActionPlan(
        brandName: String,
        issue: String,
        crisisId: Int? = null,
        autoSave: Boolean = true
    ): ApiResult<ActionPlanGenerateResponse> = safeCall {
        client.api().generateActionPlan(
            GenerateActionPlanRequest(
                brandName = brandName,
                issue = issue,
                crisisId = crisisId,
                autoSave = autoSave
            )
        )
    }

    suspend fun updateActionPlan(
        planId: Int,
        title: String? = null,
        priority: String? = null,
        status: String? = null
    ): ApiResult<ActionPlanDto> =
        when (val res = safeCall {
            client.api().updateActionPlan(planId, UpdateActionPlanRequest(title, priority, status))
        }) {
            is ApiResult.Success -> {
                val plan = res.data.actionPlan
                if (plan != null) ApiResult.Success(plan)
                else ApiResult.Error("Respons update action_plan kosong.")
            }
            is ApiResult.Error -> res
        }

    suspend fun toggleActionItem(planId: Int, itemId: Int, isCompleted: Boolean): ApiResult<ActionPlanDto> =
        when (val res = safeCall {
            client.api().toggleActionItem(planId, itemId, ToggleActionItemRequest(isCompleted))
        }) {
            is ApiResult.Success -> {
                val plan = res.data.actionPlan
                if (plan != null) ApiResult.Success(plan)
                else ApiResult.Error("Respons toggle checklist kosong.")
            }
            is ApiResult.Error -> res
        }

    suspend fun deleteActionPlan(planId: Int): ApiResult<ActionPlanDeleteResponse> =
        safeCall { client.api().deleteActionPlan(planId) }

    // ---------- 7. Alerts, Instagram Config & Quick Predict ----------

    suspend fun fetchAlertConfig(brandName: String): ApiResult<AlertConfigDto> =
        safeCall { client.api().getAlertConfig(brandName) }

    suspend fun saveAlertConfig(config: AlertConfigDto): ApiResult<AlertConfigDto> =
        when (val res = safeCall { client.api().updateAlertConfig(config) }) {
            is ApiResult.Success -> ApiResult.Success(res.data.config ?: config)
            is ApiResult.Error -> res
        }

    suspend fun sendTestAlert(brandName: String): ApiResult<AlertTestResponse> =
        safeCall { client.api().sendTestAlert(AlertTestRequest(brandName)) }

    suspend fun fetchAlertLogs(brandName: String): ApiResult<List<NotificationUiItem>> =
        when (val res = safeCall { client.api().getAlertLogs(brandName, limit = 30) }) {
            is ApiResult.Success -> {
                val todayPrefix = java.time.LocalDate.now().toString()
                val items = res.data.logs.orEmpty().map { log ->
                    val created = log.createdAt.orEmpty()
                    val isToday = created.startsWith(todayPrefix)
                    NotificationUiItem(
                        id = log.id.toString(),
                        section = if (isToday) "TODAY" else "RECENT",
                        badge = "Alert · ${log.alertLevel ?: "Info"}",
                        time = created.take(16).replace("T", " "),
                        title = "${log.brandName ?: brandName}: Sentimen negatif ${log.negativePct.toInt()}%",
                        subtitle = "${log.channel ?: "system"} (${log.status ?: "logged"}): ${log.message.orEmpty()}",
                        type = if ((log.alertLevel ?: "") in listOf("High", "Critical")) "spike" else "info"
                    )
                }
                ApiResult.Success(items)
            }
            is ApiResult.Error -> res
        }

    suspend fun fetchInstagramConfig(): ApiResult<InstagramConfigResponse> =
        safeCall { client.api().getInstagramConfig() }

    suspend fun saveInstagramConfig(
        sessionId: String?,
        csrfToken: String?,
        minDelaySec: Double? = null,
        maxDelaySec: Double? = null,
        maxReqPerMin: Int? = null
    ): ApiResult<InstagramConfigResponse> = safeCall {
        client.api().updateInstagramConfig(
            InstagramConfigRequest(
                sessionId = sessionId?.takeIf { it.isNotBlank() },
                csrfToken = csrfToken?.takeIf { it.isNotBlank() },
                minDelaySec = minDelaySec,
                maxDelaySec = maxDelaySec,
                maxReqPerMin = maxReqPerMin
            )
        )
    }

    suspend fun quickPredictSentiment(text: String, engine: String): ApiResult<QuickPredictResponse> =
        safeCall { client.api().predictSentiment(QuickPredictRequest(text, engine)) }
}
