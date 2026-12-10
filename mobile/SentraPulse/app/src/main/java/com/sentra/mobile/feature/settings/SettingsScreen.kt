package com.sentra.mobile.feature.settings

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
import androidx.compose.material.icons.automirrored.rounded.ExitToApp
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sentra.mobile.core.design.*
import com.sentra.mobile.core.network.BrandProfileDto
import com.sentra.mobile.presentation.SentraUiState

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun SettingsScreen(
    uiState: SentraUiState,
    onBack: () -> Unit,
    onSelectBrand: (BrandProfileDto) -> Unit,
    onEditWorkspace: () -> Unit,
    onAddNewBusiness: () -> Unit,
    onUpdateBaseUrl: (String) -> Unit,
    onSelectEngine: (String) -> Unit,
    onSelectLimitPerPlatform: (Int) -> Unit,
    onSaveAlertConfig: (enabled: Boolean, thresholdPct: Double, webhookUrl: String, emailTo: String) -> Unit,
    onSendTestAlert: () -> Unit,
    onSaveInstagramSession: (sessionId: String, csrfToken: String, minDelay: Double?, maxDelay: Double?, maxReqPerMin: Int?) -> Unit,
    onQuickPredict: (String) -> Unit,
    onLogout: () -> Unit
) {
    var baseUrlInput by remember(uiState.baseUrl) { mutableStateOf(uiState.baseUrl) }
    var showIgDialog by remember { mutableStateOf(false) }

    // Alert config editable state synchronized with GET /alerts/config
    val cfg = uiState.alertConfig
    var alertEnabled by remember(cfg?.brandName, cfg?.enabled) { mutableStateOf(cfg?.enabled ?: false) }
    var alertThreshold by remember(cfg?.brandName, cfg?.negativeThresholdPct) {
        mutableStateOf((cfg?.negativeThresholdPct ?: 25.0).toInt().toString())
    }
    var alertWebhook by remember(cfg?.brandName, cfg?.webhookUrl) { mutableStateOf(cfg?.webhookUrl.orEmpty()) }
    var alertEmail by remember(cfg?.brandName, cfg?.emailTo) { mutableStateOf(cfg?.emailTo.orEmpty()) }

    // Optional Quick Sentiment Tester (POST /predict_sentiment)
    var quickTestText by remember { mutableStateOf("") }

    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp)
                .padding(bottom = 28.dp)
        ) {
            // Top Bar (Back to Pulse Home)
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically
            ) {
                IconButton(
                    onClick = onBack,
                    modifier = Modifier.size(42.dp).clip(CircleShape).background(Color.White)
                ) {
                    Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = EspressoPrimary)
                }
                Spacer(modifier = Modifier.width(12.dp))
                Column {
                    Text(
                        text = "Profile & Settings",
                        fontFamily = DisplaySerif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 22.sp,
                        color = TextPrimaryLight
                    )
                    Text(
                        text = buildString {
                            append(uiState.userName.ifBlank { "Owner" })
                            if (uiState.userEmail.isNotBlank()) append(" · ${uiState.userEmail}")
                            else if (uiState.isGuestMode) append(" · Mode Tanpa Login")
                        },
                        fontSize = 12.sp,
                        color = TextSecondaryLight
                    )
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // 1. BUSINESS WORKSPACE & MULTI-BRAND SWITCHER (/brands)
            SentraCard(cornerRadius = 22) {
                Text("BUSINESS PROFILES", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight, letterSpacing = 0.7.sp)
                Spacer(modifier = Modifier.height(10.dp))
                FlowRow(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    uiState.brands.forEach { b ->
                        val active = b.safeName().equals(uiState.brandName, ignoreCase = true)
                        Box(
                            modifier = Modifier
                                .clip(RoundedCornerShape(50))
                                .background(if (active) EspressoPrimary else SoftFieldBg)
                                .clickable { if (!active) onSelectBrand(b) }
                                .padding(horizontal = 14.dp, vertical = 8.dp)
                        ) {
                            Text(
                                text = b.safeName(),
                                fontSize = 12.sp,
                                fontWeight = FontWeight.SemiBold,
                                color = if (active) Color.White else TextPrimaryLight
                            )
                        }
                    }
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(GoldPill)
                            .clickable { onEditWorkspace() }
                            .padding(horizontal = 14.dp, vertical = 8.dp)
                    ) {
                        Text("Edit Active Sources", fontSize = 12.sp, fontWeight = FontWeight.Bold, color = EspressoPrimary)
                    }
                    Box(
                        modifier = Modifier
                            .clip(RoundedCornerShape(50))
                            .background(SoftFieldBg)
                            .clickable { onAddNewBusiness() }
                            .padding(horizontal = 14.dp, vertical = 8.dp)
                    ) {
                        Text("+ Add Business", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = EspressoPrimary)
                    }
                }
                if (uiState.brandLocation.isNotBlank() || uiState.brandCategory.isNotBlank()) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text(
                        text = listOfNotNull(
                            uiState.brandCategory.takeIf { it.isNotBlank() },
                            uiState.brandLocation.takeIf { it.isNotBlank() }
                        ).joinToString(" · "),
                        fontSize = 12.sp,
                        color = TextSecondaryLight
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // 2. BACKEND CONNECTION & AI ENGINE (/health)
            SentraCard(cornerRadius = 22) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("BACKEND FASTAPI URL", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                    SentraStatusPill(
                        text = if (uiState.isBackendLive) "Connected" else "Offline",
                        backgroundColor = if (uiState.isBackendLive) PositiveBg else NegativeBg,
                        textColor = if (uiState.isBackendLive) PositiveGreen else NegativeRed
                    )
                }
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = baseUrlInput,
                    onValueChange = { baseUrlInput = it },
                    placeholder = { Text("http://10.0.2.2:8080/", fontSize = 12.sp) },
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
                Spacer(modifier = Modifier.height(8.dp))
                Button(
                    onClick = { onUpdateBaseUrl(baseUrlInput) },
                    modifier = Modifier.fillMaxWidth().height(44.dp),
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary)
                ) {
                    Text("Save & Test Connection (/health)", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                }
                uiState.healthCheckMessage?.let { msg ->
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(msg, fontSize = 11.sp, color = TextSecondaryLight, lineHeight = 16.sp)
                }

                Spacer(modifier = Modifier.height(14.dp))
                Text("AI SENTIMENT ENGINE", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    uiState.availableEngines.forEach { engine ->
                        val active = uiState.selectedEngine == engine
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(50))
                                .background(if (active) EspressoPrimary else SoftFieldBg)
                                .clickable { onSelectEngine(engine) }
                                .padding(vertical = 9.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = engine.uppercase(),
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (active) Color.White else TextSecondaryLight
                            )
                        }
                    }
                }

                Spacer(modifier = Modifier.height(14.dp))
                Text("MAX KOMENTAR / PLATFORM", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(8.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(50, 100, 200, 300).forEach { limitOption ->
                        val active = uiState.limitPerPlatform == limitOption
                        Box(
                            modifier = Modifier
                                .weight(1f)
                                .clip(RoundedCornerShape(50))
                                .background(if (active) EspressoPrimary else SoftFieldBg)
                                .clickable { onSelectLimitPerPlatform(limitOption) }
                                .padding(vertical = 9.dp),
                            contentAlignment = Alignment.Center
                        ) {
                            Text(
                                text = "$limitOption",
                                fontSize = 11.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (active) Color.White else TextSecondaryLight
                            )
                        }
                    }
                }
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = "Aktif: ${uiState.limitPerPlatform} komentar/platform · Scraping paralel & time budget menjaga backend tetap cepat.",
                    fontSize = 11.sp,
                    color = TextSecondaryLight,
                    lineHeight = 15.sp
                )
            }

            Spacer(modifier = Modifier.height(12.dp))

            // 3. AUTOMATED CRISIS ALERTS (GET/PUT /alerts/config + POST /alerts/test)
            SentraCard(cornerRadius = 22) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text("AUTOMATED CRISIS ALERTS", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                        Spacer(modifier = Modifier.height(2.dp))
                        Text("Webhook & Email Notification", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = TextPrimaryLight)
                    }
                    Switch(
                        checked = alertEnabled,
                        onCheckedChange = { alertEnabled = it }
                    )
                }

                Spacer(modifier = Modifier.height(10.dp))
                Text("NEGATIVE THRESHOLD (%)", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(5.dp))
                OutlinedTextField(
                    value = alertThreshold,
                    onValueChange = { alertThreshold = it.filter { ch -> ch.isDigit() || ch == '.' } },
                    placeholder = { Text("25", fontSize = 13.sp) },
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
                Spacer(modifier = Modifier.height(10.dp))
                Text("WEBHOOK URL (DISCORD / SLACK / WA GATEWAY)", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(5.dp))
                OutlinedTextField(
                    value = alertWebhook,
                    onValueChange = { alertWebhook = it },
                    placeholder = { Text("https://discord.com/api/webhooks/...", fontSize = 12.sp) },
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
                Spacer(modifier = Modifier.height(10.dp))
                Text("ALERT EMAIL (OPSIONAL)", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(5.dp))
                OutlinedTextField(
                    value = alertEmail,
                    onValueChange = { alertEmail = it },
                    placeholder = { Text("owner@bisnisanda.id", fontSize = 12.sp) },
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
                Spacer(modifier = Modifier.height(10.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(
                        onClick = {
                            onSaveAlertConfig(
                                alertEnabled,
                                alertThreshold.toDoubleOrNull() ?: 25.0,
                                alertWebhook,
                                alertEmail
                            )
                        },
                        modifier = Modifier.weight(1f).height(44.dp),
                        shape = RoundedCornerShape(50),
                        colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary)
                    ) {
                        Text("Save Alert", fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
                    }
                    OutlinedButton(
                        onClick = onSendTestAlert,
                        modifier = Modifier.weight(1f).height(44.dp),
                        shape = RoundedCornerShape(50),
                        border = BorderStroke(1.dp, SubtleBorder)
                    ) {
                        Text("Test Alert", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = EspressoPrimary)
                    }
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // 4. INSTAGRAM SESSION & RATE LIMIT (GET/POST /config/instagram)
            val igCfg = uiState.instagramConfig
            SentraCard(cornerRadius = 22) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clickable { showIgDialog = true }
                        .padding(vertical = 4.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.weight(1f)) {
                        Icon(Icons.Rounded.CameraAlt, null, tint = EspressoPrimary, modifier = Modifier.size(20.dp))
                        Spacer(modifier = Modifier.width(10.dp))
                        Column {
                            Text("Instagram Session & CSRF Config", fontSize = 13.sp, fontWeight = FontWeight.Bold, color = TextPrimaryLight)
                            Text(
                                text = if (igCfg?.sessionConfigured == true) {
                                    "Aktif (${igCfg.sessionPreview.orEmpty()}) · ${igCfg.maxReqPerMin} req/min"
                                } else {
                                    "Belum dikonfigurasi — ketuk untuk isi sessionid"
                                },
                                fontSize = 11.sp,
                                color = if (igCfg?.sessionConfigured == true) PositiveGreen else TextSecondaryLight
                            )
                        }
                    }
                    Icon(Icons.AutoMirrored.Rounded.KeyboardArrowRight, null, tint = TextSecondaryLight)
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // 5. QUICK SENTIMENT TESTER (POST /predict_sentiment per Backend Brief Section 6)
            SentraCard(cornerRadius = 22) {
                Text("QUICK SENTIMENT TESTER", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedTextField(
                    value = quickTestText,
                    onValueChange = { quickTestText = it },
                    placeholder = { Text("Uji 1 kalimat komentar pelanggan...", fontSize = 12.sp) },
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
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedButton(
                    onClick = { onQuickPredict(quickTestText) },
                    enabled = quickTestText.isNotBlank() && !uiState.isQuickPredicting,
                    modifier = Modifier.fillMaxWidth().height(42.dp),
                    shape = RoundedCornerShape(50),
                    border = BorderStroke(1.dp, SubtleBorder)
                ) {
                    Text(
                        text = if (uiState.isQuickPredicting) "Testing..." else "Test Sentiment (${uiState.selectedEngine.uppercase()})",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = EspressoPrimary
                    )
                }
                uiState.quickPredictResult?.let { pred ->
                    Spacer(modifier = Modifier.height(8.dp))
                    val lbl = pred.predictedLabel ?: "-"
                    val conf = pred.confidenceScore?.let { String.format("%.2f", it) } ?: "-"
                    Text(
                        text = "Hasil: $lbl (score: $conf · engine: ${pred.engineUsed ?: uiState.selectedEngine})",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.Bold,
                        color = when (lbl) {
                            "Positive" -> PositiveGreen
                            "Negative" -> NegativeRed
                            else -> TextPrimaryLight
                        }
                    )
                }
            }

            Spacer(modifier = Modifier.height(12.dp))

            // 6. LOGOUT
            SentraCard(cornerRadius = 22) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 44.dp)
                        .clickable { onLogout() },
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(Icons.AutoMirrored.Rounded.ExitToApp, null, tint = NegativeRed, modifier = Modifier.size(20.dp))
                    Spacer(modifier = Modifier.width(10.dp))
                    Text("Log out", fontSize = 14.sp, fontWeight = FontWeight.Bold, color = NegativeRed)
                }
            }
        }
    }

    if (showIgDialog) {
        val ig = uiState.instagramConfig
        var sessionId by remember { mutableStateOf("") }
        var csrfToken by remember { mutableStateOf("") }
        var maxReq by remember(ig?.maxReqPerMin) { mutableStateOf((ig?.maxReqPerMin ?: 10).toString()) }

        AlertDialog(
            onDismissRequest = { showIgDialog = false },
            containerColor = CreamBackground,
            title = { Text("Instagram Session Config", fontFamily = DisplaySerif, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Tempel cookie sessionid & csrftoken dari Chrome DevTools (Application → Cookies → instagram.com). Kosongkan field jika tidak ingin mengubahnya.",
                        fontSize = 12.sp,
                        color = TextSecondaryLight
                    )
                    OutlinedTextField(
                        value = sessionId,
                        onValueChange = { sessionId = it },
                        label = { Text("sessionid") },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = csrfToken,
                        onValueChange = { csrfToken = it },
                        label = { Text("csrftoken (opsional)") },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    OutlinedTextField(
                        value = maxReq,
                        onValueChange = { maxReq = it.filter { ch -> ch.isDigit() } },
                        label = { Text("Max request / menit (1-30)") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onSaveInstagramSession(
                            sessionId,
                            csrfToken,
                            null,
                            null,
                            maxReq.toIntOrNull()?.coerceIn(1, 30)
                        )
                        showIgDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary)
                ) {
                    Text("Save")
                }
            },
            dismissButton = {
                TextButton(onClick = { showIgDialog = false }) { Text("Cancel", color = TextSecondaryLight) }
            }
        )
    }
}
