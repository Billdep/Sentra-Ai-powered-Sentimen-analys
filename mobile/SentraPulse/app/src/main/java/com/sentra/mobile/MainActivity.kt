package com.sentra.mobile

import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.ime
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.currentBackStackEntryAsState
import androidx.navigation.compose.rememberNavController
import com.sentra.mobile.core.design.CustomerReplyBottomSheet
import com.sentra.mobile.core.design.SentraFloatingBottomBar
import com.sentra.mobile.core.design.SentraTab
import com.sentra.mobile.core.design.SentraTheme
import com.sentra.mobile.feature.actiontracker.ActionTrackerScreen
import com.sentra.mobile.feature.assistant.AiAssistantScreen
import com.sentra.mobile.feature.auth.LoginScreen
import com.sentra.mobile.feature.auth.SignUpScreen
import com.sentra.mobile.feature.auth.SplashScreen
import com.sentra.mobile.feature.insights.InsightsScreen
import com.sentra.mobile.feature.monitor.IssueDetailScreen
import com.sentra.mobile.feature.monitor.MonitorScreen
import com.sentra.mobile.feature.notifications.NotificationsScreen
import com.sentra.mobile.feature.onboarding.SetupWorkspaceScreen
import com.sentra.mobile.feature.pulse.FeedbackExplorerScreen
import com.sentra.mobile.feature.pulse.HomeHealthCheckScreen
import com.sentra.mobile.feature.settings.SettingsScreen
import com.sentra.mobile.presentation.SentraViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            SentraTheme {
                SentraApp()
            }
        }
    }
}

