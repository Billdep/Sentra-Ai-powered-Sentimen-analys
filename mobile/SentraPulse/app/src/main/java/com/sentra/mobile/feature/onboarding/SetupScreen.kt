package com.sentra.mobile.feature.onboarding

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
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sentra.mobile.core.design.*
import com.sentra.mobile.core.network.PlatformSourceDto
import com.sentra.mobile.presentation.SentraUiState

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SetupWorkspaceScreen(
    uiState: SentraUiState,
    isCreateNewMode: Boolean = false,
    onBack: () -> Unit,
    onSaveAndAnalyze: (
        brandName: String,
        category: String,
        location: String,
        positioning: String,
        platforms: List<PlatformSourceDto>,
        runAnalysisImmediately: Boolean
    ) -> Unit
) {
    val existing = if (isCreateNewMode) null else uiState.activeBrandProfile
    val existingPlatforms = existing?.safePlatforms().orEmpty().associateBy { it.platform.lowercase() }

    var businessName by remember(existing?.brandName, isCreateNewMode) {
        mutableStateOf(existing?.safeName() ?: if (isCreateNewMode) "" else uiState.brandName)
    }
    var location by remember(existing?.location, isCreateNewMode) {
        mutableStateOf(existing?.safeLocation() ?: if (isCreateNewMode) "" else uiState.brandLocation)
    }
    var positioning by remember(existing?.positioning, isCreateNewMode) {
        mutableStateOf(existing?.positioning.orEmpty())
    }
    var selectedCategory by remember(existing?.industry, isCreateNewMode) {
        mutableStateOf(
            existing?.safeIndustry()?.ifBlank { "Food & Beverage" }
                ?: uiState.brandCategory.ifBlank { "Food & Beverage" }
        )
    }

    // 4 real backend-supported platforms (PRD Section 3.1 Integrity Rule: no hardcoded fake URLs)
    var googleUrl by remember(existing?.brandName, isCreateNewMode) {
        mutableStateOf(existingPlatforms["google"]?.url.orEmpty())
    }
    var instagramUrl by remember(existing?.brandName, isCreateNewMode) {
        mutableStateOf(existingPlatforms["instagram"]?.url.orEmpty())
    }
    var youtubeUrl by remember(existing?.brandName, isCreateNewMode) {
        mutableStateOf(existingPlatforms["youtube"]?.url.orEmpty())
    }
    var twitterHandle by remember(existing?.brandName, isCreateNewMode) {
        mutableStateOf(existingPlatforms["twitter"]?.url.orEmpty())
    }
    var expandedPlatform by remember { mutableStateOf<String?>("youtube") }

    // PRD Section 3.1 exact 7 categories
    val categories = listOf(
        "Food & Beverage",
        "Retail",
        "Beauty & Wellness",
        "Fashion",
        "Services",
        "Education",
        "Other"
    )

    val connectedCount = listOf(googleUrl, instagramUrl, youtubeUrl, twitterHandle).count { it.isNotBlank() }

    fun collectSources(): List<PlatformSourceDto> = buildList {
        if (googleUrl.isNotBlank()) add(PlatformSourceDto("google", googleUrl.trim()))
        if (instagramUrl.isNotBlank()) add(PlatformSourceDto("instagram", instagramUrl.trim()))
        if (youtubeUrl.isNotBlank()) add(PlatformSourceDto("youtube", youtubeUrl.trim()))
        if (twitterHandle.isNotBlank()) add(PlatformSourceDto("twitter", twitterHandle.trim()))
    }

    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp)
        ) {
            IconButton(
                onClick = onBack,
                modifier = Modifier
                    .size(44.dp)
                    .clip(CircleShape)
                    .background(Color.White)
            ) {
                Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = EspressoPrimary)
            }

            Spacer(modifier = Modifier.height(12.dp))
            Text(
                text = if (existing == null) "Set up your business" else "Edit Business Profile",
                fontFamily = DisplaySerif,
                fontWeight = FontWeight.Bold,
                fontSize = 26.sp,
                color = TextPrimaryLight
            )
            Spacer(modifier = Modifier.height(4.dp))
            Text(
                text = "Lengkapi profil bisnis dan hubungkan minimal 1 sumber data nyata (URL / handle asli).",
                fontSize = 13.sp,
                color = TextSecondaryLight,
                lineHeight = 18.sp
            )

            Spacer(modifier = Modifier.height(16.dp))

            // STEP 1: Business Profile (PRD 3.1 Step 1 of 3)
            SentraCard(cornerRadius = 22) {
                Text("STEP 1 · BUSINESS PROFILE", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = WarmOrange, letterSpacing = 0.7.sp)
                Spacer(modifier = Modifier.height(12.dp))

                Text("BUSINESS NAME *", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedTextField(
                    value = businessName,
                    onValueChange = { businessName = it },
                    placeholder = { Text("Contoh: Kopi Senja", fontSize = 13.sp) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = SoftFieldBg,
                        unfocusedContainerColor = SoftFieldBg,
                        focusedBorderColor = EspressoPrimary,
                        unfocusedBorderColor = Color.Transparent
                    )
                )

                Spacer(modifier = Modifier.height(12.dp))
                Text("LOCATION *", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedTextField(
                    value = location,
                    onValueChange = { location = it },
                    placeholder = { Text("Contoh: Malang, Indonesia", fontSize = 13.sp) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = SoftFieldBg,
                        unfocusedContainerColor = SoftFieldBg,
                        focusedBorderColor = EspressoPrimary,
                        unfocusedBorderColor = Color.Transparent
                    )
                )

                Spacer(modifier = Modifier.height(12.dp))
                Text("BRAND POSITIONING (OPSIONAL)", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedTextField(
                    value = positioning,
                    onValueChange = { positioning = it },
                    placeholder = { Text("Contoh: Kopi lokal dengan pelayanan hangat", fontSize = 13.sp) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = SoftFieldBg,
                        unfocusedContainerColor = SoftFieldBg,
                        focusedBorderColor = EspressoPrimary,
                        unfocusedBorderColor = Color.Transparent
                    )
                )

                Spacer(modifier = Modifier.height(14.dp))
                Text("BUSINESS CATEGORY *", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(8.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    categories.forEach { cat ->
                        val active = cat == selectedCategory
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(50))
                                .background(if (active) EspressoPrimary else SoftFieldBg)
                                .clickable { selectedCategory = cat }
                                .padding(horizontal = 14.dp, vertical = 8.dp)
                        ) {
                            Text(
                                text = cat,
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (active) Color.White else TextSecondaryLight
                            )
                        }
                    }
                }
            }

            Spacer(modifier = Modifier.height(18.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text("STEP 2 · CONNECT REAL SOURCES", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = WarmOrange, letterSpacing = 0.7.sp)
                Text("$connectedCount of 4 filled", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = EspressoPrimary)
            }
            Spacer(modifier = Modifier.height(8.dp))

            // STEP 2: Real Sources Input
            SentraCard(cornerRadius = 22) {
                SourceRowItem(
                    icon = Icons.Rounded.PlayCircleOutline,
                    title = "YouTube",
                    hint = "https://www.youtube.com/watch?v=... atau @channel",
                    value = youtubeUrl,
                    onValueChange = { youtubeUrl = it },
                    isExpanded = expandedPlatform == "youtube",
                    onToggleExpand = { expandedPlatform = if (expandedPlatform == "youtube") null else "youtube" }
                )
                HorizontalDivider(color = SubtleBorder, modifier = Modifier.padding(vertical = 10.dp))
                SourceRowItem(
                    icon = Icons.Rounded.Storefront,
                    title = "Google Reviews",
                    hint = "Link share Google Maps atau Nama Lokasi + Kota",
                    value = googleUrl,
                    onValueChange = { googleUrl = it },
                    isExpanded = expandedPlatform == "google",
                    onToggleExpand = { expandedPlatform = if (expandedPlatform == "google") null else "google" }
                )
                HorizontalDivider(color = SubtleBorder, modifier = Modifier.padding(vertical = 10.dp))
                SourceRowItem(
                    icon = Icons.Rounded.CameraAlt,
                    title = "Instagram",
                    hint = "https://www.instagram.com/reel/... atau /p/...",
                    value = instagramUrl,
                    onValueChange = { instagramUrl = it },
                    isExpanded = expandedPlatform == "instagram",
                    onToggleExpand = { expandedPlatform = if (expandedPlatform == "instagram") null else "instagram" }
                )
                HorizontalDivider(color = SubtleBorder, modifier = Modifier.padding(vertical = 10.dp))
                SourceRowItem(
                    icon = Icons.Rounded.Tag,
                    title = "X (Twitter)",
                    hint = "@username akun bisnis",
                    value = twitterHandle,
                    onValueChange = { twitterHandle = it },
                    isExpanded = expandedPlatform == "twitter",
                    onToggleExpand = { expandedPlatform = if (expandedPlatform == "twitter") null else "twitter" }
                )
            }

            // STEP 3: Real Async Analysis Progress (only visible when actually running)
            if (uiState.isAnalyzing) {
                Spacer(modifier = Modifier.height(14.dp))
                AsyncAnalyzeProgressCard(
                    progressPct = uiState.analyzeProgress,
                    stage = uiState.analyzeStage,
                    stageMessage = uiState.analyzeStageText
                )
            }

            // Transparent platform notice if last analyze failed or returned 0 comments
            if (!uiState.lastAnalyzeNotice.isNullOrBlank()) {
                Spacer(modifier = Modifier.height(12.dp))
                SentraCard(backgroundColor = WarmAmberBg, borderColor = WarmOrange.copy(alpha = 0.35f), cornerRadius = 18) {
                    Text("Status Penarikan Data", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = WarmOrange)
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
                }
            }

            Spacer(modifier = Modifier.height(18.dp))
            Button(
                onClick = {
                    onSaveAndAnalyze(
                        businessName,
                        selectedCategory,
                        location,
                        positioning,
                        collectSources(),
                        true
                    )
                },
                enabled = !uiState.isAnalyzing && !uiState.isLoading && businessName.isNotBlank() && connectedCount > 0,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp),
                shape = RoundedCornerShape(50),
                colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary, contentColor = Color.White)
            ) {
                if (uiState.isAnalyzing) {
                    CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                    Spacer(modifier = Modifier.width(10.dp))
                    Text("Running First Pulse...", fontWeight = FontWeight.SemiBold)
                } else {
                    Text("Save & Run Business Pulse  →", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                }
            }

            Spacer(modifier = Modifier.height(10.dp))
            OutlinedButton(
                onClick = {
                    onSaveAndAnalyze(
                        businessName,
                        selectedCategory,
                        location,
                        positioning,
                        collectSources(),
                        false
                    )
                },
                enabled = !uiState.isAnalyzing && !uiState.isLoading && businessName.isNotBlank() && connectedCount > 0,
                modifier = Modifier
                    .fillMaxWidth()
                    .height(48.dp),
                shape = RoundedCornerShape(50),
                border = BorderStroke(1.dp, SubtleBorder),
                colors = ButtonDefaults.outlinedButtonColors(containerColor = Color.White, contentColor = EspressoPrimary)
            ) {
                Text("Save Profile Without Running Analysis", fontWeight = FontWeight.Medium, fontSize = 13.sp)
            }

            Spacer(modifier = Modifier.height(20.dp))
        }
    }
}

