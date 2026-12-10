package com.sentra.mobile.core.design

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.widget.Toast
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sentra.mobile.core.network.AssistantReplyResponse
import com.sentra.mobile.core.network.FeedbackCommentDto

/**
 * 4 Bottom Navigation Tabs strictly per PRD_SENTRA_PULSE_MOBILE.md Section 2:
 * 1. Pulse (Home)  2. Issues (Issue Radar)  3. Insights  4. AI (Ask SENTRA)
 * Settings is accessed from the Avatar/Header on Pulse Home;
 * Action Tracker is accessed from Pulse Home & Issue Detail.
 */
enum class SentraTab(val route: String, val label: String, val icon: ImageVector) {
    Pulse("pulse", "Pulse", Icons.Rounded.Home),
    Issues("issues", "Issues", Icons.Rounded.WarningAmber),
    Insights("insights", "Insights", Icons.Rounded.BarChart),
    AI("ai", "AI", Icons.Rounded.AutoAwesome)
}

@Composable
fun WarmCreamBackground(
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(CreamWarmGlow.copy(alpha = 0.55f), CreamBackground, CreamBackground)
                )
            ),
        content = content
    )
}

@Composable
fun DarkEspressoBackground(
    modifier: Modifier = Modifier,
    content: @Composable BoxScope.() -> Unit
) {
    Box(
        modifier = modifier
            .fillMaxSize()
            .background(
                Brush.verticalGradient(
                    colors = listOf(Color(0xFF281910), EspressoDark, Color(0xFF120B07))
                )
            ),
        content = content
    )
}

@Composable
fun SentraCard(
    modifier: Modifier = Modifier,
    backgroundColor: Color = CardSurface,
    borderColor: Color = SubtleBorder,
    cornerRadius: Int = 22,
    onClick: (() -> Unit)? = null,
    content: @Composable ColumnScope.() -> Unit
) {
    Surface(
        modifier = modifier
            .fillMaxWidth()
            .then(if (onClick != null) Modifier.clickable { onClick() } else Modifier),
        shape = RoundedCornerShape(cornerRadius.dp),
        color = backgroundColor,
        border = BorderStroke(1.dp, borderColor),
        shadowElevation = 2.dp
    ) {
        Column(
            modifier = Modifier.padding(16.dp),
            content = content
        )
    }
}

@Composable
fun SentraStatusPill(
    text: String,
    backgroundColor: Color,
    textColor: Color,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .clip(RoundedCornerShape(50))
            .background(backgroundColor)
            .padding(horizontal = 10.dp, vertical = 4.dp)
    ) {
        Text(
            text = text,
            color = textColor,
            fontSize = 11.sp,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1
        )
    }
}

@Composable
fun SentraLogoHeader(
    subtitle: String? = null,
    darkMode: Boolean = false
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Box(
                modifier = Modifier
                    .size(28.dp)
                    .clip(CircleShape)
                    .background(if (darkMode) GoldPill else EspressoPrimary)
            )
            Spacer(modifier = Modifier.width(10.dp))
            Text(
                text = "SENTRA Pulse",
                fontFamily = DisplaySerif,
                fontWeight = FontWeight.Bold,
                fontSize = 18.sp,
                color = if (darkMode) TextPrimaryDark else TextPrimaryLight
            )
        }
        if (subtitle != null) {
            Text(
                text = subtitle,
                fontSize = 12.sp,
                color = if (darkMode) TextSecondaryDark else TextSecondaryLight
            )
        }
    }
}

