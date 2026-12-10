package com.sentra.mobile.feature.insights

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Reply
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sentra.mobile.core.design.*
import com.sentra.mobile.core.network.FeedbackCommentDto
import com.sentra.mobile.core.network.TrendPointDto
import com.sentra.mobile.presentation.SentraUiState

/**
 * Screen 4: Clickable Insights (GET /pulse/insights & GET /pulse/insights/run/{run_id})
 * strictly matching PRD_SENTRA_PULSE_MOBILE.md Section 4 & pulse_engine.py v2.5.0.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun InsightsScreen(
    uiState: SentraUiState,
    onSelectDays: (Int) -> Unit,
    onTapTrendPoint: (runId: Int) -> Unit,
    onDismissDrilldown: () -> Unit,
    onReplyFromDrilldown: (FeedbackCommentDto) -> Unit,
    onExplainTrendWithAi: (runId: Int?) -> Unit
) {
    val insights = uiState.insightsData
    val latest = insights?.latestSummary
    val comp = insights?.comparison
    val points = insights?.trendPoints.orEmpty()
    val topics = insights?.topTopics.orEmpty()
    val platforms = insights?.platformBreakdown.orEmpty()

    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp)
                .padding(bottom = 104.dp)
        ) {
            // Header + 7D / 30D / 90D period chips
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Insights",
                        fontFamily = DisplaySerif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 26.sp,
                        color = TextPrimaryLight
                    )
                    Text(
                        text = listOfNotNull(
                            uiState.brandName.takeIf { it.isNotBlank() },
                            uiState.brandLocation.takeIf { it.isNotBlank() }
                        ).joinToString(" · "),
                        fontSize = 12.sp,
                        color = TextSecondaryLight,
                        maxLines = 1
                    )
                }

                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(SoftFieldBg)
                        .padding(3.dp),
                    horizontalArrangement = Arrangement.spacedBy(2.dp)
                ) {
                    listOf(7 to "7D", 30 to "30D", 90 to "90D").forEach { (days, label) ->
                        val active = uiState.insightsDays == days
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(50))
                                .background(if (active) EspressoPrimary else Color.Transparent)
                                .clickable { onSelectDays(days) }
                                .padding(horizontal = 12.dp, vertical = 6.dp)
                        ) {
                            Text(
                                text = label,
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (active) Color.White else TextSecondaryLight
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Honest empty state if no analysis runs exist in selected window
            if (insights == null || insights.totalRuns == 0 || latest == null) {
                SentraCard(cornerRadius = 22) {
                    Text(
                        text = "Belum ada data tren (${uiState.insightsDays} hari)",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimaryLight
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "Jalankan analisis di tab Pulse untuk merekam riwayat Health Score dan tren sentimen pelanggan dari waktu ke waktu.",
                        fontSize = 13.sp,
                        color = TextSecondaryLight,
                        lineHeight = 18.sp
                    )
                }
            } else {
                // 1. Period Comparison Card (PRD Section 4 Screen 4)
                if (comp != null) {
                    SentraCard(cornerRadius = 22) {
                        Text(
                            text = "PERIOD COMPARISON (TERBARU VS SEBELUMNYA)",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = WarmOrange,
                            letterSpacing = 0.7.sp
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(10.dp)
                        ) {
                            ComparisonMetricTile(
                                title = "Positive",
                                value = "${comp.positiveBeforePct}% → ${comp.positiveAfterPct}%",
                                delta = formatSignedDelta(comp.positiveDeltaPp, "pp"),
                                isGood = comp.positiveDeltaPp >= 0,
                                modifier = Modifier.weight(1f)
                            )
                            ComparisonMetricTile(
                                title = "Health Score",
                                value = "${comp.healthBefore} → ${comp.healthAfter}",
                                delta = formatSignedDelta(comp.healthDelta, " pts"),
                                isGood = comp.healthDelta >= 0,
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // 2. Clickable Sentiment Trend Chart Card
                SentraCard(cornerRadius = 24) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "SENTIMENT & HEALTH TREND",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextSecondaryLight,
                            letterSpacing = 0.7.sp
                        )
                        SentraStatusPill(
                            text = "${insights.totalRuns} run(s) · ${uiState.insightsDays}d",
                            backgroundColor = SoftFieldBg,
                            textColor = EspressoPrimary
                        )
                    }

                    Spacer(modifier = Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(verticalAlignment = Alignment.Bottom) {
                            Text(
                                text = "${latest.healthScore}",
                                fontSize = 32.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = TextPrimaryLight
                            )
                            Text(
                                text = "/100",
                                fontSize = 14.sp,
                                color = TextSecondaryLight,
                                modifier = Modifier.padding(bottom = 5.dp)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Text(
                                text = "Pos ${latest.positivePct}% · Neg ${latest.negativePct}%",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = PositiveGreen,
                                modifier = Modifier.padding(bottom = 6.dp)
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                        LegendDot("Health", EspressoPrimary)
                        LegendDot("Positive %", PositiveGreen)
                        LegendDot("Negative %", NegativeRed)
                    }

                    Spacer(modifier = Modifier.height(14.dp))
                    SentimentTrendChart(points = points)
                    Spacer(modifier = Modifier.height(12.dp))

                    // Clickable data point pills for reliable touch drilldown
                    Text(
                        text = "Tap titik analisis di bawah untuk melihat bukti komentar & AI summary periode tersebut:",
                        fontSize = 11.sp,
                        color = TextSecondaryLight
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    Row(
                        modifier = Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp)
                    ) {
                        points.forEach { pt ->
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(SoftFieldBg)
                                    .clickable { onTapTrendPoint(pt.runId) }
                                    .padding(horizontal = 12.dp, vertical = 8.dp)
                            ) {
                                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                                    Text(
                                        text = pt.shortDateLabel(),
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = EspressoPrimary
                                    )
                                    Text(
                                        text = "Score ${pt.healthScore} · ${pt.totalComments} cmt",
                                        fontSize = 10.sp,
                                        color = TextSecondaryLight
                                    )
                                }
                            }
                        }
                    }

                    if (uiState.isLoadingDrilldown) {
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            CircularProgressIndicator(
                                color = EspressoPrimary,
                                strokeWidth = 2.dp,
                                modifier = Modifier.size(15.dp)
                            )
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("Memuat detail snapshot run...", fontSize = 12.sp, color = TextSecondaryLight)
                        }
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                // 3. Top Customer Topics (mentions + real calculated share %)
                val totalTopicMentions = topics.sumOf { it.mentions }.coerceAtLeast(1)
                SentraCard(cornerRadius = 22) {
                    Text(
                        text = "TOP CUSTOMER COMPLAINT TOPICS",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextSecondaryLight,
                        letterSpacing = 0.7.sp
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    if (topics.isEmpty()) {
                        Text(
                            text = "Tidak ada topik keluhan negatif pada analisis terbaru.",
                            fontSize = 12.sp,
                            color = TextSecondaryLight
                        )
                    } else {
                        val barColors = listOf(NegativeRed, WarmOrange, EspressoPrimary, PositiveGreen)
                        topics.forEachIndexed { idx, topic ->
                            val pct = ((topic.mentions * 100) / totalTopicMentions).coerceIn(1, 100)
                            val color = barColors[idx % barColors.size]
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(
                                    text = topic.topic.orEmpty(),
                                    fontSize = 13.sp,
                                    color = TextPrimaryLight,
                                    fontWeight = FontWeight.SemiBold,
                                    modifier = Modifier.weight(1f)
                                )
                                Text(
                                    text = "${topic.mentions} (${pct}%)",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = color
                                )
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            LinearProgressIndicator(
                                progress = { (pct / 100f).coerceIn(0.04f, 1f) },
                                modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(50)),
                                color = color,
                                trackColor = SoftFieldBg
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                        }
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                // 4. Platform Breakdown (YouTube, Google, Instagram, X)
                SentraCard(cornerRadius = 22) {
                    Text(
                        text = "PLATFORM BREAKDOWN",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextSecondaryLight,
                        letterSpacing = 0.7.sp
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    if (platforms.isEmpty()) {
                        Text(
                            text = "Belum ada breakdown platform.",
                            fontSize = 12.sp,
                            color = TextSecondaryLight
                        )
                    } else {
                        platforms.entries.forEachIndexed { idx, (platform, stats) ->
                            val posPct = (stats.positiveRatio * 100).toInt()
                            val negPct = (stats.negativeRatio * 100).toInt()
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(vertical = 6.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = platform.replaceFirstChar { it.uppercase() },
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimaryLight
                                    )
                                    Text(
                                        text = "${stats.totalComments} komentar · +${stats.positive} / =${stats.neutral} / -${stats.negative}",
                                        fontSize = 11.sp,
                                        color = TextSecondaryLight
                                    )
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    SentraStatusPill(
                                        text = "Pos $posPct%",
                                        backgroundColor = PositiveBg,
                                        textColor = PositiveGreen
                                    )
                                    SentraStatusPill(
                                        text = "Neg $negPct%",
                                        backgroundColor = NegativeBg,
                                        textColor = NegativeRed
                                    )
                                }
                            }
                            if (idx < platforms.size - 1) {
                                HorizontalDivider(color = SubtleBorder)
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(16.dp))

                // CTA: Explain this trend with AI
                Button(
                    onClick = { onExplainTrendWithAi(points.lastOrNull()?.runId) },
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary, contentColor = Color.White)
                ) {
                    Icon(Icons.Rounded.AutoAwesome, contentDescription = null, tint = GoldPill, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Explain This Trend with AI", fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                }
            }
        }
    }

    // Clickable Run Drilldown Bottom Sheet (GET /pulse/insights/run/{run_id})
    uiState.selectedRunDrilldown?.let { drill ->
        ModalBottomSheet(
            onDismissRequest = onDismissDrilldown,
            containerColor = CreamBackground
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 32.dp)
            ) {
                Text(
                    text = "Run #${drill.runId} · ${formatIsoTimestampShort(drill.meta?.lastUpdated)}",
                    fontFamily = DisplaySerif,
                    fontWeight = FontWeight.Bold,
                    fontSize = 20.sp,
                    color = TextPrimaryLight
                )
                Spacer(modifier = Modifier.height(6.dp))

                drill.summary?.let { s ->
                    Text(
                        text = "Total ${s.totalComments} komentar · Pos ${s.resolvedPositivePct()}% · Neu ${s.resolvedNeutralPct()}% · Neg ${s.resolvedNegativePct()}% · Health ${drill.meta?.healthScore ?: "-"}",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = EspressoPrimary
                    )
                }

                val md = drill.aiSummary?.analysisMarkdown.orEmpty()
                if (md.isNotBlank()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    SentraCard(cornerRadius = 16) {
                        Text("AI SUMMARY", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = WarmOrange)
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = md.replace("### ", "").replace("## ", "").replace("**", ""),
                            fontSize = 12.sp,
                            color = TextPrimaryLight,
                            lineHeight = 18.sp
                        )
                    }
                }

                val topIssues = drill.topIssues.orEmpty()
                if (topIssues.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Text("TOP ISSUES", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                    Spacer(modifier = Modifier.height(6.dp))
                    topIssues.forEach { issue ->
                        Text(
                            text = "• ${issue.issue.orEmpty()} (${issue.mentions} mentions · ${issue.severity ?: "-"})",
                            fontSize = 13.sp,
                            color = TextPrimaryLight
                        )
                    }
                }

                val negs = drill.negativeFeedback.orEmpty()
                if (negs.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Text("NEGATIVE FEEDBACK (${negs.size})", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = NegativeRed)
                    Spacer(modifier = Modifier.height(6.dp))
                    negs.take(8).forEach { cm ->
                        SentraCard(cornerRadius = 14) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = "${cm.user.orEmpty()} · ${cm.platform.orEmpty()}",
                                    fontSize = 11.sp,
                                    color = TextSecondaryLight,
                                    modifier = Modifier.weight(1f)
                                )
                                Row(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(50))
                                        .background(EspressoPrimary)
                                        .clickable {
                                            onDismissDrilldown()
                                            onReplyFromDrilldown(cm)
                                        }
                                        .padding(horizontal = 10.dp, vertical = 4.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.AutoMirrored.Rounded.Reply, null, tint = GoldPill, modifier = Modifier.size(12.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Reply", fontSize = 10.sp, color = Color.White, fontWeight = FontWeight.Bold)
                                }
                            }
                            Spacer(modifier = Modifier.height(4.dp))
                            Text("\"${cm.text.orEmpty()}\"", fontSize = 12.sp, color = TextPrimaryLight, lineHeight = 17.sp)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))
                Button(
                    onClick = {
                        val runId = drill.runId
                        onDismissDrilldown()
                        onExplainTrendWithAi(runId)
                    },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary)
                ) {
                    Text("Explain This Run with SENTRA AI")
                }
            }
        }
    }
}

private fun formatSignedDelta(value: Int, suffix: String): String = when {
    value > 0 -> "+$value$suffix"
    value < 0 -> "$value$suffix"
    else -> "0$suffix"
}

@Composable
private fun ComparisonMetricTile(
    title: String,
    value: String,
    delta: String,
    isGood: Boolean,
    modifier: Modifier = Modifier
) {
    Column(
        modifier = modifier
            .clip(RoundedCornerShape(16.dp))
            .background(SoftFieldBg)
            .padding(12.dp)
    ) {
        Text(title, fontSize = 11.sp, color = TextSecondaryLight, fontWeight = FontWeight.SemiBold)
        Spacer(modifier = Modifier.height(4.dp))
        Text(value, fontSize = 15.sp, fontWeight = FontWeight.Bold, color = TextPrimaryLight)
        Spacer(modifier = Modifier.height(4.dp))
        SentraStatusPill(
            text = delta,
            backgroundColor = if (isGood) PositiveBg else NegativeBg,
            textColor = if (isGood) PositiveGreen else NegativeRed
        )
    }
}

@Composable
private fun LegendDot(label: String, color: Color) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Box(modifier = Modifier.size(7.dp).clip(CircleShape).background(color))
        Spacer(modifier = Modifier.width(5.dp))
        Text(label, fontSize = 11.sp, color = TextSecondaryLight, fontWeight = FontWeight.Medium)
    }
}

@Composable
private fun SentimentTrendChart(points: List<TrendPointDto>) {
    if (points.isEmpty()) return
    Canvas(
        modifier = Modifier
            .fillMaxWidth()
            .height(120.dp)
    ) {
        val w = size.width
        val h = size.height
        val pad = 8.dp.toPx()
        val usableH = (h - pad * 2).coerceAtLeast(1f)
        val stepX = if (points.size > 1) w / (points.size - 1) else w / 2f

        for (i in 0..2) {
            val y = pad + usableH * (i / 2f)
            drawLine(
                color = SubtleBorder,
                start = Offset(0f, y),
                end = Offset(w, y),
                strokeWidth = 1.dp.toPx()
            )
        }

        val healthPath = Path()
        val posPath = Path()
        val negPath = Path()

        points.forEachIndexed { idx, pt ->
            val x = if (points.size == 1) w / 2f else idx * stepX
            val yHealth = pad + usableH - (pt.healthScore.coerceIn(0, 100) / 100f) * usableH
            val yPos = pad + usableH - (pt.positivePct.coerceIn(0, 100) / 100f) * usableH
            val yNeg = pad + usableH - (pt.negativePct.coerceIn(0, 100) / 100f) * usableH

            if (idx == 0) {
                healthPath.moveTo(x, yHealth)
                posPath.moveTo(x, yPos)
                negPath.moveTo(x, yNeg)
            } else {
                healthPath.lineTo(x, yHealth)
                posPath.lineTo(x, yPos)
                negPath.lineTo(x, yNeg)
            }

            drawCircle(color = EspressoPrimary, radius = 3.5.dp.toPx(), center = Offset(x, yHealth))
            drawCircle(color = PositiveGreen, radius = 3.dp.toPx(), center = Offset(x, yPos))
            drawCircle(color = NegativeRed, radius = 3.dp.toPx(), center = Offset(x, yNeg))
        }

        if (points.size > 1) {
            drawPath(
                path = healthPath,
                color = EspressoPrimary,
                style = Stroke(width = 3.dp.toPx(), cap = StrokeCap.Round)
            )
            drawPath(
                path = posPath,
                color = PositiveGreen,
                style = Stroke(width = 2.dp.toPx(), cap = StrokeCap.Round)
            )
            drawPath(
                path = negPath,
                color = NegativeRed,
                style = Stroke(
                    width = 2.dp.toPx(),
                    cap = StrokeCap.Round,
                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 8f), 0f)
                )
            )
        }
    }
}