@Composable
fun SentraApp(vm: SentraViewModel = viewModel()) {
    val navController = rememberNavController()
    val uiState by vm.uiState.collectAsState()
    val context = LocalContext.current

    // User-facing toast feedback
    LaunchedEffect(uiState.toastMessage) {
        uiState.toastMessage?.let { msg ->
            Toast.makeText(context, msg, Toast.LENGTH_SHORT).show()
            vm.clearToast()
        }
    }

    // PRD Section 3.1: Splash Screen while checking /health & /auth/me
    if (uiState.isInitializing) {
        SplashScreen(baseUrl = uiState.baseUrl)
        return
    }

    val startDestination = remember {
        when {
            !vm.prefs.hasSession -> "login"
            !vm.prefs.isSetupComplete -> "setup"
            else -> SentraTab.Pulse.route
        }
    }

    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route ?: startDestination

    val isKeyboardOpen = WindowInsets.ime.asPaddingValues().calculateBottomPadding() > 0.dp
    // Bottom bar shown only on the 4 PRD top-level tabs
    val showBottomBar = (currentRoute in listOf(
        SentraTab.Pulse.route,
        SentraTab.Issues.route,
        SentraTab.Insights.route,
        SentraTab.AI.route
    )) && !isKeyboardOpen

    val isDarkBottomBar = currentRoute == SentraTab.AI.route

    val activeTab = when (currentRoute) {
        SentraTab.Issues.route -> SentraTab.Issues
        SentraTab.Insights.route -> SentraTab.Insights
        SentraTab.AI.route -> SentraTab.AI
        else -> SentraTab.Pulse
    }

    fun navigateToTab(tab: SentraTab) {
        if (tab == SentraTab.Pulse) {
            if (!navController.popBackStack(SentraTab.Pulse.route, inclusive = false)) {
                navController.navigate(SentraTab.Pulse.route) {
                    popUpTo(0) { inclusive = true }
                }
            }
        } else {
            navController.navigate(tab.route) {
                popUpTo(SentraTab.Pulse.route) { saveState = true }
                launchSingleTop = true
                restoreState = true
            }
        }
    }

    Box(modifier = Modifier.fillMaxSize()) {
        NavHost(
            navController = navController,
            startDestination = startDestination
        ) {
            // 1. Auth & Onboarding Flow (Email/Password MVP + optional Continue without login)
            composable("login") {
                LoginScreen(
                    isLoading = uiState.isLoading,
                    isBackendLive = uiState.isBackendLive,
                    baseUrl = uiState.baseUrl,
                    healthMessage = uiState.healthCheckMessage,
                    onUpdateBaseUrl = { url -> vm.updateBaseUrl(url) },
                    onLogin = { email, pass ->
                        vm.login(email, pass) { hasBrand ->
                            val next = if (hasBrand) SentraTab.Pulse.route else "setup"
                            navController.navigate(next) {
                                popUpTo("login") { inclusive = true }
                            }
                        }
                    },
                    onContinueWithoutLogin = {
                        vm.continueWithoutLogin { hasBrand ->
                            val next = if (hasBrand) SentraTab.Pulse.route else "setup"
                            navController.navigate(next) {
                                popUpTo("login") { inclusive = true }
                            }
                        }
                    },
                    onGoToSignUp = { navController.navigate("signup") }
                )
            }

            composable("signup") {
                SignUpScreen(
                    isLoading = uiState.isLoading,
                    onSignUp = { name, email, pass ->
                        vm.signUp(name, email, pass) {
                            navController.navigate("setup") {
                                popUpTo("login") { inclusive = true }
                            }
                        }
                    },
                    onGoToLogin = { navController.popBackStack() }
                )
            }

            // 2. Business Profile & Real Sources Setup (Edit or First-Time)
            composable("setup") {
                SetupWorkspaceScreen(
                    uiState = uiState,
                    isCreateNewMode = false,
                    onBack = {
                        if (!navController.popBackStack()) {
                            navController.navigate("login")
                        }
                    },
                    onSaveAndAnalyze = { brand, category, location, positioning, sources, runNow ->
                        vm.saveWorkspaceAndAnalyze(brand, category, location, positioning, sources, runNow) {
                            navController.navigate(SentraTab.Pulse.route) {
                                popUpTo("setup") { inclusive = true }
                            }
                        }
                    }
                )
            }

            composable("setup_new") {
                SetupWorkspaceScreen(
                    uiState = uiState,
                    isCreateNewMode = true,
                    onBack = { navController.popBackStack() },
                    onSaveAndAnalyze = { brand, category, location, positioning, sources, runNow ->
                        vm.saveWorkspaceAndAnalyze(brand, category, location, positioning, sources, runNow) {
                            navController.navigate(SentraTab.Pulse.route) {
                                popUpTo(SentraTab.Pulse.route) { inclusive = true }
                            }
                        }
                    }
                )
            }

            // 3. TAB 1 — Pulse Home (Screen 1)
            composable(SentraTab.Pulse.route) {
                HomeHealthCheckScreen(
                    uiState = uiState,
                    onOpenNotifications = { navController.navigate("notifications") },
                    onOpenSettings = { navController.navigate("settings") },
                    onOpenInsights = { navigateToTab(SentraTab.Insights) },
                    onOpenFeedbackExplorer = { filter ->
                        vm.setFeedbackInitialFilter(filter)
                        navController.navigate("feedback_explorer")
                    },
                    onSeePriorityIssue = { crisisId ->
                        vm.openIssueDetail(crisisId)
                        navController.navigate("issue_detail")
                    },
                    onOpenActionTracker = { navController.navigate("action_tracker") },
                    onGeneratePlanFromHome = { issue, crisisId ->
                        vm.generateActionPlanForIssue(issue, crisisId) {
                            navController.navigate("action_tracker")
                        }
                    },
                    onOpenAiFromHome = { navigateToTab(SentraTab.AI) },
                    onReplyComment = { comment -> vm.openReplySheet(comment) },
                    onAnalyzeAgain = { vm.runAsyncAnalysisJob() },
                    onEditSources = { navController.navigate("setup") },
                    onRefresh = { vm.refreshAllData() }
                )
            }

            // 3a. Feedback Explorer (from tapping Pos/Neu/Neg % or Explore all on Home)
            composable("feedback_explorer") {
                FeedbackExplorerScreen(
                    uiState = uiState,
                    onBack = { navController.popBackStack() },
                    onReplyComment = { comment -> vm.openReplySheet(comment) }
                )
            }

            // 4. TAB 2 — Issue Radar (Screen 2)
            composable(SentraTab.Issues.route) {
                MonitorScreen(
                    uiState = uiState,
                    onSelectIssue = { crisisId ->
                        vm.openIssueDetail(crisisId)
                        navController.navigate("issue_detail")
                    }
                )
            }

            // 4a. Issue Detail (Screen 3)
            composable("issue_detail") {
                IssueDetailScreen(
                    detail = uiState.selectedIssueDetail,
                    isLoading = uiState.isLoadingIssueDetail,
                    errorMessage = uiState.issueDetailError,
                    isMutatingPlan = uiState.isMutatingActionPlan,
                    onBack = { navController.popBackStack() },
                    onUpdateStatus = { newStatus, resolution ->
                        uiState.selectedIssueDetail?.id?.let { id ->
                            vm.updateIssueStatus(id, newStatus, resolution)
                        }
                    },
                    onReplyEvidence = { comment -> vm.openReplySheet(comment) },
                    onAskSentraAboutThis = { issue ->
                        vm.askAssistant(
                            message = "Bantu saya memahami akar penyebab dan langkah perbaikan untuk keluhan: $issue",
                            entryContext = "issue",
                            focusIssue = issue
                        )
                        navigateToTab(SentraTab.AI)
                    },
                    onGenerateActionPlan = { issue, crisisId ->
                        vm.generateActionPlanForIssue(issue, crisisId) {
                            navController.navigate("action_tracker")
                        }
                    },
                    onOpenActionTracker = { navController.navigate("action_tracker") }
                )
            }

            // 5. TAB 3 — Clickable Insights (Screen 4)
            composable(SentraTab.Insights.route) {
                InsightsScreen(
                    uiState = uiState,
                    onSelectDays = { days -> vm.loadInsights(days) },
                    onTapTrendPoint = { runId -> vm.openRunDrilldown(runId) },
                    onDismissDrilldown = { vm.closeRunDrilldown() },
                    onReplyFromDrilldown = { comment -> vm.openReplySheet(comment) },
                    onExplainTrendWithAi = { runId ->
                        vm.askAssistant(
                            message = "Jelaskan tren sentimen ${uiState.insightsDays} hari terakhir dan apa penyebab perubahan utamanya.",
                            entryContext = "trend",
                            contextRunId = runId
                        )
                        navigateToTab(SentraTab.AI)
                    }
                )
            }

            // 6. TAB 4 — Ask SENTRA AI Assistant (Screen 5)
            composable(SentraTab.AI.route) {
                AiAssistantScreen(
                    uiState = uiState,
                    onAskQuestion = { q -> vm.askAssistant(q, entryContext = "general") },
                    onStartNewChat = { vm.startNewConversation() },
                    onOpenConversation = { cid -> vm.openConversation(cid) },
                    onDeleteConversation = { cid -> vm.deleteConversation(cid) },
                    onSaveSuggestedPlan = { suggested ->
                        vm.saveSuggestedActionPlan(suggested) {
                            navController.navigate("action_tracker")
                        }
                    },
                    onOpenActionTracker = { navController.navigate("action_tracker") }
                )
            }

            // 7. Action Tracker (Screen 6 — Closed-Loop Retention)
            composable("action_tracker") {
                ActionTrackerScreen(
                    uiState = uiState,
                    onBack = { navController.popBackStack() },
                    onToggleItem = { planId, itemId -> vm.toggleActionItem(planId, itemId) },
                    onCreatePlan = { title, relatedIssue, priority, items ->
                        vm.createActionPlan(title, items, relatedIssue, priority)
                    },
                    onUpdatePlanStatus = { planId, status ->
                        vm.updateActionPlan(planId = planId, status = status)
                    },
                    onDeletePlan = { planId -> vm.deleteActionPlan(planId) },
                    onAnalyzeAgain = { vm.runAsyncAnalysisJob() },
                    onAskAiHelp = {
                        vm.askAssistant(
                            message = "Bantu saya menyusun prioritas eksekusi Action Plan yang sedang aktif agar keluhan pelanggan cepat menurun.",
                            entryContext = "action_plan"
                        )
                        navigateToTab(SentraTab.AI)
                    }
                )
            }

            // 8. Alert Logs / Notifications
            composable("notifications") {
                NotificationsScreen(
                    notifications = uiState.notifications,
                    onBack = { navController.popBackStack() },
                    onMarkAllRead = { vm.markAllNotificationsRead() },
                    onOpenAlertSettings = { navController.navigate("settings") }
                )
            }

            // 9. Profile & Settings (accessed from Home Avatar per PRD Section 2)
            composable("settings") {
                SettingsScreen(
                    uiState = uiState,
                    onBack = { navController.popBackStack() },
                    onSelectBrand = { brand -> vm.selectBrand(brand) },
                    onEditWorkspace = { navController.navigate("setup") },
                    onAddNewBusiness = { navController.navigate("setup_new") },
                    onUpdateBaseUrl = { url -> vm.updateBaseUrl(url) },
                    onSelectEngine = { eng -> vm.updateEngine(eng) },
                    onSelectLimitPerPlatform = { limit -> vm.updateLimitPerPlatform(limit) },
                    onSaveAlertConfig = { enabled, threshold, webhook, email ->
                        vm.saveAlertConfig(enabled, threshold, webhook, email)
                    },
                    onSendTestAlert = { vm.sendTestAlert() },
                    onSaveInstagramSession = { sid, csrf, minD, maxD, maxReq ->
                        vm.saveInstagramSession(sid, csrf, minD, maxD, maxReq)
                    },
                    onQuickPredict = { txt -> vm.quickPredictSentiment(txt) },
                    onLogout = {
                        vm.logout {
                            navController.navigate("login") {
                                popUpTo(0) { inclusive = true }
                            }
                        }
                    }
                )
            }
        }

        // Global Customer Reply Bottom Sheet (POST /assistant/reply)
        uiState.replyTargetComment?.let { target ->
            CustomerReplyBottomSheet(
                comment = target,
                selectedTone = uiState.selectedReplyTone,
                isGenerating = uiState.isGeneratingReply,
                replyResult = uiState.replyResult,
                errorMessage = uiState.replyError,
                onSelectTone = { tone -> vm.generateReplyForTarget(tone) },
                onDismiss = { vm.closeReplySheet() }
            )
        }

        // Floating 4-Tab Pill Bottom Bar (PRD Section 2)
        if (showBottomBar) {
            SentraFloatingBottomBar(
                currentTab = activeTab,
                onSelectTab = { tab -> navigateToTab(tab) },
                darkMode = isDarkBottomBar,
                modifier = Modifier.align(Alignment.BottomCenter)
            )
        }
    }
}
