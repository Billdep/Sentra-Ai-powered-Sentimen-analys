package com.sentra.mobile.feature.pulse

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sentra.mobile.core.design.*
import com.sentra.mobile.core.network.FeedbackCommentDto
import com.sentra.mobile.presentation.SentraUiState
import java.time.LocalTime

@Composable
fun HomeHealthCheckScreen(
    uiState: SentraUiState,
    onOpenNotifications: () -> Unit,
    onOpenSettings: () -> Unit,
    onOpenInsights: () -> Unit,
    onOpenFeedbackExplorer: (sentimentFilter: String) -> Unit,
    onSeePriorityIssue: (crisisId: String) -> Unit,
    onOpenActionTracker: () -> Unit,
    onGeneratePlanFromHome: (issue: String, crisisId: Int?) -> Unit,
    onOpenAiFromHome: () -> Unit,
    onReplyComment: (FeedbackCommentDto) -> Unit,
    onAnalyzeAgain: () -> Unit,
    onEditSources: () -> Unit,
    onRefresh: () -> Unit
) {
    val home = uiState.homeData
    val brandTitle = home?.brand?.safeName()?.ifBlank { uiState.brandName } ?: uiState.brandName
    val brandLoc = home?.brand?.safeLocation()?.ifBlank { uiState.brandLocation } ?: uiState.brandLocation
    val unreadNotifs = uiState.notifications.any { !it.isRead }

    val hour = LocalTime.now().hour
    val greetingPrefix = when {
        hour < 11 -> "Good morning"
        hour < 15 -> "Good afternoon"
        hour < 19 -> "Good evening"
        else -> "Good night"
    }
    val displayName = uiState.userName.ifBlank { "Owner" }.substringBefore(" ")
    val avatarLetter = displayName.firstOrNull()?.uppercase() ?: "S"

    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp)
                .padding(bottom = 104.dp)
        ) {
            // 1. Header: Greeting, Business Name + Location, Bell, Avatar -> Settings (PRD Section 2 & 4)
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "$greetingPrefix, $displayName",
                        fontSize = 13.sp,
                        color = TextSecondaryLight
                    )
                    Text(
                        text = brandTitle.ifBlank { "SENTRA Pulse" },
                        fontFamily = DisplaySerif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 25.sp,
                        color = TextPrimaryLight,
                        maxLines = 1
                    )
                    val subtitleParts = buildList {
                        if (brandLoc.isNotBlank()) add(brandLoc)
                        if (!home?.lastAnalyzed.isNullOrBlank()) {
                            add("Updated ${formatIsoTimestampShort(home?.lastAnalyzed)}")
                        }
                    }
                    if (subtitleParts.isNotEmpty()) {
                        Text(
                            text = subtitleParts.joinToString(" · "),
                            fontSize = 11.sp,
                            color = TextSecondaryLight
                        )
                    }
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(CircleShape)
                            .background(Color.White)
                            .clickable { onOpenNotifications() },
                        contentAlignment = Alignment.Center
                    ) {
                        Icon(Icons.Rounded.NotificationsNone, contentDescription = "Alerts", tint = EspressoPrimary)
                        if (unreadNotifs) {
                            Box(
                                modifier = Modifier
                                    .align(Alignment.TopEnd)
                                    .padding(10.dp)
                                    .size(8.dp)
                                    .clip(CircleShape)
                                    .background(WarmOrange)
                            )
                        }
                    }

                    // Avatar -> Profile & Settings (PRD Section 2 & 48dp min touch target)
                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .clip(CircleShape)
                            .background(EspressoPrimary)
                            .semantics { contentDescription = "Settings" }
                            .clickable { onOpenSettings() },
                        contentAlignment = Alignment.Center
                    ) {
                        Text(
                            text = avatarLetter,
                            color = GoldPill,
                            fontWeight = FontWeight.Bold,
                            fontSize = 16.sp
                        )
                    }
                }
            }

            // Backend connection / model warning banner
            uiState.statusBanner?.let { banner ->
                Spacer(modifier = Modifier.height(10.dp))
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(WarmAmberBg)
                        .clickable { onOpenSettings() }
                        .padding(horizontal = 12.dp, vertical = 9.dp)
                ) {
                    Text(banner, fontSize = 11.sp, color = EspressoPrimary, fontWeight = FontWeight.Medium)
                }
            }

            // Transparent notice if last analyze returned 0 comments / platform errors
            if (!uiState.lastAnalyzeNotice.isNullOrBlank()) {
                Spacer(modifier = Modifier.height(10.dp))
                SentraCard(
                    backgroundColor = WarmAmberBg,
                    borderColor = WarmOrange.copy(alpha = 0.35f),
                    cornerRadius = 18
                ) {
                    Text("Hasil Penarikan Terakhir", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = WarmOrange)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(uiState.lastAnalyzeNotice, fontSize = 12.sp, color = TextPrimaryLight)
                    uiState.lastAnalyzePlatformStatus.forEach { ps ->
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "• ${ps.platform.orEmpty().uppercase()} (${ps.status.orEmpty()}): ${ps.message.orEmpty()}",
                            fontSize = 11.sp,
                            color = TextSecondaryLight
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "Edit Data Sources / Instagram Session →",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = EspressoPrimary,
                        modifier = Modifier.clickable { onEditSources() }
                    )
                }
            }

            // Active Async Analysis Progress
            if (uiState.isAnalyzing) {
                Spacer(modifier = Modifier.height(12.dp))
                AsyncAnalyzeProgressCard(
                    progressPct = uiState.analyzeProgress,
                    stage = uiState.analyzeStage,
                    stageMessage = uiState.analyzeStageText
                )
            }

            Spacer(modifier = Modifier.height(14.dp))

            // 2. HONEST EMPTY STATE when has_data == false (PRD 100% Real Data Integrity)
            if (home == null || !home.hasData) {
                SentraCard(cornerRadius = 24) {
                    Text(
                        text = "FIRST BUSINESS PULSE",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = WarmOrange,
                        letterSpacing = 0.8.sp
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "Belum ada data analisis tersimpan",
                        fontFamily = DisplaySerif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 21.sp,
                        color = TextPrimaryLight
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = "SENTRA Pulse hanya menampilkan data ulasan nyata. Jalankan analisis pertama untuk menghitung Business Health Score, mendeteksi isu pelanggan, dan mendapatkan rekomendasi AI.",
                        fontSize = 13.sp,
                        color = TextSecondaryLight,
                        lineHeight = 19.sp
                    )
                    val configuredPlatforms = home?.brand?.safePlatforms()
                        ?: uiState.activeBrandProfile?.safePlatforms().orEmpty()
                    if (configuredPlatforms.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(12.dp))
                        Text("SUMBER DATA TERHUBUNG", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                        Spacer(modifier = Modifier.height(6.dp))
                        configuredPlatforms.forEach { p ->
                            Text(
                                text = "• ${p.platform.replaceFirstChar { it.uppercase() }}: ${p.url}",
                                fontSize = 12.sp,
                                color = TextPrimaryLight,
                                maxLines = 1
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(16.dp))
                    Button(
                        onClick = onAnalyzeAgain,
                        enabled = !uiState.isAnalyzing,
                        modifier = Modifier.fillMaxWidth().height(52.dp),
                        shape = RoundedCornerShape(50),
                        colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary, contentColor = Color.White)
                    ) {
                        Icon(Icons.Rounded.PlayArrow, null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Run Your First Pulse", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    OutlinedButton(
                        onClick = onEditSources,
                        modifier = Modifier.fillMaxWidth().height(46.dp),
                        shape = RoundedCornerShape(50)
                    ) {
                        Text("Edit Business & Data Sources", color = EspressoPrimary, fontSize = 13.sp)
                    }
                }
            } else {
                // 3. CONDITIONAL IMPROVEMENT BANNER (PRD Closed-Loop Retention)
                home.improvementBanner?.let { imp ->
                    SentraCard(
                        backgroundColor = PositiveBg,
                        borderColor = PositiveGreen.copy(alpha = 0.35f),
                        cornerRadius = 18,
                        onClick = onOpenActionTracker
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "✓ IMPROVEMENT DETECTED",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = PositiveGreen,
                                letterSpacing = 0.6.sp
                            )
                            Text(
                                text = "View Tracker →",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = PositiveGreen
                            )
                        }
                        Spacer(modifier = Modifier.height(4.dp))
                        if (!imp.planTitle.isNullOrBlank()) {
                            Text(imp.planTitle, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimaryLight)
                            Spacer(modifier = Modifier.height(2.dp))
                        }
                        Text(imp.summary.orEmpty(), fontSize = 12.sp, color = TextPrimaryLight, lineHeight = 17.sp)
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // 4. BUSINESS HEALTH CARD (Health Score 0-100 + Pos/Neu/Neg + Total Comments)
                val health = home.health
                val sentiment = home.sentiment
                val score = health?.score ?: 0
                val statusLabel = health?.status ?: "Baseline"
                val delta = health?.delta
                val (statusBg, statusFg) = when (statusLabel) {
                    "Improving" -> PositiveBg to PositiveGreen
                    "Declining" -> NegativeBg to NegativeRed
                    "Stable" -> SoftFieldBg to EspressoPrimary
                    else -> WarmAmberBg to WarmOrange
                }

                SentraCard(cornerRadius = 26, onClick = onOpenInsights) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "BUSINESS HEALTH SCORE",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextSecondaryLight,
                            letterSpacing = 0.8.sp
                        )
                        val deltaSuffix = when {
                            delta == null -> ""
                            delta > 0 -> " (+$delta)"
                            delta < 0 -> " ($delta)"
                            else -> " (0)"
                        }
                        SentraStatusPill(
                            text = "$statusLabel$deltaSuffix",
                            backgroundColor = statusBg,
                            textColor = statusFg
                        )
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                    Row(verticalAlignment = Alignment.Bottom) {
                        Text(
                            text = "$score",
                            fontSize = 40.sp,
                            fontWeight = FontWeight.ExtraBold,
                            color = TextPrimaryLight
                        )
                        Text(
                            text = " / 100",
                            fontSize = 17.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = TextSecondaryLight,
                            modifier = Modifier.padding(bottom = 7.dp)
                        )
                        Spacer(modifier = Modifier.weight(1f))
                        Text(
                            text = "${sentiment?.totalComments ?: 0} komentar nyata",
                            fontSize = 12.sp,
                            color = TextSecondaryLight,
                            modifier = Modifier.padding(bottom = 7.dp)
                        )
                    }

                    if (!health?.summary.isNullOrBlank()) {
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = health?.summary.orEmpty(),
                            fontSize = 12.sp,
                            color = TextSecondaryLight,
                            lineHeight = 17.sp
                        )
                    }

                    Spacer(modifier = Modifier.height(14.dp))

                    // 3 Compact Sentiment Metrics (clickable -> Feedback Explorer filtered)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        SentimentMiniMetric(
                            label = "Positive",
                            pct = sentiment?.resolvedPositivePct() ?: 0,
                            count = sentiment?.positive ?: 0,
                            bg = PositiveBg,
                            fg = PositiveGreen,
                            modifier = Modifier.weight(1f),
                            onClick = { onOpenFeedbackExplorer("Positive") }
                        )
                        SentimentMiniMetric(
                            label = "Neutral",
                            pct = sentiment?.resolvedNeutralPct() ?: 0,
                            count = sentiment?.neutral ?: 0,
                            bg = SoftFieldBg,
                            fg = TextSecondaryLight,
                            modifier = Modifier.weight(1f),
                            onClick = { onOpenFeedbackExplorer("Neutral") }
                        )
                        SentimentMiniMetric(
                            label = "Negative",
                            pct = sentiment?.resolvedNegativePct() ?: 0,
                            count = sentiment?.negative ?: 0,
                            bg = NegativeBg,
                            fg = NegativeRed,
                            modifier = Modifier.weight(1f),
                            onClick = { onOpenFeedbackExplorer("Negative") }
                        )
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                // 5. NEEDS YOUR ATTENTION CARD (Dark Espresso accent)
                val attention = home.needsAttention
                if (attention != null) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(22.dp))
                            .background(EspressoPrimary)
                            .clickable {
                                attention.crisisId?.let { onSeePriorityIssue(it) }
                            }
                            .padding(18.dp)
                    ) {
                        Column {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "NEEDS YOUR ATTENTION",
                                    fontSize = 10.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = GoldAccent,
                                    letterSpacing = 0.8.sp
                                )
                                SentraStatusPill(
                                    text = "${attention.severity ?: "High"} · ${attention.mentions} mentions",
                                    backgroundColor = Color(0xFF44271A),
                                    textColor = GoldPill
                                )
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = attention.issue.orEmpty(),
                                fontSize = 18.sp,
                                fontWeight = FontWeight.Bold,
                                color = Color.White,
                                lineHeight = 23.sp
                            )
                            if (!attention.summary.isNullOrBlank()) {
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = attention.summary,
                                    fontSize = 12.sp,
                                    color = TextSecondaryDark,
                                    lineHeight = 17.sp
                                )
                            }
                            Spacer(modifier = Modifier.height(14.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "${attention.platform.orEmpty()} · ${attention.trendLabel.orEmpty()}",
                                    fontSize = 11.sp,
                                    color = TextSecondaryDark,
                                    modifier = Modifier.weight(1f)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Box(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(50))
                                        .background(GoldPill)
                                        .clickable {
                                            attention.crisisId?.let { onSeePriorityIssue(it) }
                                        }
                                        .padding(horizontal = 14.dp, vertical = 8.dp)
                                ) {
                                    Text(
                                        text = "Investigate Issue  →",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = EspressoPrimary
                                    )
                                }
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // 6. YOUR BUSINESS HIGHLIGHTS (from home.highlights)
                val highlights = home.highlights.orEmpty().filter { !it.text.isNullOrBlank() }
                if (highlights.isNotEmpty()) {
                    SentraCard(cornerRadius = 22) {
                        Text(
                            text = "YOUR BUSINESS HIGHLIGHTS",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextSecondaryLight,
                            letterSpacing = 0.7.sp
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        highlights.forEachIndexed { idx, hl ->
                            val isPos = hl.type.equals("positive", ignoreCase = true)
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                verticalAlignment = Alignment.Top
                            ) {
                                Icon(
                                    imageVector = if (isPos) Icons.Rounded.CheckCircle else Icons.Rounded.ErrorOutline,
                                    contentDescription = null,
                                    tint = if (isPos) PositiveGreen else WarmOrange,
                                    modifier = Modifier.size(16.dp).padding(top = 2.dp)
                                )
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = hl.text.orEmpty(),
                                    fontSize = 13.sp,
                                    color = TextPrimaryLight,
                                    lineHeight = 18.sp
                                )
                            }
                            if (idx < highlights.lastIndex) {
                                Spacer(modifier = Modifier.height(8.dp))
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // 7. RECOMMENDED ACTION CARD (connected to Action Tracker / AI)
                val rec = home.recommendedAction
                if (rec != null) {
                    SentraCard(
                        cornerRadius = 22,
                        onClick = {
                            when (rec.type) {
                                "existing_plan" -> onOpenActionTracker()
                                "suggested_action" -> {
                                    val issueName = rec.relatedIssue.orEmpty()
                                    if (issueName.isNotBlank()) {
                                        onGeneratePlanFromHome(issueName, rec.crisisId?.toIntOrNull())
                                    } else {
                                        onOpenActionTracker()
                                    }
                                }
                                else -> onOpenAiFromHome()
                            }
                        }
                    ) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "RECOMMENDED ACTION",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = WarmOrange,
                                letterSpacing = 0.7.sp
                            )
                            if (rec.progressPct != null) {
                                Text(
                                    text = "${rec.progressPct}% done",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = PositiveGreen
                                )
                            } else if (home.activeActionPlansCount > 0) {
                                Text(
                                    text = "${home.activeActionPlansCount} active plan(s)",
                                    fontSize = 11.sp,
                                    fontWeight = FontWeight.SemiBold,
                                    color = TextSecondaryLight
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = rec.title.orEmpty(),
                            fontSize = 15.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimaryLight,
                            lineHeight = 20.sp
                        )
                        if (!rec.relatedIssue.isNullOrBlank()) {
                            Spacer(modifier = Modifier.height(2.dp))
                            Text(
                                text = "Terkait: ${rec.relatedIssue}",
                                fontSize = 12.sp,
                                color = TextSecondaryLight
                            )
                        }
                        if (rec.progressPct != null) {
                            Spacer(modifier = Modifier.height(10.dp))
                            LinearProgressIndicator(
                                progress = { (rec.progressPct / 100f).coerceIn(0f, 1f) },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(6.dp)
                                    .clip(RoundedCornerShape(50)),
                                color = EspressoPrimary,
                                trackColor = SoftFieldBg
                            )
                        }
                        Spacer(modifier = Modifier.height(12.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "${rec.ctaLabel.orEmpty().ifBlank { "View Action Plan" }} →",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.Bold,
                                color = EspressoPrimary
                            )
                            Text(
                                text = "Action Tracker (${uiState.actionPlans.size})",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = WarmOrange,
                                modifier = Modifier.clickable { onOpenActionTracker() }
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // 8. RECENT CUSTOMER FEEDBACK (real comments + quick reply + view all)
                val recent = home.recentFeedback.orEmpty()
                if (recent.isNotEmpty()) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "RECENT FEEDBACK",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextSecondaryLight,
                            letterSpacing = 0.7.sp
                        )
                        Text(
                            text = "Explore all (${uiState.allFeedback.size.coerceAtLeast(recent.size)})",
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = WarmOrange,
                            modifier = Modifier.clickable { onOpenFeedbackExplorer("All") }
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))

                    recent.take(3).forEach { comment ->
                        val (sBg, sFg) = when (comment.sentiment) {
                            "Positive" -> PositiveBg to PositiveGreen
                            "Negative" -> NegativeBg to NegativeRed
                            else -> SoftFieldBg to TextSecondaryLight
                        }
                        SentraCard(cornerRadius = 18) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "${comment.user.orEmpty()} · ${comment.platform.orEmpty()}",
                                    fontSize = 12.sp,
                                    color = TextSecondaryLight,
                                    modifier = Modifier.weight(1f),
                                    maxLines = 1
                                )
                                SentraStatusPill(
                                    text = comment.sentiment ?: "Neutral",
                                    backgroundColor = sBg,
                                    textColor = sFg
                                )
                            }
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = "\"${comment.text.orEmpty()}\"",
                                fontSize = 13.sp,
                                color = TextPrimaryLight,
                                lineHeight = 19.sp
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = comment.issueLabel ?: comment.relativeTime.orEmpty(),
                                    fontSize = 11.sp,
                                    color = TextSecondaryLight
                                )
                                Text(
                                    text = "Reply with AI",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = EspressoPrimary,
                                    modifier = Modifier.clickable { onReplyComment(comment) }
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                    }
                    Spacer(modifier = Modifier.height(6.dp))
                }

                // 9. PLATFORM STATUS SUMMARY (transparent scraping status)
                val pStatuses = home.platformStatus.orEmpty()
                if (pStatuses.isNotEmpty()) {
                    SentraCard(cornerRadius = 18) {
                        Text(
                            text = "DATA SOURCE STATUS",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextSecondaryLight,
                            letterSpacing = 0.7.sp
                        )
                        Spacer(modifier = Modifier.height(8.dp))
                        pStatuses.forEach { ps ->
                            val (pBg, pFg) = when (ps.status) {
                                "ok" -> PositiveBg to PositiveGreen
                                "error" -> NegativeBg to NegativeRed
                                else -> WarmAmberBg to WarmOrange
                            }
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(vertical = 4.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = ps.platform.orEmpty().replaceFirstChar { it.uppercase() },
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.SemiBold,
                                        color = TextPrimaryLight
                                    )
                                    Text(
                                        text = ps.message.orEmpty(),
                                        fontSize = 11.sp,
                                        color = TextSecondaryLight,
                                        maxLines = 2
                                    )
                                }
                                Spacer(modifier = Modifier.width(8.dp))
                                SentraStatusPill(
                                    text = "${ps.status ?: "-"} (${ps.count})",
                                    backgroundColor = pBg,
                                    textColor = pFg
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // 10. Primary Bottom Actions: Analyze Business Again + Sync Refresh
                if (!uiState.isAnalyzing) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Button(
                            onClick = onAnalyzeAgain,
                            modifier = Modifier.weight(1f).height(50.dp),
                            shape = RoundedCornerShape(50),
                            colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary, contentColor = Color.White)
                        ) {
                            Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Analyze Business Again", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                        }
                        IconButton(
                            onClick = onRefresh,
                            enabled = !uiState.isRefreshing,
                            modifier = Modifier
                                .size(50.dp)
                                .clip(CircleShape)
                                .background(Color.White)
                        ) {
                            if (uiState.isRefreshing) {
                                CircularProgressIndicator(
                                    color = EspressoPrimary,
                                    strokeWidth = 2.dp,
                                    modifier = Modifier.size(18.dp)
                                )
                            } else {
                                Icon(Icons.Rounded.Sync, contentDescription = "Refresh cache", tint = EspressoPrimary)
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SentimentMiniMetric(
    label: String,
    pct: Int,
    count: Int,
    bg: Color,
    fg: Color,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(bg)
            .clickable { onClick() }
            .padding(horizontal = 10.dp, vertical = 10.dp),
        horizontalAlignment = Alignment.Start
    ) {
        Text(label, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = fg)
        Spacer(modifier = Modifier.height(2.dp))
        Text("$pct%", fontSize = 18.sp, fontWeight = FontWeight.ExtraBold, color = fg)
        Text("$count ulasan", fontSize = 10.sp, color = fg.copy(alpha = 0.85f))
    }
}