@Composable
fun SentraFloatingBottomBar(
    currentTab: SentraTab,
    onSelectTab: (SentraTab) -> Unit,
    darkMode: Boolean = false,
    modifier: Modifier = Modifier
) {
    val containerColor = if (darkMode) Color(0xFF21150F) else Color(0xFFFFFFFF)
    val borderColor = if (darkMode) EspressoBorderDark else SubtleBorder
    val activePillBg = if (darkMode) GoldPill else EspressoPrimary
    val activeContentColor = if (darkMode) EspressoPrimary else Color.White
    val inactiveColor = if (darkMode) TextSecondaryDark else TextSecondaryLight

    Box(
        modifier = modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 18.dp, vertical = 10.dp),
        contentAlignment = Alignment.Center
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .shadow(10.dp, RoundedCornerShape(36.dp))
                .clip(RoundedCornerShape(36.dp))
                .background(containerColor)
                .border(1.dp, borderColor, RoundedCornerShape(36.dp))
                .padding(horizontal = 8.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            SentraTab.entries.forEach { tab ->
                val isSelected = tab == currentTab
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .heightIn(min = 48.dp)
                        .clip(RoundedCornerShape(28.dp))
                        .background(if (isSelected) activePillBg else Color.Transparent)
                        .clickable { onSelectTab(tab) }
                        .padding(vertical = 8.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center
                ) {
                    Icon(
                        imageVector = tab.icon,
                        contentDescription = tab.label,
                        tint = if (isSelected) activeContentColor else inactiveColor,
                        modifier = Modifier.size(20.dp)
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = tab.label,
                        fontSize = 11.sp,
                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                        color = if (isSelected) activeContentColor else inactiveColor,
                        maxLines = 1
                    )
                }
            }
        }
    }
}

