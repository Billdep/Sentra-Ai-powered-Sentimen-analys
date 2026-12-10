package com.sentra.mobile.feature.pulse

import android.content.Intent
import android.net.Uri
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.automirrored.rounded.Reply
import androidx.compose.material.icons.rounded.Search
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
import com.sentra.mobile.presentation.SentraUiState

@Composable
fun FeedbackExplorerScreen(
    uiState: SentraUiState,
    onBack: () -> Unit,
    onReplyComment: (FeedbackCommentDto) -> Unit
) {
    val context = LocalContext.current
    var selectedSentiment by remember(uiState.feedbackInitialFilter) {
        mutableStateOf(uiState.feedbackInitialFilter)
    }
    var selectedPlatform by remember { mutableStateOf("All") }
    var searchQuery by remember { mutableStateOf("") }

    val sentiments = listOf("All", "Negative", "Neutral", "Positive")
    val platforms = listOf("All", "Google", "Instagram", "YouTube", "Twitter")

    val filtered = uiState.allFeedback.filter { item ->
        val matchesSentiment = selectedSentiment == "All" ||
            item.sentiment.equals(selectedSentiment, ignoreCase = true)
        val matchesPlatform = selectedPlatform == "All" ||
            item.platform.orEmpty().contains(selectedPlatform, ignoreCase = true)
        val matchesSearch = searchQuery.isBlank() ||
            item.text.orEmpty().contains(searchQuery, ignoreCase = true) ||
            item.user.orEmpty().contains(searchQuery, ignoreCase = true) ||
            item.issueLabel.orEmpty().contains(searchQuery, ignoreCase = true)
        matchesSentiment && matchesPlatform && matchesSearch
    }

    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp)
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
                        text = "Feedback Explorer",
                        fontFamily = DisplaySerif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 22.sp,
                        color = TextPrimaryLight
                    )
                    Text(
                        text = "${filtered.size} dari ${uiState.allFeedback.size} ulasan nyata",
                        fontSize = 12.sp,
                        color = TextSecondaryLight
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            OutlinedTextField(
                value = searchQuery,
                onValueChange = { searchQuery = it },
                placeholder = { Text("Cari komentar, user, atau topik...", fontSize = 13.sp) },
                leadingIcon = { Icon(Icons.Rounded.Search, null, tint = TextSecondaryLight, modifier = Modifier.size(18.dp)) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(50),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = Color.White,
                    unfocusedContainerColor = Color.White,
                    focusedBorderColor = EspressoPrimary,
                    unfocusedBorderColor = SubtleBorder
                )
            )

            Spacer(modifier = Modifier.height(10.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                sentiments.forEach { s ->
                    val active = selectedSentiment == s
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(if (active) EspressoPrimary else Color.White)
                            .clickable { selectedSentiment = s }
                            .padding(horizontal = 14.dp, vertical = 7.dp)
                    ) {
                        Text(
                            text = s,
                            fontSize = 12.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (active) Color.White else TextSecondaryLight
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(8.dp))
            Row(
                modifier = Modifier.horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                platforms.forEach { p ->
                    val active = selectedPlatform == p
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(if (active) GoldPill else Color.White)
                            .clickable { selectedPlatform = p }
                            .padding(horizontal = 12.dp, vertical = 6.dp)
                    ) {
                        Text(
                            text = if (p == "Twitter") "X / Twitter" else p,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (active) EspressoPrimary else TextSecondaryLight
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(14.dp))

            if (filtered.isEmpty()) {
                SentraCard(cornerRadius = 20) {
                    Text("Tidak ada komentar untuk filter ini.", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimaryLight)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text("Ubah filter sentimen/platform atau jalankan analisis terlebih dahulu.", fontSize = 12.sp, color = TextSecondaryLight)
                }
            } else {
                filtered.forEach { comment ->
                    val (sBg, sFg) = when (comment.sentiment) {
                        "Positive" -> PositiveBg to PositiveGreen
                        "Negative" -> NegativeBg to NegativeRed
                        else -> SoftFieldBg to TextSecondaryLight
                    }
                    val validUrl = comment.sourceUrl?.takeIf { it.startsWith("http") && it != "#" }

                    SentraCard(cornerRadius = 20) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Text(
                                text = "${comment.user.orEmpty().ifBlank { "Customer" }} · ${comment.platform.orEmpty()}",
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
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
                        Spacer(modifier = Modifier.height(8.dp))
                        Text(
                            text = "\"${comment.text.orEmpty()}\"",
                            fontSize = 14.sp,
                            color = TextPrimaryLight,
                            lineHeight = 20.sp
                        )
                        if (!comment.issueLabel.isNullOrBlank()) {
                            Spacer(modifier = Modifier.height(6.dp))
                            SentraStatusPill(
                                text = comment.issueLabel,
                                backgroundColor = WarmAmberBg,
                                textColor = WarmOrange
                            )
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            val confStr = comment.confidence?.let { "${(it * 100).toInt()}% conf" } ?: ""
                            Text(
                                text = listOfNotNull(
                                    comment.relativeTime?.takeIf { it.isNotBlank() },
                                    confStr.takeIf { it.isNotBlank() }
                                ).joinToString(" · "),
                                fontSize = 11.sp,
                                color = TextSecondaryLight
                            )
                            Row(horizontalArrangement = Arrangement.spacedBy(12.dp), verticalAlignment = Alignment.CenterVertically) {
                                if (validUrl != null) {
                                    Row(
                                        modifier = Modifier.clickable {
                                            runCatching {
                                                context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(validUrl)))
                                            }
                                        },
                                        verticalAlignment = Alignment.CenterVertically
                                    ) {
                                        Icon(Icons.AutoMirrored.Rounded.OpenInNew, null, tint = TextSecondaryLight, modifier = Modifier.size(14.dp))
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text("Source", fontSize = 12.sp, color = TextSecondaryLight)
                                    }
                                }
                                Row(
                                    modifier = Modifier
                                        .clip(RoundedCornerShape(50))
                                        .background(EspressoPrimary)
                                        .clickable { onReplyComment(comment) }
                                        .padding(horizontal = 12.dp, vertical = 6.dp),
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Icon(Icons.AutoMirrored.Rounded.Reply, null, tint = GoldPill, modifier = Modifier.size(14.dp))
                                    Spacer(modifier = Modifier.width(4.dp))
                                    Text("Reply", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = Color.White)
                                }
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                }
            }
            Spacer(modifier = Modifier.height(24.dp))
        }
    }
}
