package com.sentra.mobile.presentation

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.sentra.mobile.core.network.*
import com.sentra.mobile.core.storage.SessionPreferences
import com.sentra.mobile.data.ApiResult
import com.sentra.mobile.data.NotificationUiItem
import com.sentra.mobile.data.SentraRepository
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class ChatUiMessage(
    val id: String = java.util.UUID.randomUUID().toString(),
    val isUser: Boolean,
    val text: String,
    val evidence: List<String> = emptyList(),
    val recommendations: List<String> = emptyList(),
    val suggestedFollowUps: List<String> = emptyList(),
    val suggestedActionPlan: SuggestedActionPlanDto? = null,
    val source: String? = null,
    val model: String? = null,
    val isError: Boolean = false
)

data class SentraUiState(
    // App & Backend Status
    val isInitializing: Boolean = true,
    val isBackendLive: Boolean = false,
    val healthInfo: HealthResponse? = null,
    val healthCheckMessage: String? = null,
    val statusBanner: String? = null,
    val isLoading: Boolean = false,
    val isRefreshing: Boolean = false,

    // Auth & Active Brand
    val userName: String = "",
    val userEmail: String = "",
    val isGuestMode: Boolean = false,
    val brands: List<BrandProfileDto> = emptyList(),
    val activeBrandProfile: BrandProfileDto? = null,
    val brandName: String = "",
    val brandCategory: String = "",
    val brandLocation: String = "",
    val baseUrl: String = SessionPreferences.DEFAULT_BASE_URL,
    val selectedEngine: String = "hybrid",
    val availableEngines: List<String> = listOf("hybrid", "svm"),
    val limitPerPlatform: Int = SessionPreferences.DEFAULT_LIMIT_PER_PLATFORM,

    // Async Analysis Job progress
    val isAnalyzing: Boolean = false,
    val analyzeProgress: Int = 0,
    val analyzeStage: String = "",
    val analyzeStageText: String = "",
    val lastAnalyzePlatformStatus: List<PlatformStatusDto> = emptyList(),
    val lastAnalyzeNotice: String? = null,

    // Screen 1: Pulse Home & Feedback Explorer
    val homeData: PulseHomeResponse? = null,
    val allFeedback: List<FeedbackCommentDto> = emptyList(),
    val feedbackInitialFilter: String = "All",

    // Screen 2 & 3: Issue Radar & Detail
    val issues: List<IssueItemDto> = emptyList(),
    val hasIssueComparison: Boolean = false,
    val selectedIssueDetail: IssueDetailResponse? = null,
    val isLoadingIssueDetail: Boolean = false,
    val issueDetailError: String? = null,

    // Customer Reply Sheet (from Issue Detail or Feedback Explorer)
    val replyTargetComment: FeedbackCommentDto? = null,
    val selectedReplyTone: String = "empathetic",
    val replyResult: AssistantReplyResponse? = null,
    val isGeneratingReply: Boolean = false,
    val replyError: String? = null,

    // Screen 4: Clickable Insights
    val insightsDays: Int = 30,
    val insightsData: PulseInsightsResponse? = null,
    val selectedRunDrilldown: RunDrilldownResponse? = null,
    val isLoadingDrilldown: Boolean = false,

    // Screen 5: Ask SENTRA AI Assistant
    val conversations: List<ConversationSummaryDto> = emptyList(),
    val activeConversationId: String? = null,
    val chatMessages: List<ChatUiMessage> = emptyList(),
    val isAiThinking: Boolean = false,
    val assistantContextLabel: String? = null,

    // Screen 6: Action Tracker
    val actionPlans: List<ActionPlanDto> = emptyList(),
    val isMutatingActionPlan: Boolean = false,

    // Notifications / Alert Logs & Settings
    val notifications: List<NotificationUiItem> = emptyList(),
    val alertConfig: AlertConfigDto? = null,
    val instagramConfig: InstagramConfigResponse? = null,
    val quickPredictResult: QuickPredictResponse? = null,
    val isQuickPredicting: Boolean = false,

    // One-shot feedback
    val toastMessage: String? = null
)

class SentraViewModel(application: Application) : AndroidViewModel(application) {

    val prefs = SessionPreferences(application.applicationContext)
    private val retrofitClient = RetrofitClient(prefs)
    private val repo = SentraRepository(retrofitClient, prefs)

    private val _uiState = MutableStateFlow(
        SentraUiState(
            userName = prefs.userName,
            userEmail = prefs.userEmail,
            isGuestMode = prefs.isGuestMode,
            brandName = prefs.brandName,
            brandCategory = prefs.brandCategory,
            brandLocation = prefs.brandLocation,
            baseUrl = prefs.baseUrl,
            selectedEngine = prefs.selectedEngine,
            limitPerPlatform = prefs.limitPerPlatform
        )
    )
    val uiState: StateFlow<SentraUiState> = _uiState.asStateFlow()

    init {
        initializeApp()
    }

    fun clearToast() {
        _uiState.update { it.copy(toastMessage = null) }
    }

    fun clearAnalyzeNotice() {
        _uiState.update { it.copy(lastAnalyzeNotice = null, lastAnalyzePlatformStatus = emptyList()) }
    }