@Composable
fun AsyncAnalyzeProgressCard(
    progressPct: Int,
    stage: String,
    stageMessage: String,
    modifier: Modifier = Modifier
) {
    val stages = listOf(
        "connecting" to "Connect",
        "collecting_feedback" to "Collect",
        "analyzing_sentiment" to "Analyze",
        "generating_insights" to "Insights"
    )
    SentraCard(modifier = modifier, cornerRadius = 20) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = "ANALYZING REAL FEEDBACK",
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                color = WarmOrange,
                letterSpacing = 0.7.sp
            )
            Text(
                text = "${progressPct.coerceIn(0, 100)}%",
                fontSize = 13.sp,
                fontWeight = FontWeight.ExtraBold,
                color = EspressoPrimary
            )
        }
        Spacer(modifier = Modifier.height(8.dp))
        LinearProgressIndicator(
            progress = { progressPct.coerceIn(0, 100) / 100f },
            modifier = Modifier
                .fillMaxWidth()
                .height(7.dp)
                .clip(RoundedCornerShape(50)),
            color = WarmOrange,
            trackColor = SoftFieldBg
        )
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text = stageMessage.ifBlank { "Menjalankan pipeline analisis di server..." },
            fontSize = 12.sp,
            color = TextPrimaryLight,
            fontWeight = FontWeight.Medium
        )
        Spacer(modifier = Modifier.height(8.dp))
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            val activeIdx = stages.indexOfFirst { it.first == stage }
            stages.forEachIndexed { idx, (_, label) ->
                val reached = activeIdx >= idx || progressPct >= 100
                Text(
                    text = if (reached) "● $label" else "○ $label",
                    fontSize = 10.sp,
                    fontWeight = if (reached) FontWeight.Bold else FontWeight.Normal,
                    color = if (reached) EspressoPrimary else TextSecondaryLight
                )
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CustomerReplyBottomSheet(
    comment: FeedbackCommentDto,
    selectedTone: String,
    isGenerating: Boolean,
    replyResult: AssistantReplyResponse?,
    errorMessage: String?,
    onSelectTone: (String) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val tones = listOf(
        "empathetic" to "Empathetic",
        "apologetic" to "Apologetic",
        "friendly" to "Friendly",
        "formal" to "Formal"
    )

    ModalBottomSheet(
        onDismissRequest = onDismiss,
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
                text = "Generate Customer Reply",
                fontFamily = DisplaySerif,
                fontWeight = FontWeight.Bold,
                fontSize = 20.sp,
                color = TextPrimaryLight
            )
            Spacer(modifier = Modifier.height(8.dp))

            // Original customer comment quote
            SentraCard(backgroundColor = SoftFieldBg, cornerRadius = 16) {
                Text(
                    text = "${comment.user.orEmpty().ifBlank { "Customer" }} · ${comment.platform.orEmpty()}",
                    fontSize = 11.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = TextSecondaryLight
                )
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "\"${comment.text.orEmpty()}\"",
                    fontSize = 13.sp,
                    color = TextPrimaryLight,
                    lineHeight = 18.sp
                )
            }

            Spacer(modifier = Modifier.height(12.dp))
            Text(
                text = "TONE BALASAN",
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
                color = TextSecondaryLight,
                letterSpacing = 0.6.sp
            )
            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                tones.forEach { (key, label) ->
                    val active = selectedTone == key
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(if (active) EspressoPrimary else Color.White)
                            .border(1.dp, if (active) EspressoPrimary else SubtleBorder, RoundedCornerShape(50))
                            .clickable(enabled = !isGenerating) { onSelectTone(key) }
                            .padding(horizontal = 14.dp, vertical = 8.dp)
                    ) {
                        Text(
                            text = label,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (active) Color.White else TextSecondaryLight
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            if (isGenerating) {
                Row(
                    modifier = Modifier.padding(vertical = 16.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    CircularProgressIndicator(
                        color = EspressoPrimary,
                        strokeWidth = 2.dp,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Text("Menyusun draf balasan AI...", fontSize = 13.sp, color = TextSecondaryLight)
                }
            } else if (!errorMessage.isNullOrBlank()) {
                SentraCard(backgroundColor = NegativeBg, borderColor = NegativeRed.copy(alpha = 0.25f), cornerRadius = 16) {
                    Text("Gagal membuat balasan", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = NegativeRed)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(errorMessage, fontSize = 12.sp, color = TextPrimaryLight)
                }
            } else if (replyResult != null) {
                val mainReply = replyResult.reply.orEmpty()
                SentraCard(cornerRadius = 18) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = "REKOMENDASI UTAMA",
                            fontSize = 10.sp,
                            fontWeight = FontWeight.Bold,
                            color = WarmOrange
                        )
                        SentraStatusPill(
                            text = if (replyResult.source == "llm") "AI · ${replyResult.model ?: "LLM"}" else "Template Fallback",
                            backgroundColor = SoftFieldBg,
                            textColor = TextSecondaryLight
                        )
                    }
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = mainReply,
                        fontSize = 13.sp,
                        color = TextPrimaryLight,
                        lineHeight = 19.sp
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    ReplyCopyShareRow(context = context, text = mainReply)
                }

                val alts = replyResult.alternatives.orEmpty().filter { it.isNotBlank() }
                if (alts.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(12.dp))
                    Text(
                        text = "ALTERNATIF BALASAN",
                        fontSize = 10.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextSecondaryLight
                    )
                    Spacer(modifier = Modifier.height(8.dp))
                    alts.forEachIndexed { idx, alt ->
                        SentraCard(cornerRadius = 16) {
                            Text("Opsi ${idx + 1}", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = EspressoPrimary)
                            Spacer(modifier = Modifier.height(4.dp))
                            Text(alt, fontSize = 13.sp, color = TextPrimaryLight, lineHeight = 18.sp)
                            Spacer(modifier = Modifier.height(8.dp))
                            ReplyCopyShareRow(context = context, text = alt)
                        }
                        Spacer(modifier = Modifier.height(8.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun ReplyCopyShareRow(context: Context, text: String) {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedButton(
            onClick = {
                val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                cm.setPrimaryClip(ClipData.newPlainText("SENTRA Reply", text))
                Toast.makeText(context, "Balasan disalin ke clipboard!", Toast.LENGTH_SHORT).show()
            },
            modifier = Modifier.weight(1f).height(40.dp),
            shape = RoundedCornerShape(50),
            border = BorderStroke(1.dp, SubtleBorder)
        ) {
            Icon(Icons.Rounded.ContentCopy, null, modifier = Modifier.size(14.dp), tint = EspressoPrimary)
            Spacer(modifier = Modifier.width(6.dp))
            Text("Copy", fontSize = 12.sp, color = EspressoPrimary)
        }
        Button(
            onClick = {
                val share = Intent(Intent.ACTION_SEND).apply {
                    type = "text/plain"
                    putExtra(Intent.EXTRA_TEXT, text)
                }
                context.startActivity(Intent.createChooser(share, "Share Reply"))
            },
            modifier = Modifier.weight(1f).height(40.dp),
            shape = RoundedCornerShape(50),
            colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary, contentColor = Color.White)
        ) {
            Icon(Icons.Rounded.Share, null, modifier = Modifier.size(14.dp))
            Spacer(modifier = Modifier.width(6.dp))
            Text("Share", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        }
    }
}

fun formatIsoTimestampShort(iso: String?): String {
    if (iso.isNullOrBlank()) return "—"
    return iso.replace("T", " ").take(16)
}
