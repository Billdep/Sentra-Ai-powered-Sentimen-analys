package com.sentra.mobile.feature.assistant

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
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
import com.sentra.mobile.core.network.SuggestedActionPlanDto
import com.sentra.mobile.presentation.ChatUiMessage
import com.sentra.mobile.presentation.SentraUiState

/**
 * Screen 5: Ask SENTRA — Context-Aware AI Business Assistant
 * strictly per PRD_SENTRA_PULSE_MOBILE.md Section 4 & assistant.py v2.5.0.
 * Features: Suggested Prompt Cards, Structured AI Answer Card (Evidence, Recommendations,
 * Suggested Follow-ups, Save as Action Plan), Copy/Share, and SQLite Conversation Persistence.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AiAssistantScreen(
    uiState: SentraUiState,
    onAskQuestion: (String) -> Unit,
    onStartNewChat: () -> Unit,
    onOpenConversation: (conversationId: String) -> Unit,
    onDeleteConversation: (conversationId: String) -> Unit,
    onSaveSuggestedPlan: (SuggestedActionPlanDto) -> Unit,
    onOpenActionTracker: () -> Unit
) {
    val context = LocalContext.current
    var promptInput by remember { mutableStateOf("") }
    var showHistorySheet by remember { mutableStateOf(false) }

    // PRD Section 4 Screen 5 exact Suggested Prompt Cards (never empty)
    val starterPrompts = listOf(
        "Why is my sentiment declining?",
        "What should I prioritize this week?",
        "What do my customers love most?",
        "How can I reduce complaints?"
    )

    DarkEspressoBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .imePadding()
                .padding(horizontal = 20.dp, vertical = 14.dp)
                .padding(bottom = 96.dp)
        ) {
            // Header: Ask SENTRA + History + New Chat
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "✦ Ask SENTRA",
                        fontFamily = DisplaySerif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 23.sp,
                        color = TextPrimaryDark
                    )
                    Text(
                        text = listOfNotNull(
                            uiState.brandName.takeIf { it.isNotBlank() },
                            if (uiState.isBackendLive) "Live AI" else "Offline"
                        ).joinToString(" · "),
                        fontSize = 12.sp,
                        color = TextSecondaryDark
                    )
                }

                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    IconButton(
                        onClick = { showHistorySheet = true },
                        modifier = Modifier.size(40.dp).clip(CircleShape).background(EspressoCardElevated)
                    ) {
                        Icon(Icons.Rounded.History, contentDescription = "Chat History", tint = GoldPill, modifier = Modifier.size(20.dp))
                    }
                    IconButton(
                        onClick = onStartNewChat,
                        modifier = Modifier.size(40.dp).clip(CircleShape).background(EspressoCardElevated)
                    ) {
                        Icon(Icons.Rounded.AddComment, contentDescription = "New Chat", tint = TextPrimaryDark, modifier = Modifier.size(19.dp))
                    }
                }
            }

            // Active Context Chip (if entered from Home / Issue / Insights / Action Tracker)
            if (!uiState.assistantContextLabel.isNullOrBlank()) {
                Spacer(modifier = Modifier.height(8.dp))
                SentraStatusPill(
                    text = uiState.assistantContextLabel,
                    backgroundColor = Color(0xFF3E2B18),
                    textColor = GoldPill
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            // Main scrollable conversation area
            Column(
                modifier = Modifier
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
            ) {
                // Suggested Prompt Cards when conversation is empty
                if (uiState.chatMessages.isEmpty()) {
                    Surface(
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(22.dp),
                        color = EspressoCard,
                        border = BorderStroke(1.dp, EspressoBorderDark)
                    ) {
                        Column(modifier = Modifier.padding(18.dp)) {
                            Text(
                                text = "ASISTEN BISNIS KONTEKSTUAL",
                                fontSize = 10.sp,
                                fontWeight = FontWeight.Bold,
                                color = GoldAccent,
                                letterSpacing = 0.8.sp
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = "Tanyakan apa saja tentang pelanggan ${uiState.brandName.ifBlank { "bisnis Anda" }}.",
                                fontSize = 16.sp,
                                fontWeight = FontWeight.Bold,
                                color = TextPrimaryDark,
                                lineHeight = 22.sp
                            )
                            Spacer(modifier = Modifier.height(6.dp))
                            Text(
                                text = "Jawaban SENTRA selalu mengacu pada data ulasan nyata di SQLite, lengkap dengan bukti, rekomendasi, dan Action Plan siap simpan.",
                                fontSize = 12.sp,
                                color = TextSecondaryDark,
                                lineHeight = 18.sp
                            )
                        }
                    }

                    Spacer(modifier = Modifier.height(14.dp))
                    Text(
                        text = "SUGGESTED QUESTIONS",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextSecondaryDark,
                        letterSpacing = 0.8.sp
                    )
                    Spacer(modifier = Modifier.height(8.dp))

                    starterPrompts.forEach { prompt ->
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 8.dp)
                                .clickable(enabled = !uiState.isAiThinking) { onAskQuestion(prompt) },
                            shape = RoundedCornerShape(16.dp),
                            color = EspressoCardElevated,
                            border = BorderStroke(1.dp, EspressoBorderDark)
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 12.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Text(
                                    text = prompt,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Medium,
                                    color = TextPrimaryDark,
                                    modifier = Modifier.weight(1f)
                                )
                                Icon(Icons.Rounded.ArrowOutward, null, tint = GoldPill, modifier = Modifier.size(16.dp))
                            }
                        }
                    }

                    // Quick link to Action Tracker
                    Spacer(modifier = Modifier.height(6.dp))
                    OutlinedButton(
                        onClick = onOpenActionTracker,
                        modifier = Modifier.fillMaxWidth().height(46.dp),
                        shape = RoundedCornerShape(50),
                        border = BorderStroke(1.dp, EspressoBorderDark),
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = GoldPill)
                    ) {
                        Icon(Icons.Rounded.Checklist, null, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text("Open Action Tracker (${uiState.actionPlans.size} plans)", fontSize = 13.sp)
                    }
                } else {
                    // Conversation thread
                    uiState.chatMessages.forEach { msg ->
                        ChatMessageCard(
                            msg = msg,
                            context = context,
                            isMutatingPlan = uiState.isMutatingActionPlan,
                            onTapFollowUp = { followUp -> onAskQuestion(followUp) },
                            onSaveSuggestedPlan = onSaveSuggestedPlan
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                    }
                }

                if (uiState.isAiThinking) {
                    Row(
                        modifier = Modifier.padding(vertical = 8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        CircularProgressIndicator(color = GoldPill, strokeWidth = 2.dp, modifier = Modifier.size(16.dp))
                        Spacer(modifier = Modifier.width(10.dp))
                        Text("SENTRA AI sedang menyusun jawaban berbasis data...", fontSize = 12.sp, color = TextSecondaryDark)
                    }
                }
            }

            Spacer(modifier = Modifier.height(10.dp))

            // Bottom Chat Input Bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .clip(RoundedCornerShape(50))
                    .background(EspressoCard)
                    .padding(horizontal = 14.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                TextField(
                    value = promptInput,
                    onValueChange = { promptInput = it },
                    placeholder = { Text("Ask SENTRA about your business...", fontSize = 13.sp, color = TextSecondaryDark) },
                    modifier = Modifier.weight(1f),
                    singleLine = true,
                    colors = TextFieldDefaults.colors(
                        focusedContainerColor = Color.Transparent,
                        unfocusedContainerColor = Color.Transparent,
                        focusedIndicatorColor = Color.Transparent,
                        unfocusedIndicatorColor = Color.Transparent,
                        focusedTextColor = TextPrimaryDark,
                        unfocusedTextColor = TextPrimaryDark
                    )
                )
                IconButton(
                    onClick = {
                        if (promptInput.isNotBlank() && !uiState.isAiThinking) {
                            onAskQuestion(promptInput.trim())
                            promptInput = ""
                        }
                    },
                    enabled = promptInput.isNotBlank() && !uiState.isAiThinking,
                    modifier = Modifier.size(40.dp).clip(CircleShape).background(GoldPill)
                ) {
                    Icon(Icons.AutoMirrored.Rounded.Send, contentDescription = "Send", tint = EspressoPrimary, modifier = Modifier.size(18.dp))
                }
            }
        }
    }

    // Saved Conversations History Sheet (GET & DELETE /assistant/conversations)
    if (showHistorySheet) {
        ModalBottomSheet(
            onDismissRequest = { showHistorySheet = false },
            containerColor = EspressoCard
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .verticalScroll(rememberScrollState())
                    .padding(horizontal = 20.dp)
                    .padding(bottom = 32.dp)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Conversation History",
                        fontFamily = DisplaySerif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 20.sp,
                        color = TextPrimaryDark
                    )
                    TextButton(
                        onClick = {
                            onStartNewChat()
                            showHistorySheet = false
                        }
                    ) {
                        Text("+ New Chat", color = GoldPill, fontWeight = FontWeight.Bold)
                    }
                }
                Spacer(modifier = Modifier.height(10.dp))

                if (uiState.conversations.isEmpty()) {
                    Text(
                        text = "Belum ada riwayat percakapan tersimpan untuk ${uiState.brandName}.",
                        fontSize = 13.sp,
                        color = TextSecondaryDark
                    )
                } else {
                    uiState.conversations.forEach { conv ->
                        val cid = conv.id.orEmpty()
                        val isActive = cid == uiState.activeConversationId
                        Surface(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(bottom = 8.dp)
                                .clickable {
                                    if (cid.isNotBlank()) {
                                        onOpenConversation(cid)
                                        showHistorySheet = false
                                    }
                                },
                            shape = RoundedCornerShape(16.dp),
                            color = if (isActive) EspressoCardElevated else EspressoDark,
                            border = BorderStroke(1.dp, if (isActive) GoldPill else EspressoBorderDark)
                        ) {
                            Row(
                                modifier = Modifier.padding(14.dp),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = conv.title.orEmpty().ifBlank { "Diskusi Bisnis" },
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = TextPrimaryDark,
                                        maxLines = 2
                                    )
                                    Spacer(modifier = Modifier.height(2.dp))
                                    Text(
                                        text = "${conv.messageCount} pesan · ${formatIsoTimestampShort(conv.updatedAt)}",
                                        fontSize = 11.sp,
                                        color = TextSecondaryDark
                                    )
                                }
                                IconButton(onClick = { if (cid.isNotBlank()) onDeleteConversation(cid) }) {
                                    Icon(Icons.Rounded.DeleteOutline, contentDescription = "Delete", tint = Color(0xFFFF9B9B))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun ChatMessageCard(
    msg: ChatUiMessage,
    context: Context,
    isMutatingPlan: Boolean,
    onTapFollowUp: (String) -> Unit,
    onSaveSuggestedPlan: (SuggestedActionPlanDto) -> Unit
) {
    Surface(
        modifier = Modifier.fillMaxWidth(),
        shape = RoundedCornerShape(18.dp),
        color = when {
            msg.isError -> Color(0xFF3E1818)
            msg.isUser -> EspressoCardElevated
            else -> EspressoCard
        },
        border = BorderStroke(1.dp, EspressoBorderDark)
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    text = if (msg.isUser) "You" else "✦ SENTRA AI",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = if (msg.isUser) TextSecondaryDark else GoldPill
                )
                if (!msg.isUser && !msg.source.isNullOrBlank()) {
                    Text(
                        text = if (msg.source == "llm") (msg.model ?: "LLM") else "Data Fallback",
                        fontSize = 10.sp,
                        color = TextSecondaryDark
                    )
                }
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = msg.text.replace("**", ""),
                fontSize = 13.sp,
                color = TextPrimaryDark,
                lineHeight = 20.sp
            )

            // Evidence box (PRD Section 4 Screen 5)
            if (msg.evidence.isNotEmpty()) {
                Spacer(modifier = Modifier.height(10.dp))
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(12.dp))
                        .background(Color(0xFF19100B))
                        .padding(10.dp)
                ) {
                    Text("EVIDENCE (DATA NYATA)", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = GoldAccent)
                    Spacer(modifier = Modifier.height(4.dp))
                    msg.evidence.forEach { ev ->
                        Text("• $ev", fontSize = 12.sp, color = TextSecondaryDark, lineHeight = 17.sp)
                    }
                }
            }

            // Recommendations list
            if (msg.recommendations.isNotEmpty()) {
                Spacer(modifier = Modifier.height(10.dp))
                Text("RECOMMENDATIONS", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = GoldPill)
                Spacer(modifier = Modifier.height(4.dp))
                msg.recommendations.forEachIndexed { idx, rec ->
                    Text("${idx + 1}. $rec", fontSize = 12.sp, color = TextPrimaryDark, lineHeight = 18.sp)
                }
            }

            // Suggested Action Plan CTA (Save directly to POST /action-plans!)
            msg.suggestedActionPlan?.let { plan ->
                val items = plan.items.orEmpty().filter { it.isNotBlank() }
                if (!plan.title.isNullOrBlank() && items.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(14.dp))
                            .background(Color(0xFF312115))
                            .padding(12.dp)
                    ) {
                        Text("SUGGESTED ACTION PLAN", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = GoldPill)
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(plan.title, fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimaryDark)
                        Spacer(modifier = Modifier.height(6.dp))
                        items.forEach { step ->
                            Text("☐ $step", fontSize = 12.sp, color = TextSecondaryDark, lineHeight = 17.sp)
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        Button(
                            onClick = { onSaveSuggestedPlan(plan) },
                            enabled = !isMutatingPlan,
                            modifier = Modifier.fillMaxWidth().height(42.dp),
                            shape = RoundedCornerShape(50),
                            colors = ButtonDefaults.buttonColors(containerColor = GoldPill, contentColor = EspressoPrimary)
                        ) {
                            Icon(Icons.Rounded.BookmarkAdd, null, modifier = Modifier.size(16.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Save as Action Plan", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                        }
                    }
                }
            }

            // Copy & Share for Assistant answers
            if (!msg.isUser && !msg.isError && msg.text.isNotBlank()) {
                Spacer(modifier = Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(
                        modifier = Modifier.clickable {
                            val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                            cm.setPrimaryClip(ClipData.newPlainText("SENTRA AI", msg.text))
                            Toast.makeText(context, "Jawaban disalin!", Toast.LENGTH_SHORT).show()
                        },
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Rounded.ContentCopy, null, tint = TextSecondaryDark, modifier = Modifier.size(14.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Copy", fontSize = 11.sp, color = TextSecondaryDark)
                    }
                    Row(
                        modifier = Modifier.clickable {
                            val share = Intent(Intent.ACTION_SEND).apply {
                                type = "text/plain"
                                putExtra(Intent.EXTRA_TEXT, msg.text)
                            }
                            context.startActivity(Intent.createChooser(share, "Share AI Insight"))
                        },
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(Icons.Rounded.Share, null, tint = GoldAccent, modifier = Modifier.size(14.dp))
                        Spacer(modifier = Modifier.width(4.dp))
                        Text("Share", fontSize = 11.sp, color = GoldAccent)
                    }
                }
            }

            // Suggested follow-up chips
            if (msg.suggestedFollowUps.isNotEmpty()) {
                Spacer(modifier = Modifier.height(10.dp))
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    msg.suggestedFollowUps.forEach { q ->
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(50))
                                .background(EspressoCardElevated)
                                .clickable { onTapFollowUp(q) }
                                .padding(horizontal = 12.dp, vertical = 7.dp)
                        ) {
                            Text(q, fontSize = 11.sp, color = GoldPill, fontWeight = FontWeight.Medium)
                        }
                    }
                }
            }
        }
    }
}
