package com.sentra.mobile.feature.monitor

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sentra.mobile.core.design.*
import com.sentra.mobile.core.network.IssueItemDto
import com.sentra.mobile.presentation.SentraUiState

/**
 * Screen 2: Issue Radar (GET /pulse/issues) per PRD_SENTRA_PULSE_MOBILE.md Section 4.
 * Displays real negative complaint clusters prioritized by severity & mentions + delta trend.
 */
@Composable
fun MonitorScreen(
    uiState: SentraUiState,
    onSelectIssue: (crisisId: String) -> Unit
) {
    var selectedFilter by remember { mutableStateOf("All") }
    var selectedChannel by remember { mutableStateOf("All Channels") }

    // PRD Section 4 Screen 2 exact filter chips: All, High, Medium, Low, Resolved
    val priorityFilters = listOf("All", "High", "Medium", "Low", "Resolved")
    val channelFilters = listOf("All Channels", "Google", "Instagram", "YouTube", "Twitter")

    val filtered = uiState.issues.filter { item ->
        val matchesPriority = when (selectedFilter) {
            "High" -> item.severity.equals("High", ignoreCase = true) && !item.status.equals("Resolved", ignoreCase = true)
            "Medium" -> item.severity.equals("Medium", ignoreCase = true) && !item.status.equals("Resolved", ignoreCase = true)
            "Low" -> item.severity.equals("Low", ignoreCase = true) && !item.status.equals("Resolved", ignoreCase = true)
            "Resolved" -> item.status.equals("Resolved", ignoreCase = true)
            else -> true
        }
        val matchesChannel = selectedChannel == "All Channels" ||
            item.platform.orEmpty().contains(selectedChannel, ignoreCase = true)
        matchesPriority && matchesChannel
    }

    val openHighCount = uiState.issues.count {
        it.severity.equals("High", ignoreCase = true) && !it.status.equals("Resolved", ignoreCase = true)
    }

    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp)
                .padding(bottom = 104.dp)
        ) {
            // Header
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "Issue Radar",
                        fontFamily = DisplaySerif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 26.sp,
                        color = TextPrimaryLight
                    )
                    Text(
                        text = "${uiState.issues.size} klaster isu · ${uiState.issues.sumOf { it.mentions }} total mentions",
                        fontSize = 12.sp,
                        color = TextSecondaryLight
                    )
                }
                if (openHighCount > 0) {
                    SentraStatusPill(
                        text = "$openHighCount High Priority",
                        backgroundColor = NegativeBg,
                        textColor = NegativeRed
                    )
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Filter Row 1: Priority / Status (PRD Screen 2)
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                priorityFilters.forEach { chip ->
                    FilterPill(
                        label = chip,
                        selected = selectedFilter == chip,
                        onClick = { selectedFilter = chip }
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            // Filter Row 2: Channels
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                channelFilters.forEach { chip ->
                    FilterPill(
                        label = if (chip == "Twitter") "X (Twitter)" else chip,
                        selected = selectedChannel == chip,
                        onClick = { selectedChannel = chip },
                        subtle = true
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            if (uiState.issues.isEmpty()) {
                SentraCard(cornerRadius = 22) {
                    Text(
                        text = "Belum ada klaster isu negatif",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimaryLight
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "Klaster isu otomatis muncul setelah analisis menemukan komentar negatif pelanggan dari platform yang terhubung.",
                        fontSize = 13.sp,
                        color = TextSecondaryLight,
                        lineHeight = 18.sp
                    )
                }
            } else if (filtered.isEmpty()) {
                SentraCard(cornerRadius = 20) {
                    Text(
                        text = "Tidak ada isu untuk filter \"$selectedFilter\" · \"$selectedChannel\".",
                        fontSize = 14.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = TextPrimaryLight
                    )
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(
                        text = "Pilih filter lain di atas untuk melihat seluruh klaster isu.",
                        fontSize = 12.sp,
                        color = TextSecondaryLight
                    )
                }
            } else {
                filtered.forEach { issue ->
                    IssueRadarCard(
                        item = issue,
                        onClick = { issue.id?.let { onSelectIssue(it) } }
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                }
            }
        }
    }
}

@Composable
private fun FilterPill(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
    subtle: Boolean = false
) {
    val bg = when {
        selected && !subtle -> EspressoPrimary
        selected && subtle -> GoldPill.copy(alpha = 0.75f)
        else -> Color.White
    }
    val fg = when {
        selected && !subtle -> Color.White
        selected && subtle -> EspressoPrimary
        else -> TextSecondaryLight
    }
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(50))
            .background(bg)
            .clickable { onClick() }
            .padding(horizontal = 14.dp, vertical = 8.dp)
    ) {
        Text(text = label, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = fg)
    }
}

@Composable
private fun IssueRadarCard(
    item: IssueItemDto,
    onClick: () -> Unit
) {
    val sev = item.severity ?: "Medium"
    val (sevBg, sevFg) = when (sev) {
        "High" -> NegativeBg to NegativeRed
        "Medium" -> WarmAmberBg to WarmOrange
        else -> SoftFieldBg to TextSecondaryLight
    }

    val statusText = item.status ?: "Monitoring"
    val (stBg, stFg) = when (statusText) {
        "Resolved" -> PositiveBg to PositiveGreen
        "In Progress" -> WarmAmberBg to WarmOrange
        else -> SoftFieldBg to EspressoPrimary
    }

    val trendFg = when (item.trendDirection) {
        "up" -> NegativeRed
        "down" -> PositiveGreen
        else -> TextSecondaryLight
    }

    SentraCard(cornerRadius = 22, onClick = onClick) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            SentraStatusPill(text = "$sev Priority", backgroundColor = sevBg, textColor = sevFg)
            SentraStatusPill(text = statusText, backgroundColor = stBg, textColor = stFg)
        }

        Spacer(modifier = Modifier.height(10.dp))
        Text(
            text = item.issue.orEmpty().ifBlank { "Customer Complaint" },
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
            color = TextPrimaryLight,
            lineHeight = 21.sp
        )

        Spacer(modifier = Modifier.height(6.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "${item.mentions} mentions · ${item.platform.orEmpty()}",
                fontSize = 12.sp,
                fontWeight = FontWeight.SemiBold,
                color = TextPrimaryLight
            )
            Text(
                text = item.trendLabel.orEmpty().ifBlank { "—" },
                fontSize = 11.sp,
                fontWeight = FontWeight.SemiBold,
                color = trendFg
            )
        }

        Spacer(modifier = Modifier.height(8.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            val linkedCount = item.linkedPlanIds?.size ?: 0
            val meta = buildList {
                if (item.evidenceCount > 0) add("${item.evidenceCount} bukti komentar")
                if (linkedCount > 0) add("$linkedCount action plan")
                if (!item.date.isNullOrBlank()) add(item.date)
            }.joinToString(" · ")
            Text(
                text = meta,
                fontSize = 11.sp,
                color = TextSecondaryLight
            )
            Text(
                text = "Detail →",
                fontSize = 12.sp,
                fontWeight = FontWeight.Bold,
                color = EspressoPrimary
            )
        }
    }
}