@Composable
private fun SourceRowItem(
    icon: ImageVector,
    title: String,
    hint: String,
    value: String,
    onValueChange: (String) -> Unit,
    isExpanded: Boolean,
    onToggleExpand: () -> Unit
) {
    val isFilled = value.isNotBlank()
    Column(modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .clickable { onToggleExpand() },
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {
            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .clip(RoundedCornerShape(10.dp))
                        .background(SoftFieldBg),
                    contentAlignment = Alignment.Center
                ) {
                    Icon(icon, contentDescription = null, tint = EspressoPrimary, modifier = Modifier.size(18.dp))
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(title, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, color = TextPrimaryLight)
                    if (isFilled && !isExpanded) {
                        Text(value.take(36), fontSize = 11.sp, color = TextSecondaryLight, maxLines = 1)
                    }
                }
            }
            SentraStatusPill(
                text = if (isFilled) "✓ Added" else "Add URL",
                backgroundColor = if (isFilled) PositiveBg else SoftFieldBg,
                textColor = if (isFilled) PositiveGreen else TextSecondaryLight
            )
        }
        if (isExpanded) {
            Spacer(modifier = Modifier.height(10.dp))
            OutlinedTextField(
                value = value,
                onValueChange = onValueChange,
                placeholder = { Text(hint, fontSize = 12.sp) },
                singleLine = true,
                modifier = Modifier.fillMaxWidth(),
                shape = RoundedCornerShape(12.dp),
                colors = OutlinedTextFieldDefaults.colors(
                    focusedContainerColor = SoftFieldBg,
                    unfocusedContainerColor = SoftFieldBg,
                    focusedBorderColor = EspressoPrimary,
                    unfocusedBorderColor = Color.Transparent
                )
            )
        }
    }
}