    /**
     * Startup check per PRD Section 3.1:
     * 1) GET /health
     * 2) Validate token via GET /auth/me if logged in
     * 3) Hydrate local cache immediately, then sync brands & real data from FastAPI
     */
    fun initializeApp() {
        viewModelScope.launch {
            _uiState.update { it.copy(isInitializing = true) }

            // 1. Load cached real data for active brand immediately (offline-first instant UX)
            if (prefs.brandName.isNotBlank()) {
                hydrateFromLocalCache(prefs.brandName)
            }

            // 2. Check backend health
            checkBackendHealthInternal()

            // 3. Validate Bearer session if present
            if (prefs.isLoggedIn && !prefs.accessToken.isNullOrBlank()) {
                when (val meRes = repo.checkSessionMe()) {
                    is ApiResult.Success -> {
                        _uiState.update {
                            it.copy(
                                userName = prefs.userName,
                                userEmail = prefs.userEmail,
                                isGuestMode = false
                            )
                        }
                    }
                    is ApiResult.Error -> {
                        if (meRes.httpCode == 401) {
                            prefs.clearSession()
                            _uiState.update {
                                it.copy(
                                    userName = "",
                                    userEmail = "",
                                    isGuestMode = false,
                                    toastMessage = "Sesi login kedaluwarsa. Silakan login kembali."
                                )
                            }
                        }
                    }
                }
            }

            // 4. Sync brands and dashboard if user has an active session
            if (prefs.hasSession) {
                syncBrandsAndRefresh()
            }

            _uiState.update { it.copy(isInitializing = false) }
        }
    }

    private fun hydrateFromLocalCache(brand: String) {
        val cachedHome = prefs.loadCachedPulseHome(brand)
        val cachedIssues = prefs.loadCachedIssues(brand)
        val cachedInsights = prefs.loadCachedInsights(brand, _uiState.value.insightsDays)
        val cachedPlans = prefs.loadCachedActionPlans(brand)

        _uiState.update {
            it.copy(
                homeData = cachedHome ?: it.homeData,
                issues = if (cachedIssues.isNotEmpty()) cachedIssues else it.issues,
                insightsData = cachedInsights ?: it.insightsData,
                actionPlans = if (cachedPlans.isNotEmpty()) cachedPlans else it.actionPlans,
                allFeedback = cachedHome?.recentFeedback.orEmpty().ifEmpty { it.allFeedback }
            )
        }
    }

    fun checkBackendHealth() {
        viewModelScope.launch {
            checkBackendHealthInternal()
        }
    }

    private suspend fun checkBackendHealthInternal() {
        when (val res = repo.checkHealth()) {
            is ApiResult.Success -> {
                val h = res.data
                val engines = h.safeEngines()
                val validSelected = if (prefs.selectedEngine in engines) prefs.selectedEngine else engines.first()
                prefs.selectedEngine = validSelected

                val warnings = buildList {
                    if (!h.modelLoaded) add("Model ML belum dimuat (train.py belum dijalankan)")
                    if (!h.llmConfigured) add("LLM_API_KEY belum dikonfigurasi (mode fallback)")
                }
                val summaryMsg = buildString {
                    append("Terhubung · API v${h.version ?: "2.5.0"} · Engine: ${engines.joinToString(", ")}")
                    if (h.llmConfigured) append(" · LLM: ${h.llmModel ?: "aktif"}")
                    if (warnings.isNotEmpty()) append("\n⚠ ${warnings.joinToString(" · ")}")
                }
                _uiState.update {
                    it.copy(
                        isBackendLive = true,
                        healthInfo = h,
                        availableEngines = engines,
                        selectedEngine = validSelected,
                        healthCheckMessage = summaryMsg,
                        statusBanner = if (!h.modelLoaded) {
                            "Backend terhubung, namun model sentimen (.joblib) belum tersedia di server."
                        } else null
                    )
                }
            }
            is ApiResult.Error -> {
                _uiState.update {
                    it.copy(
                        isBackendLive = false,
                        healthInfo = null,
                        healthCheckMessage = res.message,
                        statusBanner = "Server backend tidak terjangkau (${prefs.baseUrl}). Menampilkan cache lokal terakhir jika tersedia."
                    )
                }
            }
        }
    }

    // ========================================================================
    // AUTH & ONBOARDING
    // ========================================================================

    fun markOnboardingSeen() {
        prefs.hasSeenOnboarding = true
    }

