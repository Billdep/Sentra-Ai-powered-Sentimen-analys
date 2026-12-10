package com.sentra.mobile.feature.actiontracker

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
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sentra.mobile.core.design.*
import com.sentra.mobile.core.network.ActionPlanDto
import com.sentra.mobile.presentation.SentraUiState

/**
 * Screen 6: Action Tracker (GET/POST/PATCH/DELETE /action-plans & checklist toggle)
 * strictly per PRD_SENTRA_PULSE_MOBILE.md Section 4 — Closed-Loop Retention with Before/After Impact.
 */
@Composable
fun ActionTrackerScreen(
    uiState: SentraUiState,
    onBack: () -> Unit,
    onToggleItem: (planId: Int, itemId: Int) -> Unit,
    onCreatePlan: (title: String, relatedIssue: String, priority: String, items: List<String>) -> Unit,
    onUpdatePlanStatus: (planId: Int, status: String) -> Unit,
    onDeletePlan: (planId: Int) -> Unit,
    onAnalyzeAgain: () -> Unit,
    onAskAiHelp: () -> Unit
) {
    var statusFilter by remember { mutableStateOf("All") }
    var showCreateDialog by remember { mutableStateOf(false) }

    val filteredPlans = uiState.actionPlans.filter { plan ->
        when (statusFilter) {
            "Active" -> !plan.status.equals("Completed", ignoreCase = true)
            "Completed" -> plan.status.equals("Completed", ignoreCase = true)
            else -> true
        }
    }.sortedWith(
        compareBy<ActionPlanDto>(
            { it.status.equals("Completed", ignoreCase = true) },
            {
                when (it.priority) {
                    "High" -> 0
                    "Medium" -> 1
                    else -> 2
                }
            }
        )
    )

    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp)
        ) {
            // Top Bar
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.size(42.dp).clip(CircleShape).background(Color.White)
                    ) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = EspressoPrimary)
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Column {
                        Text(
                            text = "Action Tracker",
                            fontFamily = DisplaySerif,
                            fontWeight = FontWeight.Bold,
                            fontSize = 23.sp,
                            color = TextPrimaryLight
                        )
                        Text(
                            text = "${uiState.actionPlans.count { !it.status.equals("Completed", true) }} aktif · ${uiState.actionPlans.count { it.status.equals("Completed", true) }} selesai",
                            fontSize = 12.sp,
                            color = TextSecondaryLight
                        )
                    }
                }

                IconButton(
                    onClick = { showCreateDialog = true },
                    modifier = Modifier.size(42.dp).clip(CircleShape).background(EspressoPrimary)
                ) {
                    Icon(Icons.Rounded.Add, contentDescription = "New Action Plan", tint = GoldPill)
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            // Filter Pills: All, Active, Completed
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                listOf("All", "Active", "Completed").forEach { tab ->
                    val active = statusFilter == tab
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(if (active) EspressoPrimary else Color.White)
                            .clickable { statusFilter = tab }
                            .padding(horizontal = 16.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = tab,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (active) Color.White else TextSecondaryLight
                        )
                    }
                }
            }

            if (uiState.isAnalyzing) {
                Spacer(modifier = Modifier.height(14.dp))
                AsyncAnalyzeProgressCard(
                    progressPct = uiState.analyzeProgress,
                    stage = uiState.analyzeStage,
                    stageMessage = uiState.analyzeStageText
                )
            }

            Spacer(modifier = Modifier.height(16.dp))

            if (filteredPlans.isEmpty()) {
                SentraCard(cornerRadius = 22) {
                    Text(
                        text = if (uiState.actionPlans.isEmpty()) "Belum ada Action Plan" else "Tidak ada plan berstatus $statusFilter",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimaryLight
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "Buat Action Plan dari Issue Detail, saran AI Assistant, atau tombol + di kanan atas. Setelah checklist dijalankan, lakukan analisis ulang untuk melihat dampak Before vs After.",
                        fontSize = 13.sp,
                        color = TextSecondaryLight,
                        lineHeight = 19.sp
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                    Button(
                        onClick = { showCreateDialog = true },
                        modifier = Modifier.fillMaxWidth().height(48.dp),
                        shape = RoundedCornerShape(50),
                        colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary)
                    ) {
                        Text("+ Create Action Plan", fontWeight = FontWeight.SemiBold)
                    }
                }
            } else {
                filteredPlans.forEach { plan ->
                    ActionPlanCard(
                        plan = plan,
                        onToggleItem = { itemId -> onToggleItem(plan.id, itemId) },
                        onTogglePlanStatus = {
                            val next = if (plan.status.equals("Completed", true)) "Active" else "Completed"
                            onUpdatePlanStatus(plan.id, next)
                        },
                        onDelete = { onDeletePlan(plan.id) }
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                }

                // Retention loop CTA: Re-analyze to measure Before/After Impact
                Button(
                    onClick = onAnalyzeAgain,
                    enabled = !uiState.isAnalyzing,
                    modifier = Modifier.fillMaxWidth().height(50.dp),
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary, contentColor = Color.White)
                ) {
                    Icon(Icons.Rounded.Refresh, null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Analyze Again to Measure Impact", fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                }

                Spacer(modifier = Modifier.height(10.dp))
                OutlinedButton(
                    onClick = onAskAiHelp,
                    modifier = Modifier.fillMaxWidth().height(46.dp),
                    shape = RoundedCornerShape(50),
                    border = BorderStroke(1.dp, SubtleBorder)
                ) {
                    Icon(Icons.Rounded.AutoAwesome, null, tint = WarmOrange, modifier = Modifier.size(16.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Ask SENTRA How to Improve", color = EspressoPrimary, fontSize = 13.sp)
                }
            }

            Spacer(modifier = Modifier.height(24.dp))
        }
    }

    // Create Manual Action Plan Dialog (POST /action-plans)
    if (showCreateDialog) {
        var title by remember { mutableStateOf("") }
        var relatedIssue by remember { mutableStateOf(uiState.issues.firstOrNull()?.issue.orEmpty()) }
        var priority by remember { mutableStateOf("High") }
        var stepsMultiline by remember { mutableStateOf("") }

        AlertDialog(
            onDismissRequest = { showCreateDialog = false },
            containerColor = CreamBackground,
            title = { Text("New Action Plan", fontFamily = DisplaySerif, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    OutlinedTextField(
                        value = title,
                        onValueChange = { title = it },
                        label = { Text("Judul Rencana *") },
                        placeholder = { Text("Contoh: Perbaiki Kecepatan Pelayanan") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = relatedIssue,
                        onValueChange = { relatedIssue = it },
                        label = { Text("Isu Terkait (opsional)") },
                        placeholder = { Text("Contoh: Delivery & Wait Time Issues") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        listOf("High", "Medium", "Low").forEach { p ->
                            val sel = priority == p
                            Box(
                                modifier = Modifier
                                    .clip(RoundedCornerShape(50))
                                    .background(if (sel) EspressoPrimary else SoftFieldBg)
                                    .clickable { priority = p }
                                    .padding(horizontal = 12.dp, vertical = 6.dp)
                            ) {
                                Text(p, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (sel) Color.White else TextSecondaryLight)
                            }
                        }
                    }
                    OutlinedTextField(
                        value = stepsMultiline,
                        onValueChange = { stepsMultiline = it },
                        label = { Text("Checklist (1 baris per langkah) *") },
                        placeholder = { Text("Briefing staf jam sibuk\nTambahkan quality check sebelum kirim") },
                        minLines = 3,
                        maxLines = 6,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        val items = stepsMultiline.lines().map { it.trim().removePrefix("-").removePrefix("•").trim() }
                            .filter { it.isNotBlank() }
                        onCreatePlan(title, relatedIssue, priority, items)
                        showCreateDialog = false
                    },
                    enabled = title.isNotBlank() && stepsMultiline.isNotBlank(),
                    colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary)
                ) {
                    Text("Save Plan")
                }
            },
            dismissButton = {
                TextButton(onClick = { showCreateDialog = false }) { Text("Cancel", color = TextSecondaryLight) }
            }
        )
    }
}

@Composable
private fun ActionPlanCard(
    plan: ActionPlanDto,
    onToggleItem: (itemId: Int) -> Unit,
    onTogglePlanStatus: () -> Unit,
    onDelete: () -> Unit
) {
    var showMenu by remember { mutableStateOf(false) }
    val prio = plan.priority ?: "High"
    val (prioBg, prioFg) = when (prio) {
        "High" -> NegativeBg to NegativeRed
        "Medium" -> WarmAmberBg to WarmOrange
        else -> SoftFieldBg to TextSecondaryLight
    }
    val isDone = plan.status.equals("Completed", ignoreCase = true)

    SentraCard(cornerRadius = 22) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                SentraStatusPill(text = "$prio Priority", backgroundColor = prioBg, textColor = prioFg)
                SentraStatusPill(
                    text = if (isDone) "Completed" else "Active",
                    backgroundColor = if (isDone) PositiveBg else SoftFieldBg,
                    textColor = if (isDone) PositiveGreen else EspressoPrimary
                )
            }
            Box {
                IconButton(onClick = { showMenu = true }, modifier = Modifier.size(32.dp)) {
                    Icon(Icons.Rounded.MoreVert, contentDescription = "Options", tint = TextSecondaryLight, modifier = Modifier.size(18.dp))
                }
                DropdownMenu(expanded = showMenu, onDismissRequest = { showMenu = false }) {
                    DropdownMenuItem(
                        text = { Text(if (isDone) "Mark as Active" else "Mark as Completed") },
                        onClick = {
                            showMenu = false
                            onTogglePlanStatus()
                        }
                    )
                    DropdownMenuItem(
                        text = { Text("Delete Plan", color = NegativeRed) },
                        onClick = {
                            showMenu = false
                            onDelete()
                        }
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = plan.title.orEmpty(),
            fontSize = 16.sp,
            fontWeight = FontWeight.Bold,
            color = TextPrimaryLight
        )
        if (!plan.relatedIssue.isNullOrBlank()) {
            Spacer(modifier = Modifier.height(2.dp))
            Text(
                text = "Isu terkait: ${plan.relatedIssue}",
                fontSize = 12.sp,
                color = TextSecondaryLight
            )
        }

        Spacer(modifier = Modifier.height(10.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Text(
                text = "${plan.completedItems} / ${plan.totalItems} langkah selesai",
                fontSize = 11.sp,
                color = TextSecondaryLight
            )
            Text(
                text = "${plan.progressPct}%",
                fontSize = 11.sp,
                fontWeight = FontWeight.Bold,
                color = if (isDone) PositiveGreen else EspressoPrimary
            )
        }
        Spacer(modifier = Modifier.height(5.dp))
        LinearProgressIndicator(
            progress = { (plan.progressPct / 100f).coerceIn(0f, 1f) },
            modifier = Modifier.fillMaxWidth().height(6.dp).clip(RoundedCornerShape(50)),
            color = if (isDone) PositiveGreen else EspressoPrimary,
            trackColor = SoftFieldBg
        )

        Spacer(modifier = Modifier.height(10.dp))

        // Interactive Checklist (maps backend item.text!)
        plan.items.orEmpty().forEach { item ->
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 44.dp)
                    .clickable { onToggleItem(item.id) }
                    .padding(vertical = 6.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Box(
                    modifier = Modifier
                        .size(22.dp)
                        .clip(CircleShape)
                        .background(if (item.isCompleted) PositiveGreen else SoftFieldBg),
                    contentAlignment = Alignment.Center
                ) {
                    if (item.isCompleted) {
                        Icon(Icons.Rounded.Check, null, tint = Color.White, modifier = Modifier.size(14.dp))
                    }
                }
                Spacer(modifier = Modifier.width(10.dp))
                Text(
                    text = item.text.orEmpty(),
                    fontSize = 13.sp,
                    color = if (item.isCompleted) TextSecondaryLight else TextPrimaryLight,
                    textDecoration = if (item.isCompleted) TextDecoration.LineThrough else TextDecoration.None,
                    lineHeight = 18.sp
                )
            }
        }

        // Before vs After Impact Card (PRD Retention Loop)
        plan.impact?.let { imp ->
            Spacer(modifier = Modifier.height(10.dp))
            val (impBg, impFg, impTitle) = when (imp.direction) {
                "improved" -> Triple(PositiveBg, PositiveGreen, "✓ BEFORE VS AFTER — IMPROVED")
                "worsened" -> Triple(NegativeBg, NegativeRed, "⚠ BEFORE VS AFTER — NEEDS ATTENTION")
                else -> Triple(SoftFieldBg, EspressoPrimary, "• BEFORE VS AFTER — STABLE")
            }
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(14.dp))
                    .background(impBg)
                    .padding(12.dp)
            ) {
                Text(impTitle, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = impFg, letterSpacing = 0.5.sp)
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Mentions: ${imp.beforeMentions} → ${imp.afterMentions}  ·  Negatif: ${imp.beforeNegativePct}% → ${imp.afterNegativePct}%",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimaryLight
                )
                if (!imp.summary.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(imp.summary, fontSize = 12.sp, color = TextPrimaryLight, lineHeight = 17.sp)
                }
                if (!imp.note.isNullOrBlank()) {
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(imp.note, fontSize = 10.sp, color = TextSecondaryLight)
                }
            }
        }
    }
}
