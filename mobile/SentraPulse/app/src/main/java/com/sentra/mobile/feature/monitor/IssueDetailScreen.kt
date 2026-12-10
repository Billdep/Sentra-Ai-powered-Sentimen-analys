package com.sentra.mobile.feature.monitor

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.automirrored.rounded.Reply
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sentra.mobile.core.design.*
import com.sentra.mobile.core.network.FeedbackCommentDto
import com.sentra.mobile.core.network.IssueDetailResponse

/**
 * Screen 3: Issue Detail (GET /pulse/issues/{crisis_id}) per PRD_SENTRA_PULSE_MOBILE.md Section 4.
 * Shows real why_this_matters, real evidence comments with source_url & per-comment Reply,
 * ai_recommendations, linked_action_plans, status+resolution update, Generate Action Plan & Ask AI.
 */
@Composable
fun IssueDetailScreen(
    detail: IssueDetailResponse?,
    isLoading: Boolean,
    errorMessage: String?,
    isMutatingPlan: Boolean,
    onBack: () -> Unit,
    onUpdateStatus: (status: String, resolution: String?) -> Unit,
    onReplyEvidence: (FeedbackCommentDto) -> Unit,
    onAskSentraAboutThis: (issue: String) -> Unit,
    onGenerateActionPlan: (issue: String, crisisId: Int?) -> Unit,
    onOpenActionTracker: () -> Unit
) {
    val context = LocalContext.current
    var showStatusDialog by remember { mutableStateOf(false) }

    DarkEspressoBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp)
                .padding(bottom = 32.dp)
        ) {
            // Top Bar
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(
                    onClick = onBack,
                    modifier = Modifier.size(42.dp).clip(CircleShape).background(EspressoCardElevated)
                ) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = TextPrimaryDark)
                }

                Text(
                    text = "Issue Detail",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimaryDark
                )

                IconButton(
                    onClick = { if (detail != null) showStatusDialog = true },
                    enabled = detail != null,
                    modifier = Modifier.size(42.dp).clip(CircleShape).background(EspressoCardElevated)
                ) {
                    Icon(Icons.Rounded.EditNote, contentDescription = "Update Status", tint = GoldPill)
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            if (isLoading) {
                Box(
                    modifier = Modifier.fillMaxWidth().padding(vertical = 64.dp),
                    contentAlignment = Alignment.Center
                ) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        CircularProgressIndicator(color = GoldPill, strokeWidth = 2.5.dp)
                        Spacer(modifier = Modifier.height(12.dp))
                        Text("Memuat detail & bukti isu nyata...", fontSize = 13.sp, color = TextSecondaryDark)
                    }
                }
            } else if (detail == null) {
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(20.dp),
                    color = EspressoCard,
                    border = BorderStroke(1.dp, EspressoBorderDark)
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Text("Detail isu tidak tersedia", fontSize = 16.sp, fontWeight = FontWeight.Bold, color = TextPrimaryDark)
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = errorMessage ?: "Pastikan backend FastAPI aktif dan issue ID valid.",
                            fontSize = 13.sp,
                            color = TextSecondaryDark
                        )
                    }
                }
            } else {
                val issueTitle = detail.issue.orEmpty().ifBlank { "Customer Complaint" }
                val sev = detail.severity ?: "Medium"
                val statusStr = detail.status ?: "Monitoring"

                // 1. Issue Header Summary Card
                Surface(
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(22.dp),
                    color = EspressoCard,
                    border = BorderStroke(1.dp, EspressoBorderDark)
                ) {
                    Column(modifier = Modifier.padding(18.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            SentraStatusPill(
                                text = "$sev Priority",
                                backgroundColor = if (sev == "High") Color(0xFF4B1E1E) else Color(0xFF443318),
                                textColor = if (sev == "High") Color(0xFFFF9B9B) else GoldPill
                            )
                            SentraStatusPill(
                                text = statusStr,
                                backgroundColor = if (statusStr == "Resolved") Color(0xFF163D2B) else EspressoCardElevated,
                                textColor = if (statusStr == "Resolved") Color(0xFF7BE8B2) else TextPrimaryDark
                            )
                        }
                        Spacer(modifier = Modifier.height(12.dp))
                        Text(
                            text = issueTitle,
                            fontFamily = DisplaySerif,
                            fontSize = 22.sp,
                            fontWeight = FontWeight.Bold,
                            color = TextPrimaryDark,
                            lineHeight = 28.sp
                        )
                        Spacer(modifier = Modifier.height(10.dp))

                        val deltaText = buildString {
                            if (detail.previousMentions != null) {
                                append("${detail.previousMentions} → ${detail.mentions} mentions")
                            } else {
                                append("${detail.mentions} mentions")
                            }
                            if (!detail.trendLabel.isNullOrBlank()) {
                                append(" · ${detail.trendLabel}")
                            }
                        }
                        Text(deltaText, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, color = GoldPill)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "${detail.platform.orEmpty()} · ${detail.date.orEmpty()}",
                            fontSize = 12.sp,
                            color = TextSecondaryDark
                        )

                        if (!detail.resolution.isNullOrBlank() && detail.resolution != "—") {
                            Spacer(modifier = Modifier.height(10.dp))
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clip(RoundedCornerShape(12.dp))
                                    .background(EspressoCardElevated)
                                    .padding(10.dp)
                            ) {
                                Text(
                                    text = "Catatan Resolusi: ${detail.resolution}",
                                    fontSize = 12.sp,
                                    color = TextPrimaryDark
                                )
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                // 2. WHY THIS MATTERS Card
                if (!detail.whyThisMatters.isNullOrBlank()) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(22.dp),
                        color = EspressoCard,
                        border = BorderStroke(1.dp, EspressoBorderDark)
                    ) {
                        Column(modifier = Modifier.padding(18.dp)) {
                            Text(
                                text = "WHY THIS MATTERS",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = GoldAccent,
                                letterSpacing = 0.8.sp
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(
                                text = detail.whyThisMatters,
                                fontSize = 13.sp,
                                color = TextPrimaryDark,
                                lineHeight = 20.sp
                            )
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // 3. AI RECOMMENDATIONS (from detail.ai_recommendations)
                val recs = detail.aiRecommendations.orEmpty().filter { it.isNotBlank() }
                if (recs.isNotEmpty()) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(22.dp),
                        color = EspressoCard,
                        border = BorderStroke(1.dp, EspressoBorderDark)
                    ) {
                        Column(modifier = Modifier.padding(18.dp)) {
                            Text(
                                text = "AI RECOMMENDATIONS",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = GoldAccent,
                                letterSpacing = 0.8.sp
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            recs.forEachIndexed { idx, step ->
                                Row(verticalAlignment = Alignment.Top, modifier = Modifier.padding(bottom = 8.dp)) {
                                    Text(
                                        text = "${idx + 1}.",
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = GoldPill
                                    )
                                    Spacer(modifier = Modifier.width(8.dp))
                                    Text(
                                        text = step,
                                        fontSize = 13.sp,
                                        color = TextPrimaryDark,
                                        lineHeight = 19.sp
                                    )
                                }
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // 4. LINKED ACTION PLANS
                val linkedPlans = detail.linkedActionPlans.orEmpty()
                if (linkedPlans.isNotEmpty()) {
                    Text(
                        text = "LINKED ACTION PLANS (${linkedPlans.size})",
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextSecondaryDark,
                        letterSpacing = 0.8.sp
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    linkedPlans.forEach { plan ->
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 10.dp)
                                .clickable { onOpenActionTracker() },
                            shape = RoundedCornerShape(18.dp),
                            color = EspressoCardElevated,
                            border = BorderStroke(1.dp, EspressoBorderDark)
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween
                                ) {
                                    Text(
                                        text = plan.title.orEmpty(),
                                        fontSize = 14.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimaryDark,
                                        modifier = Modifier.weight(1f)
                                    )
                                    Text(
                                        text = "${plan.progressPct}%",
                                        fontSize = 12.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = GoldPill
                                    )
                                }
                                Spacer(modifier = Modifier.height(6.dp))
                                LinearProgressIndicator(
                                    progress = { (plan.progressPct / 100f).coerceIn(0f, 1f) },
                                    modifier = Modifier.fillMaxWidth().height(5.dp).clip(RoundedCornerShape(50)),
                                    color = GoldPill,
                                    trackColor = EspressoCard
                                )
                                plan.impact?.summary?.takeIf { it.isNotBlank() }?.let { impSummary ->
                                    Spacer(modifier = Modifier.height(6.dp))
                                    Text(impSummary, fontSize = 11.sp, color = Color(0xFF7BE8B2))
                                }
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                }

                // 5. EVIDENCE (Real Customer Comments with external source_url & per-comment Reply)
                val evidenceList = detail.evidence.orEmpty()
                Text(
                    text = "CUSTOMER EVIDENCE (${evidenceList.size})",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextSecondaryDark,
                    letterSpacing = 0.8.sp
                )
                Spacer(modifier = Modifier.height(10.dp))

                if (evidenceList.isEmpty()) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(16.dp),
                        color = EspressoCard.copy(alpha = 0.7f),
                        border = BorderStroke(1.dp, EspressoBorderDark)
                    ) {
                        Text(
                            text = "Belum ada kutipan komentar tersimpan pada snapshot untuk isu ini.",
                            fontSize = 12.sp,
                            color = TextSecondaryDark,
                            modifier = Modifier.padding(14.dp)
                        )
                    }
                } else {
                    evidenceList.forEach { ev ->
                        val validUrl = ev.sourceUrl?.takeIf { it.startsWith("http") && it != "#" }
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 10.dp),
                            shape = RoundedCornerShape(16.dp),
                            color = EspressoCard.copy(alpha = 0.85f),
                            border = BorderStroke(1.dp, EspressoBorderDark)
                        ) {
                            Column(modifier = Modifier.padding(14.dp)) {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Text(
                                        text = ev.user.orEmpty().ifBlank { "Customer" },
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimaryDark,
                                        modifier = Modifier.weight(1f),
                                        maxLines = 1
                                    )
                                    Text(
                                        text = "${ev.platform.orEmpty()} · ${ev.relativeTime.orEmpty()}",
                                        fontSize = 11.sp,
                                        color = TextSecondaryDark
                                    )
                                }
                                Spacer(modifier = Modifier.height(6.dp))
                                Text(
                                    text = "\"${ev.text.orEmpty()}\"",
                                    fontSize = 13.sp,
                                    color = TextPrimaryDark,
                                    lineHeight = 19.sp
                                )
                                Spacer(modifier = Modifier.height(10.dp))
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    if (validUrl != null) {
                                        Row(
                                            modifier = Modifier.clickable {
                                                runCatching {
                                                    context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(validUrl)))
                                                }
                                            },
                                            verticalAlignment = Alignment.CenterVertically
                                        ) {
                                            Icon(Icons.AutoMirrored.Rounded.OpenInNew, null, tint = GoldAccent, modifier = Modifier.size(14.dp))
                                            Spacer(modifier = Modifier.width(4.dp))
                                            Text("Open Original", fontSize = 12.sp, color = GoldAccent, fontWeight = FontWeight.SemiBold)
                                        }
                                    } else {
                                        val confPct = ev.confidence?.let { "${(it * 100).toInt()}% conf" }.orEmpty()
                                        Text(confPct, fontSize = 11.sp, color = TextSecondaryDark)
                                    }

                                    // Per-comment Reply CTA (PRD Section 4 Screen 3 -> POST /assistant/reply)
                                    Row(
                                        modifier = Modifier
                                            .clip(RoundedCornerShape(50))
                                            .background(GoldPill)
                                            .clickable {
                                                onReplyEvidence(
                                                    ev.copy(issueLabel = ev.issueLabel ?: issueTitle)
                                                )
                                            }
                                            .padding(horizontal = 12.dp, vertical = 6.dp),
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(Icons.AutoMirrored.Rounded.Reply, null, tint = EspressoPrimary, modifier = Modifier.size(14.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text("Reply", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = EspressoPrimary)
                                    }
                                }
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))

                // 6. Primary CTAs per PRD Section 4 Screen 3
                Button(
                    onClick = { onGenerateActionPlan(issueTitle, detail.id?.toIntOrNull()) },
                    enabled = !isMutatingPlan,
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = GoldPill, contentColor = EspressoPrimary)
                ) {
                    if (isMutatingPlan) {
                        CircularProgressIndicator(color = EspressoPrimary, strokeWidth = 2.dp, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Generating Action Plan...", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    } else {
                        Icon(Icons.Rounded.Checklist, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Generate Action Plan", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    }
                }

                Spacer(modifier = Modifier.height(10.dp))
                OutlinedButton(
                    onClick = { onAskSentraAboutThis(issueTitle) },
                    modifier = Modifier.fillMaxWidth().height(48.dp),
                    shape = RoundedCornerShape(50),
                    border = BorderStroke(1.dp, EspressoBorderDark),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = GoldPill)
                ) {
                    Icon(Icons.Rounded.AutoAwesome, contentDescription = null, modifier = Modifier.size(17.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Ask AI About This Issue", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                }

                Spacer(modifier = Modifier.height(10.dp))
                TextButton(
                    onClick = { showStatusDialog = true },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Update Issue Status & Resolution Note", color = TextSecondaryDark, fontSize = 12.sp)
                }
            }
        }
    }

    // Update Crisis Status + Resolution Dialog (PATCH /history/crises/{id})
    if (showStatusDialog && detail != null) {
        var selectedStatus by remember(detail.status) { mutableStateOf(detail.status ?: "Monitoring") }
        var resolutionNote by remember(detail.resolution) {
            mutableStateOf(if (detail.resolution == "—") "" else detail.resolution.orEmpty())
        }
        AlertDialog(
            onDismissRequest = { showStatusDialog = false },
            containerColor = CreamBackground,
            title = { Text("Update Issue Status", fontFamily = DisplaySerif, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    listOf("Monitoring", "In Progress", "Resolved").forEach { st ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(if (selectedStatus == st) EspressoPrimary else SoftFieldBg)
                                .clickable { selectedStatus = st }
                                .padding(horizontal = 14.dp, vertical = 10.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = st,
                                fontWeight = FontWeight.SemiBold,
                                fontSize = 13.sp,
                                color = if (selectedStatus == st) Color.White else TextPrimaryLight
                            )
                        }
                    }
                    OutlinedTextField(
                        value = resolutionNote,
                        onValueChange = { resolutionNote = it },
                        label = { Text("Catatan resolusi (opsional)") },
                        placeholder = { Text("Contoh: Sudah briefing staf & hubungi pelanggan") },
                        modifier = Modifier.fillMaxWidth(),
                        maxLines = 3
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onUpdateStatus(selectedStatus, resolutionNote.trim().ifBlank { null })
                        showStatusDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary)
                ) {
                    Text("Save Status")
                }
            },
            dismissButton = {
                TextButton(onClick = { showStatusDialog = false }) { Text("Cancel", color = TextSecondaryLight) }
            }
        )
    }
}