    fun login(email: String, password: String, onSuccess: (hasBrand: Boolean) -> Unit) {
        if (email.isBlank() || password.isBlank()) {
            _uiState.update { it.copy(toastMessage = "Email dan password wajib diisi.") }
            return
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true) }
            when (val res = repo.login(email, password)) {
                is ApiResult.Success -> {
                    prefs.hasSeenOnboarding = true
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            isBackendLive = true,
                            userName = prefs.userName,
                            userEmail = prefs.userEmail,
                            isGuestMode = false,
                            statusBanner = null,
                            toastMessage = "Selamat datang kembali, ${prefs.userName}!"
                        )
                    }
                    val hasBrand = syncBrandsAndRefresh()
                    onSuccess(hasBrand)
                }
                is ApiResult.Error -> {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            isBackendLive = !res.isNetworkError,
                            toastMessage = res.message
                        )
                    }
                }
            }
        }
    }

    fun signUp(name: String, email: String, password: String, onSuccess: () -> Unit) {
        when {
            name.isBlank() -> {
                _uiState.update { it.copy(toastMessage = "Nama pemilik bisnis wajib diisi.") }
                return
            }
            !email.contains("@") -> {
                _uiState.update { it.copy(toastMessage = "Masukkan alamat email yang valid.") }
                return
            }
            password.length < 6 -> {
                _uiState.update { it.copy(toastMessage = "Password minimal 6 karakter.") }
                return
            }
        }
        viewModelScope.launch {
            _uiState.update { it.copy(isLoading = true) }
            when (val res = repo.signUp(name, email, password)) {
                is ApiResult.Success -> {
                    prefs.hasSeenOnboarding = true
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            isBackendLive = true,
                            userName = prefs.userName,
                            userEmail = prefs.userEmail,
                            isGuestMode = false,
                            statusBanner = null,
                            toastMessage = "Akun berhasil dibuat!"
                        )
                    }
                    onSuccess()
                }
                is ApiResult.Error -> {
                    _uiState.update {
                        it.copy(
                            isLoading = false,
                            isBackendLive = !res.isNetworkError,
                            toastMessage = res.message
                        )
                    }
                }
            }
        }
    }

    /**
     * Optional internal demo entry per PRD 3.1 ("Continue without login") —
     * connects to the real FastAPI backend without faking user accounts or dummy data.
     */
    fun continueWithoutLogin(onReady: (hasBrand: Boolean) -> Unit) {
        viewModelScope.launch {
            prefs.hasSeenOnboarding = true
            prefs.isGuestMode = true
            prefs.isLoggedIn = false
            prefs.accessToken = null
            _uiState.update {
                it.copy(
                    isLoading = true,
                    isGuestMode = true,
                    userName = "Owner",
                    userEmail = ""
                )
            }
            val hasBrand = syncBrandsAndRefresh()
            _uiState.update { it.copy(isLoading = false) }
            onReady(hasBrand)
        }
    }

    fun logout(onLoggedOut: () -> Unit) {
        prefs.clearSession()
        _uiState.update {
            it.copy(
                userName = "",
                userEmail = "",
                isGuestMode = false,
                activeConversationId = null,
                chatMessages = emptyList(),
                toastMessage = "Berhasil keluar dari sesi."
            )
        }
        onLoggedOut()
    }

    // ========================================================================
    // BUSINESS PROFILES & MULTI-BRAND
    // ========================================================================

    private suspend fun syncBrandsAndRefresh(): Boolean {
        when (val brandsRes = repo.listBrands()) {
            is ApiResult.Success -> {
                val list = brandsRes.data
                val matched = list.find { it.safeName().equals(prefs.brandName, ignoreCase = true) }
                    ?: list.firstOrNull()

                if (matched != null) {
                    applyActiveBrand(matched)
                    _uiState.update { it.copy(brands = list, activeBrandProfile = matched, isBackendLive = true) }
                    refreshAllDataInternal(matched.safeName())
                    return true
                } else {
                    _uiState.update { it.copy(brands = emptyList(), activeBrandProfile = null, isBackendLive = true) }
                    return prefs.isSetupComplete
                }
            }
            is ApiResult.Error -> {
                if (prefs.brandName.isNotBlank()) {
                    hydrateFromLocalCache(prefs.brandName)
                    return true
                }
                return false
            }
        }
    }

    private fun applyActiveBrand(brand: BrandProfileDto) {
        prefs.brandName = brand.safeName()
        prefs.brandCategory = brand.safeIndustry()
        prefs.brandLocation = brand.safeLocation()
        prefs.isSetupComplete = brand.safeName().isNotBlank()

        val engines = _uiState.value.availableEngines
        val candidateEngine = brand.defaultEngine?.takeIf { it in engines } ?: prefs.selectedEngine
        prefs.selectedEngine = candidateEngine
        val candidateLimit = brand.defaultLimitPerPlatform?.takeIf { it in 1..500 } ?: prefs.limitPerPlatform
        prefs.limitPerPlatform = candidateLimit

        _uiState.update {
            it.copy(
                activeBrandProfile = brand,
                brandName = brand.safeName(),
                brandCategory = brand.safeIndustry(),
                brandLocation = brand.safeLocation(),
                selectedEngine = candidateEngine,
                limitPerPlatform = candidateLimit
            )
        }
    }

    fun selectBrand(brand: BrandProfileDto) {
        viewModelScope.launch {
            applyActiveBrand(brand)
            _uiState.update {
                it.copy(
                    homeData = null,
                    issues = emptyList(),
                    insightsData = null,
                    actionPlans = emptyList(),
                    conversations = emptyList(),
                    activeConversationId = null,
                    chatMessages = emptyList(),
                    allFeedback = emptyList()
                )
            }
            hydrateFromLocalCache(brand.safeName())
            refreshAllDataInternal(brand.safeName())
            _uiState.update { it.copy(toastMessage = "Beralih ke bisnis ${brand.safeName()}") }
        }
    }

    fun saveWorkspaceAndAnalyze(
        brandName: String,
        category: String,
        location: String,
        positioning: String,
        platforms: List<PlatformSourceDto>,
        runAnalysisImmediately: Boolean = true,
        onComplete: () -> Unit
    ) {
        val cleanName = brandName.trim()
        if (cleanName.isBlank()) {
            _uiState.update { it.copy(toastMessage = "Nama bisnis wajib diisi.") }
            return
        }
        if (platforms.isEmpty()) {
            _uiState.update { it.copy(toastMessage = "Hubungkan minimal 1 sumber data nyata (Google, Instagram, YouTube, atau X).") }
            return
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isAnalyzing = runAnalysisImmediately,
                    isLoading = !runAnalysisImmediately,
                    analyzeProgress = if (runAnalysisImmediately) 5 else 0,
                    analyzeStage = "saving_profile",
                    analyzeStageText = "Menyimpan profil bisnis & sumber data ke backend...",
                    lastAnalyzeNotice = null,
                    lastAnalyzePlatformStatus = emptyList()
                )
            }

            val req = BrandProfileRequest(
                brandName = cleanName,
                industry = category.trim(),
                location = location.trim(),
                positioning = positioning.trim(),
                platforms = platforms,
                defaultEngine = _uiState.value.selectedEngine,
                defaultLimitPerPlatform = _uiState.value.limitPerPlatform
            )

            when (val saveRes = repo.saveBrandProfile(req)) {
                is ApiResult.Success -> {
                    applyActiveBrand(saveRes.data)
                    when (val listRes = repo.listBrands()) {
                        is ApiResult.Success -> _uiState.update { it.copy(brands = listRes.data) }
                        else -> {}
                    }
                    if (runAnalysisImmediately) {
                        runAsyncAnalysisJobInternal(
                            brandName = saveRes.data.safeName(),
                            platforms = platforms,
                            onFinished = onComplete
                        )
                    } else {
                        _uiState.update { it.copy(isLoading = false, toastMessage = "Profil bisnis & sumber data disimpan.") }
                        refreshAllDataInternal(saveRes.data.safeName())
                        onComplete()
                    }
                }
                is ApiResult.Error -> {
                    _uiState.update {
                        it.copy(
                            isAnalyzing = false,
                            isLoading = false,
                            toastMessage = "Gagal menyimpan profil: ${saveRes.message}"
                        )
                    }
                }
            }
        }
    }

    // ========================================================================
    // ASYNC ANALYSIS JOB (POST /analyze/jobs + polling GET /analyze/jobs/{id})
    // ========================================================================

    fun runAsyncAnalysisJob(
        brandName: String = _uiState.value.brandName,
        onFinished: () -> Unit = {}
    ) {
        if (brandName.isBlank()) {
            _uiState.update { it.copy(toastMessage = "Pilih atau buat profil bisnis terlebih dahulu.") }
            return
        }
        viewModelScope.launch {
            runAsyncAnalysisJobInternal(brandName, emptyList(), onFinished)
        }
    }

    private suspend fun runAsyncAnalysisJobInternal(
        brandName: String,
        platforms: List<PlatformSourceDto>,
        onFinished: () -> Unit
    ) {
        _uiState.update {
            it.copy(
                isAnalyzing = true,
                analyzeProgress = 8,
                analyzeStage = "queued",
                analyzeStageText = "Membuat antrean analisis di backend...",
                lastAnalyzeNotice = null,
                lastAnalyzePlatformStatus = emptyList()
            )
        }

        val engine = _uiState.value.selectedEngine
        val limit = _uiState.value.limitPerPlatform.coerceIn(1, 500)
        when (val startRes = repo.startAnalyzeJob(brandName, engine, platforms, limitPerPlatform = limit)) {
            is ApiResult.Success -> {
                val jobId = startRes.data.jobId.orEmpty()
                if (jobId.isBlank()) {
                    _uiState.update {
                        it.copy(isAnalyzing = false, toastMessage = "Job ID tidak valid dari server.")
                    }
                    return
                }

                var done = false
                var attempts = 0
                while (!done && attempts < 60) {
                    delay(2500L)
                    attempts++
                    when (val pollRes = repo.pollAnalyzeJob(jobId)) {
                        is ApiResult.Success -> {
                            val job = pollRes.data
                            val st = job.status.orEmpty()
                            _uiState.update {
                                it.copy(
                                    analyzeProgress = job.progressPct.coerceIn(5, 100),
                                    analyzeStage = job.stage.orEmpty(),
                                    analyzeStageText = job.message?.takeIf { m -> m.isNotBlank() }
                                        ?: stageDisplayText(job.stage)
                                )
                            }

                            if (st == "completed") {
                                done = true
                                val totalFound = job.result?.summary?.totalComments ?: 0
                                val platStatuses = job.result?.platformStatus.orEmpty()
                                val zeroComments = (job.runId == null || totalFound == 0)

                                _uiState.update {
                                    it.copy(
                                        isAnalyzing = false,
                                        lastAnalyzePlatformStatus = platStatuses,
                                        lastAnalyzeNotice = if (zeroComments) {
                                            "Belum ada komentar nyata yang berhasil ditarik (0 komentar). Periksa status masing-masing platform."
                                        } else null,
                                        toastMessage = if (zeroComments) {
                                            "0 komentar ditarik. Cek status platform."
                                        } else {
                                            "Business Pulse siap! $totalFound komentar nyata dianalisis."
                                        }
                                    )
                                }
                                refreshAllDataInternal(brandName)
                                onFinished()
                            } else if (st == "failed") {
                                done = true
                                val errMsg = job.error ?: job.message ?: "Terjadi kesalahan saat analisis."
                                _uiState.update {
                                    it.copy(
                                        isAnalyzing = false,
                                        lastAnalyzeNotice = "Analisis gagal: $errMsg",
                                        toastMessage = "Analisis gagal: $errMsg"
                                    )
                                }
                            }
                        }
                        is ApiResult.Error -> {
                            // Keep polling once or twice unless persistent network loss
                            if (attempts >= 3 && pollRes.isNetworkError) {
                                done = true
                                _uiState.update {
                                    it.copy(
                                        isAnalyzing = false,
                                        toastMessage = pollRes.message
                                    )
                                }
                            }
                        }
                    }
                }

                if (!done) {
                    _uiState.update {
                        it.copy(
                            isAnalyzing = false,
                            toastMessage = "Analisis membutuhkan waktu lebih lama dan masih berjalan di server."
                        )
                    }
                    refreshAllDataInternal(brandName)
                    onFinished()
                }
            }
            is ApiResult.Error -> {
                _uiState.update {
                    it.copy(
                        isAnalyzing = false,
                        toastMessage = startRes.message
                    )
                }
            }
        }
    }

    private fun stageDisplayText(stage: String?): String = when (stage) {
        "connecting" -> "Menghubungkan ke sumber data nyata..."
        "collecting_feedback" -> "Menarik ulasan & komentar nyata..."
        "analyzing_sentiment" -> "Menganalisis sentimen pelanggan..."
        "generating_insights" -> "Menyusun Business Pulse & rekomendasi AI..."
        "completed" -> "Business Pulse siap dilihat."
        else -> "Memproses analisis..."
    }

    // ========================================================================
    // REFRESH ALL REAL DATA
    // ========================================================================

    fun refreshAllData() {
        val brand = _uiState.value.brandName
        if (brand.isBlank()) return
        viewModelScope.launch {
            refreshAllDataInternal(brand)
        }
    }

    private suspend fun refreshAllDataInternal(brand: String) {
        if (brand.isBlank()) return
        _uiState.update { it.copy(isRefreshing = true) }

        // 1. Pulse Home
        when (val homeRes = repo.fetchPulseHome(brand)) {
            is ApiResult.Success -> {
                val home = homeRes.data
                _uiState.update {
                    it.copy(
                        homeData = home,
                        isBackendLive = true,
                        statusBanner = if (it.healthInfo?.modelLoaded == false) {
                            "Backend aktif, tetapi model sentimen (.joblib) belum tersedia."
                        } else null,
                        activeBrandProfile = home.brand ?: it.activeBrandProfile,
                        brandLocation = home.brand?.safeLocation()?.ifBlank { it.brandLocation } ?: it.brandLocation,
                        allFeedback = home.recentFeedback.orEmpty().ifEmpty { it.allFeedback }
                    )
                }
            }
            is ApiResult.Error -> {
                _uiState.update {
                    it.copy(
                        isBackendLive = !homeRes.isNetworkError,
                        statusBanner = if (homeRes.isNetworkError) homeRes.message else it.statusBanner
                    )
                }
            }
        }

        // 2. Full latest snapshot for Feedback Explorer (all analyzed_comments)
        when (val snapRes = repo.fetchLatestSnapshot(brand)) {
            is ApiResult.Success -> {
                val comments = snapRes.data.analyzedComments.orEmpty()
                if (comments.isNotEmpty()) {
                    _uiState.update { it.copy(allFeedback = comments) }
                }
            }
            is ApiResult.Error -> {
                // 404 is normal when brand has never been analyzed yet
            }
        }

        // 3. Issue Radar
        when (val issuesRes = repo.fetchIssues(brand)) {
            is ApiResult.Success -> _uiState.update {
                it.copy(
                    issues = issuesRes.data.issues.orEmpty(),
                    hasIssueComparison = issuesRes.data.hasComparison
                )
            }
            is ApiResult.Error -> {}
        }

        // 4. Insights
        loadInsightsInternal(brand, _uiState.value.insightsDays)

        // 5. Action Plans
        when (val plansRes = repo.fetchActionPlans(brand)) {
            is ApiResult.Success -> _uiState.update { it.copy(actionPlans = plansRes.data) }
            is ApiResult.Error -> {}
        }

        // 6. Alert logs, Alert config, IG config, Conversations
        when (val logsRes = repo.fetchAlertLogs(brand)) {
            is ApiResult.Success -> _uiState.update { it.copy(notifications = logsRes.data) }
            is ApiResult.Error -> {}
        }
        when (val cfgRes = repo.fetchAlertConfig(brand)) {
            is ApiResult.Success -> _uiState.update { it.copy(alertConfig = cfgRes.data) }
            is ApiResult.Error -> {}
        }
        when (val igRes = repo.fetchInstagramConfig()) {
            is ApiResult.Success -> _uiState.update { it.copy(instagramConfig = igRes.data) }
            is ApiResult.Error -> {}
        }
        when (val convRes = repo.listConversations(brand)) {
            is ApiResult.Success -> _uiState.update { it.copy(conversations = convRes.data) }
            is ApiResult.Error -> {}
        }

        _uiState.update { it.copy(isRefreshing = false) }
    }

    // ========================================================================
    // FEEDBACK EXPLORER
    // ========================================================================

    fun setFeedbackInitialFilter(sentiment: String) {
        _uiState.update { it.copy(feedbackInitialFilter = sentiment) }
    }

    // ========================================================================
    // ISSUE RADAR & ISSUE DETAIL
    // ========================================================================

    fun openIssueDetail(crisisIdRaw: String) {
        val idInt = crisisIdRaw.toIntOrNull()
        if (idInt == null) {
            _uiState.update { it.copy(toastMessage = "ID isu tidak valid ($crisisIdRaw).") }
            return
        }
        viewModelScope.launch {
            _uiState.update {
                it.copy(isLoadingIssueDetail = true, issueDetailError = null, selectedIssueDetail = null)
            }
            when (val res = repo.fetchIssueDetail(idInt)) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(
                            isLoadingIssueDetail = false,
                            selectedIssueDetail = res.data,
                            issueDetailError = null
                        )
                    }
                }
                is ApiResult.Error -> {
                    _uiState.update {
                        it.copy(
                            isLoadingIssueDetail = false,
                            issueDetailError = res.message,
                            toastMessage = res.message
                        )
                    }
                }
            }
        }
    }

    fun updateIssueStatus(crisisIdRaw: String, newStatus: String, resolution: String? = null) {
        val idInt = crisisIdRaw.toIntOrNull() ?: return
        viewModelScope.launch {
            when (val res = repo.updateCrisisStatus(idInt, newStatus, resolution)) {
                is ApiResult.Success -> {
                    val updatedRes = res.data.crisis?.resolution ?: resolution
                    _uiState.update { state ->
                        state.copy(
                            selectedIssueDetail = state.selectedIssueDetail?.copy(
                                status = newStatus,
                                resolution = updatedRes ?: state.selectedIssueDetail.resolution
                            ),
                            issues = state.issues.map { item ->
                                if (item.id == crisisIdRaw) {
                                    item.copy(status = newStatus, resolution = updatedRes ?: item.resolution)
                                } else item
                            },
                            toastMessage = "Status isu diperbarui menjadi $newStatus."
                        )
                    }
                    // Refresh home so Needs Attention updates if resolved
                    val brand = _uiState.value.brandName
                    if (brand.isNotBlank()) {
                        when (val homeRes = repo.fetchPulseHome(brand)) {
                            is ApiResult.Success -> _uiState.update { it.copy(homeData = homeRes.data) }
                            else -> {}
                        }
                    }
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(toastMessage = "Gagal update status: ${res.message}") }
                }
            }
        }
    }

    // ========================================================================
    // CUSTOMER REPLY GENERATOR (POST /assistant/reply)
    // ========================================================================

    fun openReplySheet(comment: FeedbackCommentDto, defaultTone: String = "empathetic") {
        _uiState.update {
            it.copy(
                replyTargetComment = comment,
                selectedReplyTone = defaultTone,
                replyResult = null,
                replyError = null
            )
        }
        generateReplyForTarget(defaultTone)
    }

    fun closeReplySheet() {
        _uiState.update {
            it.copy(
                replyTargetComment = null,
                replyResult = null,
                replyError = null,
                isGeneratingReply = false
            )
        }
    }

    fun generateReplyForTarget(tone: String) {
        val comment = _uiState.value.replyTargetComment ?: return
        val brand = _uiState.value.brandName
        if (brand.isBlank()) return

        viewModelScope.launch {
            _uiState.update {
                it.copy(selectedReplyTone = tone, isGeneratingReply = true, replyError = null)
            }
            when (val res = repo.generateCustomerReply(
                brandName = brand,
                commentText = comment.text.orEmpty(),
                platform = comment.platform.orEmpty(),
                issueLabel = comment.issueLabel,
                tone = tone
            )) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(isGeneratingReply = false, replyResult = res.data, replyError = null)
                    }
                }
                is ApiResult.Error -> {
                    _uiState.update {
                        it.copy(isGeneratingReply = false, replyError = res.message)
                    }
                }
            }
        }
    }

    // ========================================================================
    // CLICKABLE INSIGHTS (GET /pulse/insights & /pulse/insights/run/{run_id})
    // ========================================================================

    fun loadInsights(days: Int) {
        val brand = _uiState.value.brandName
        _uiState.update { it.copy(insightsDays = days) }
        if (brand.isBlank()) return
        viewModelScope.launch {
            prefs.loadCachedInsights(brand, days)?.let { cached ->
                _uiState.update { it.copy(insightsData = cached) }
            }
            loadInsightsInternal(brand, days)
        }
    }

    private suspend fun loadInsightsInternal(brand: String, days: Int) {
        when (val res = repo.fetchInsights(brand, days)) {
            is ApiResult.Success -> _uiState.update { it.copy(insightsData = res.data) }
            is ApiResult.Error -> {}
        }
    }

    fun openRunDrilldown(runId: Int) {
        viewModelScope.launch {
            _uiState.update { it.copy(isLoadingDrilldown = true) }
            when (val res = repo.fetchRunDrilldown(runId)) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(isLoadingDrilldown = false, selectedRunDrilldown = res.data)
                }
                is ApiResult.Error -> _uiState.update {
                    it.copy(isLoadingDrilldown = false, toastMessage = res.message)
                }
            }
        }
    }

    fun closeRunDrilldown() {
        _uiState.update { it.copy(selectedRunDrilldown = null) }
    }

    // ========================================================================
    // AI BUSINESS ASSISTANT & CONVERSATION PERSISTENCE
    // ========================================================================

    fun startNewConversation() {
        _uiState.update {
            it.copy(
                activeConversationId = null,
                chatMessages = emptyList(),
                assistantContextLabel = null
            )
        }
    }

    fun openConversation(conversationId: String) {
        viewModelScope.launch {
            _uiState.update { it.copy(isAiThinking = true) }
            when (val res = repo.getConversationMessages(conversationId)) {
                is ApiResult.Success -> {
                    val mapped = res.data.map { m ->
                        val isUser = m.role.equals("user", ignoreCase = true)
                        ChatUiMessage(
                            id = m.id.toString(),
                            isUser = isUser,
                            text = m.content.orEmpty(),
                            evidence = m.metadata?.evidence.orEmpty(),
                            recommendations = m.metadata?.recommendations.orEmpty(),
                            suggestedFollowUps = m.metadata?.suggestedFollowUps.orEmpty(),
                            suggestedActionPlan = m.metadata?.suggestedActionPlan,
                            source = m.metadata?.source,
                            model = m.metadata?.model
                        )
                    }
                    _uiState.update {
                        it.copy(
                            isAiThinking = false,
                            activeConversationId = conversationId,
                            chatMessages = mapped,
                            assistantContextLabel = null
                        )
                    }
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isAiThinking = false, toastMessage = res.message) }
                }
            }
        }
    }

    fun deleteConversation(conversationId: String) {
        viewModelScope.launch {
            when (val res = repo.deleteConversation(conversationId)) {
                is ApiResult.Success -> {
                    _uiState.update { state ->
                        val isCurrent = state.activeConversationId == conversationId
                        state.copy(
                            conversations = state.conversations.filterNot { it.id == conversationId },
                            activeConversationId = if (isCurrent) null else state.activeConversationId,
                            chatMessages = if (isCurrent) emptyList() else state.chatMessages,
                            toastMessage = "Riwayat percakapan dihapus."
                        )
                    }
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(toastMessage = res.message) }
                }
            }
        }
    }

    fun askAssistant(
        message: String,
        entryContext: String = "general",
        focusIssue: String? = null,
        contextRunId: Int? = null
    ) {
        val cleanMsg = message.trim()
        val brand = _uiState.value.brandName
        if (cleanMsg.isBlank() || brand.isBlank()) return

        val ctxLabel = when {
            !focusIssue.isNullOrBlank() -> "Fokus Isu: $focusIssue"
            entryContext == "trend" -> "Konteks: Analisis Tren"
            entryContext == "action_plan" -> "Konteks: Action Tracker"
            entryContext == "home" -> "Konteks: Pulse Home"
            else -> _uiState.value.assistantContextLabel
        }

        viewModelScope.launch {
            _uiState.update {
                it.copy(
                    isAiThinking = true,
                    assistantContextLabel = ctxLabel,
                    chatMessages = it.chatMessages + ChatUiMessage(isUser = true, text = cleanMsg)
                )
            }

            when (val res = repo.sendAssistantChat(
                brandName = brand,
                message = cleanMsg,
                conversationId = _uiState.value.activeConversationId,
                contextRunId = contextRunId,
                entryContext = entryContext,
                focusIssue = focusIssue
            )) {
                is ApiResult.Success -> {
                    val data = res.data
                    _uiState.update {
                        it.copy(
                            isAiThinking = false,
                            activeConversationId = data.conversationId ?: it.activeConversationId,
                            chatMessages = it.chatMessages + ChatUiMessage(
                                isUser = false,
                                text = data.answer.orEmpty(),
                                evidence = data.evidence.orEmpty(),
                                recommendations = data.recommendations.orEmpty(),
                                suggestedFollowUps = data.suggestedFollowUps.orEmpty(),
                                suggestedActionPlan = data.suggestedActionPlan,
                                source = data.source,
                                model = data.model
                            )
                        )
                    }
                    when (val convRes = repo.listConversations(brand)) {
                        is ApiResult.Success -> _uiState.update { it.copy(conversations = convRes.data) }
                        else -> {}
                    }
                }
                is ApiResult.Error -> {
                    _uiState.update {
                        it.copy(
                            isAiThinking = false,
                            chatMessages = it.chatMessages + ChatUiMessage(
                                isUser = false,
                                text = "Gagal menghubungi SENTRA AI: ${res.message}",
                                isError = true
                            )
                        )
                    }
                }
            }
        }
    }

    // ========================================================================
    // ACTION TRACKER (FULL CRUD + AI GENERATOR + BEFORE/AFTER IMPACT)
    // ========================================================================

    fun saveSuggestedActionPlan(plan: SuggestedActionPlanDto, onSaved: () -> Unit = {}) {
        val brand = _uiState.value.brandName
        val title = plan.title?.trim().orEmpty()
        val items = plan.items?.filter { it.isNotBlank() }.orEmpty()
        if (brand.isBlank() || title.isBlank() || items.isEmpty()) return

        createActionPlan(
            title = title,
            items = items,
            relatedIssue = plan.relatedIssue.orEmpty(),
            priority = plan.priority ?: "High",
            crisisId = null,
            onSaved = onSaved
        )
    }

    fun createActionPlan(
        title: String,
        items: List<String>,
        relatedIssue: String = "",
        priority: String = "High",
        crisisId: Int? = null,
        onSaved: () -> Unit = {}
    ) {
        val brand = _uiState.value.brandName
        val cleanTitle = title.trim()
        val cleanItems = items.map { it.trim() }.filter { it.isNotBlank() }
        if (brand.isBlank() || cleanTitle.isBlank() || cleanItems.isEmpty()) {
            _uiState.update { it.copy(toastMessage = "Judul dan minimal 1 langkah checklist wajib diisi.") }
            return
        }

        viewModelScope.launch {
            _uiState.update { it.copy(isMutatingActionPlan = true) }
            val req = CreateActionPlanRequest(
                brandName = brand,
                title = cleanTitle,
                items = cleanItems,
                relatedIssue = relatedIssue.trim(),
                crisisId = crisisId,
                priority = priority
            )
            when (val res = repo.createActionPlan(req)) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(
                            isMutatingActionPlan = false,
                            toastMessage = "Action Plan disimpan ke Action Tracker!"
                        )
                    }
                    refreshActionPlansAndHome(brand)
                    onSaved()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isMutatingActionPlan = false, toastMessage = res.message) }
                }
            }
        }
    }

    fun generateActionPlanForIssue(issue: String, crisisId: Int? = null, onSaved: () -> Unit = {}) {
        val brand = _uiState.value.brandName
        if (brand.isBlank() || issue.isBlank()) return

        viewModelScope.launch {
            _uiState.update { it.copy(isMutatingActionPlan = true) }
            when (val res = repo.generateActionPlan(brand, issue, crisisId, autoSave = true)) {
                is ApiResult.Success -> {
                    val saved = res.data.savedActionPlan
                    _uiState.update {
                        it.copy(
                            isMutatingActionPlan = false,
                            toastMessage = if (saved != null) {
                                "Action Plan AI dibuat: ${saved.title}"
                            } else {
                                "Draf Action Plan AI berhasil dibuat."
                            }
                        )
                    }
                    refreshActionPlansAndHome(brand)
                    crisisId?.let { openIssueDetail(it.toString()) }
                    onSaved()
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(isMutatingActionPlan = false, toastMessage = res.message) }
                }
            }
        }
    }

    fun toggleActionItem(planId: Int, itemId: Int) {
        val previousPlans = _uiState.value.actionPlans
        val currentPlan = previousPlans.find { it.id == planId } ?: return
        val targetItem = currentPlan.items.orEmpty().find { it.id == itemId } ?: return
        val nextCompleted = !targetItem.isCompleted

        // Optimistic UI update
        _uiState.update { state ->
            val updated = state.actionPlans.map { plan ->
                if (plan.id == planId) {
                    val newItems = plan.items.orEmpty().map { item ->
                        if (item.id == itemId) item.copy(isCompleted = nextCompleted) else item
                    }
                    val done = newItems.count { it.isCompleted }
                    val pct = if (newItems.isEmpty()) 0 else (done * 100) / newItems.size
                    plan.copy(
                        items = newItems,
                        completedItems = done,
                        totalItems = newItems.size,
                        progressPct = pct,
                        status = if (newItems.isNotEmpty() && done == newItems.size) "Completed" else "Active"
                    )
                } else plan
            }
            state.copy(actionPlans = updated)
        }

        viewModelScope.launch {
            when (val res = repo.toggleActionItem(planId, itemId, nextCompleted)) {
                is ApiResult.Success -> {
                    val brand = _uiState.value.brandName
                    if (brand.isNotBlank()) {
                        refreshActionPlansAndHome(brand)
                    }
                }
                is ApiResult.Error -> {
                    // Rollback optimistic update on failure
                    _uiState.update {
                        it.copy(actionPlans = previousPlans, toastMessage = "Gagal menyimpan checklist: ${res.message}")
                    }
                }
            }
        }
    }

    fun updateActionPlan(planId: Int, title: String? = null, priority: String? = null, status: String? = null) {
        viewModelScope.launch {
            when (val res = repo.updateActionPlan(planId, title, priority, status)) {
                is ApiResult.Success -> {
                    val brand = _uiState.value.brandName
                    _uiState.update { it.copy(toastMessage = "Action Plan diperbarui.") }
                    if (brand.isNotBlank()) refreshActionPlansAndHome(brand)
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(toastMessage = res.message) }
                }
            }
        }
    }

    fun deleteActionPlan(planId: Int) {
        viewModelScope.launch {
            when (val res = repo.deleteActionPlan(planId)) {
                is ApiResult.Success -> {
                    val brand = _uiState.value.brandName
                    _uiState.update {
                        it.copy(
                            actionPlans = it.actionPlans.filterNot { p -> p.id == planId },
                            toastMessage = "Action Plan dihapus."
                        )
                    }
                    if (brand.isNotBlank()) refreshActionPlansAndHome(brand)
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(toastMessage = res.message) }
                }
            }
        }
    }

    private suspend fun refreshActionPlansAndHome(brand: String) {
        when (val plansRes = repo.fetchActionPlans(brand)) {
            is ApiResult.Success -> _uiState.update { it.copy(actionPlans = plansRes.data) }
            else -> {}
        }
        when (val homeRes = repo.fetchPulseHome(brand)) {
            is ApiResult.Success -> _uiState.update { it.copy(homeData = homeRes.data) }
            else -> {}
        }
    }

    // ========================================================================
    // NOTIFICATIONS, ALERTS, INSTAGRAM CONFIG & SETTINGS
    // ========================================================================

    fun markAllNotificationsRead() {
        _uiState.update { state ->
            state.copy(
                notifications = state.notifications.map { it.copy(isRead = true) },
                toastMessage = "Semua notifikasi ditandai sudah dibaca."
            )
        }
    }

    fun updateBaseUrl(newUrl: String) {
        prefs.baseUrl = newUrl
        retrofitClient.reset()
        _uiState.update { it.copy(baseUrl = prefs.baseUrl) }
        viewModelScope.launch {
            checkBackendHealthInternal()
            if (_uiState.value.isBackendLive && _uiState.value.brandName.isNotBlank()) {
                refreshAllDataInternal(_uiState.value.brandName)
            }
        }
    }

    fun updateEngine(engine: String) {
        prefs.selectedEngine = engine
        _uiState.update { it.copy(selectedEngine = engine, toastMessage = "AI Engine diubah ke ${engine.uppercase()}") }
        val brand = _uiState.value.brandName
        if (brand.isNotBlank()) {
            viewModelScope.launch {
                repo.updateBrandProfile(brand, BrandProfileUpdateRequest(defaultEngine = engine))
            }
        }
    }

    fun updateLimitPerPlatform(limit: Int) {
        val safeLimit = limit.coerceIn(1, 500)
        prefs.limitPerPlatform = safeLimit
        _uiState.update {
            it.copy(
                limitPerPlatform = safeLimit,
                toastMessage = "Batas penarikan diubah ke $safeLimit komentar/platform"
            )
        }
        val brand = _uiState.value.brandName
        if (brand.isNotBlank()) {
            viewModelScope.launch {
                repo.updateBrandProfile(brand, BrandProfileUpdateRequest(defaultLimitPerPlatform = safeLimit))
            }
        }
    }

    fun saveAlertConfig(
        enabled: Boolean,
        thresholdPct: Double,
        webhookUrl: String,
        emailTo: String
    ) {
        val brand = _uiState.value.brandName
        if (brand.isBlank()) return
        viewModelScope.launch {
            val dto = AlertConfigDto(
                brandName = brand,
                enabled = enabled,
                negativeThresholdPct = thresholdPct.coerceIn(1.0, 100.0),
                webhookUrl = webhookUrl.trim(),
                emailTo = emailTo.trim()
            )
            when (val res = repo.saveAlertConfig(dto)) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(alertConfig = res.data, toastMessage = "Konfigurasi alert disimpan!")
                }
                is ApiResult.Error -> _uiState.update { it.copy(toastMessage = res.message) }
            }
        }
    }

    fun sendTestAlert() {
        val brand = _uiState.value.brandName
        if (brand.isBlank()) return
        viewModelScope.launch {
            when (val res = repo.sendTestAlert(brand)) {
                is ApiResult.Success -> {
                    val deliverySummary = res.data.deliveries.orEmpty()
                        .joinToString("; ") { "${it.channel}: ${it.message}" }
                        .ifBlank { res.data.reason ?: "Test alert selesai diproses." }
                    _uiState.update { it.copy(toastMessage = deliverySummary) }
                    when (val logsRes = repo.fetchAlertLogs(brand)) {
                        is ApiResult.Success -> _uiState.update { it.copy(notifications = logsRes.data) }
                        else -> {}
                    }
                }
                is ApiResult.Error -> _uiState.update { it.copy(toastMessage = res.message) }
            }
        }
    }

    fun saveInstagramSession(
        sessionId: String,
        csrfToken: String,
        minDelaySec: Double? = null,
        maxDelaySec: Double? = null,
        maxReqPerMin: Int? = null
    ) {
        viewModelScope.launch {
            when (val res = repo.saveInstagramConfig(sessionId, csrfToken, minDelaySec, maxDelaySec, maxReqPerMin)) {
                is ApiResult.Success -> {
                    _uiState.update {
                        it.copy(
                            instagramConfig = res.data,
                            toastMessage = "Konfigurasi Instagram berhasil disimpan ke backend!"
                        )
                    }
                }
                is ApiResult.Error -> {
                    _uiState.update { it.copy(toastMessage = "Gagal menyimpan Instagram config: ${res.message}") }
                }
            }
        }
    }

    fun quickPredictSentiment(text: String) {
        val clean = text.trim()
        if (clean.isBlank()) return
        viewModelScope.launch {
            _uiState.update { it.copy(isQuickPredicting = true, quickPredictResult = null) }
            when (val res = repo.quickPredictSentiment(clean, _uiState.value.selectedEngine)) {
                is ApiResult.Success -> _uiState.update {
                    it.copy(isQuickPredicting = false, quickPredictResult = res.data)
                }
                is ApiResult.Error -> _uiState.update {
                    it.copy(isQuickPredicting = false, toastMessage = res.message)
                }
            }
        }
    }
}
