package com.sentra.mobile.feature.auth

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.rounded.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sentra.mobile.core.design.*

@Composable
fun SplashScreen(
    baseUrl: String
) {
    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(24.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.Center
        ) {
            Box(
                modifier = Modifier
                    .size(64.dp)
                    .clip(CircleShape)
                    .background(EspressoPrimary),
                contentAlignment = Alignment.Center
            ) {
                Icon(
                    imageVector = Icons.Rounded.AutoAwesome,
                    contentDescription = null,
                    tint = GoldPill,
                    modifier = Modifier.size(30.dp)
                )
            }
            Spacer(modifier = Modifier.height(16.dp))
            Text(
                text = "SENTRA Pulse",
                fontFamily = DisplaySerif,
                fontWeight = FontWeight.Bold,
                fontSize = 28.sp,
                color = TextPrimaryLight
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Checking connection to $baseUrl",
                fontSize = 12.sp,
                color = TextSecondaryLight
            )
            Spacer(modifier = Modifier.height(20.dp))
            CircularProgressIndicator(
                color = EspressoPrimary,
                strokeWidth = 2.5.dp,
                modifier = Modifier.size(28.dp)
            )
        }
    }
}

@Composable
fun LoginScreen(
    isLoading: Boolean,
    isBackendLive: Boolean,
    baseUrl: String,
    healthMessage: String?,
    onUpdateBaseUrl: (String) -> Unit,
    onLogin: (email: String, password: String) -> Unit,
    onContinueWithoutLogin: () -> Unit,
    onGoToSignUp: () -> Unit
) {
    var slideIndex by remember { mutableIntStateOf(0) }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }
    var showServerDialog by remember { mutableStateOf(false) }

    // 3 Onboarding Slides strictly matching PRD_SENTRA_PULSE_MOBILE.md Section 3.1
    val slides = listOf(
        Triple(
            "UNDERSTAND YOUR CUSTOMERS",
            "Your customers are talking.\nAre you listening?",
            "Kumpulkan ulasan nyata dari Google Reviews, Instagram, YouTube, dan X dalam satu Business Pulse."
        ),
        Triple(
            "UNDERSTAND YOUR BUSINESS",
            "Turn customer feedback\ninto insights that matter.",
            "Pantau Health Score (0–100) dan deteksi klaster keluhan paling mendesak sebelum membesar."
        ),
        Triple(
            "TAKE ACTION & MEASURE",
            "Know what needs attention\nand what to do next.",
            "Buat Action Plan dari bukti nyata, jalankan checklist, lalu analisis ulang untuk melihat perbaikannya."
        )
    )

    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 16.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(EspressoPrimary)
                    )
                    Spacer(modifier = Modifier.width(10.dp))
                    Text(
                        text = "SENTRA Pulse",
                        fontFamily = DisplaySerif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp,
                        color = TextPrimaryLight
                    )
                }

                // Server status pill (clickable to configure LAN/Emulator Base URL)
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(50))
                        .background(if (isBackendLive) PositiveBg else WarmAmberBg)
                        .clickable { showServerDialog = true }
                        .padding(horizontal = 10.dp, vertical = 6.dp)
                ) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(
                            imageVector = if (isBackendLive) Icons.Rounded.CloudDone else Icons.Rounded.SettingsEthernet,
                            contentDescription = "Server Settings",
                            tint = if (isBackendLive) PositiveGreen else WarmOrange,
                            modifier = Modifier.size(14.dp)
                        )
                        Spacer(modifier = Modifier.width(5.dp))
                        Text(
                            text = if (isBackendLive) "Backend Live" else "Set Server URL",
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = if (isBackendLive) PositiveGreen else WarmOrange
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // 3-Slide Onboarding Hero Card
            SentraCard(cornerRadius = 24) {
                Text(
                    text = slides[slideIndex].first,
                    fontSize = 11.sp,
                    fontWeight = FontWeight.Bold,
                    color = WarmOrange,
                    letterSpacing = 0.8.sp
                )
                Spacer(modifier = Modifier.height(6.dp))
                Text(
                    text = slides[slideIndex].second,
                    fontFamily = DisplaySerif,
                    fontWeight = FontWeight.Bold,
                    fontSize = 23.sp,
                    lineHeight = 29.sp,
                    color = TextPrimaryLight
                )
                Spacer(modifier = Modifier.height(8.dp))
                Text(
                    text = slides[slideIndex].third,
                    fontSize = 13.sp,
                    color = TextSecondaryLight,
                    lineHeight = 19.sp
                )
                Spacer(modifier = Modifier.height(16.dp))
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        repeat(slides.size) { idx ->
                            Box(
                                modifier = Modifier
                                    .height(6.dp)
                                    .width(if (idx == slideIndex) 22.dp else 6.dp)
                                    .clip(CircleShape)
                                    .background(if (idx == slideIndex) EspressoPrimary else SubtleBorder)
                                    .clickable { slideIndex = idx }
                            )
                        }
                    }
                    Row(
                        modifier = Modifier
                            .clip(RoundedCornerShape(8.dp))
                            .clickable { slideIndex = (slideIndex + 1) % slides.size }
                            .padding(horizontal = 6.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = if (slideIndex < slides.lastIndex) "Next" else "Restart",
                            fontSize = 13.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = WarmOrange
                        )
                        Spacer(modifier = Modifier.width(4.dp))
                        Icon(
                            Icons.AutoMirrored.Rounded.ArrowForward,
                            contentDescription = null,
                            tint = WarmOrange,
                            modifier = Modifier.size(14.dp)
                        )
                    }
                }
            }

            Spacer(modifier = Modifier.height(16.dp))

            // Email & Password Login Card (MVP Backend Auth)
            SentraCard(cornerRadius = 24) {
                Text(
                    text = "Log in to your account",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimaryLight
                )
                Spacer(modifier = Modifier.height(12.dp))

                Text("Email", fontSize = 12.sp, fontWeight = FontWeight.Medium, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    placeholder = { Text("owner@bisnisanda.id", fontSize = 13.sp) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    shape = RoundedCornerShape(16.dp),
                    leadingIcon = {
                        Icon(Icons.Rounded.MailOutline, null, tint = TextSecondaryLight, modifier = Modifier.size(18.dp))
                    },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = SoftFieldBg,
                        unfocusedContainerColor = SoftFieldBg,
                        focusedBorderColor = EspressoPrimary,
                        unfocusedBorderColor = Color.Transparent
                    )
                )

                Spacer(modifier = Modifier.height(12.dp))
                Text("Password", fontSize = 12.sp, fontWeight = FontWeight.Medium, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    placeholder = { Text("Minimal 6 karakter", fontSize = 13.sp) },
                    modifier = Modifier.fillMaxWidth(),
                    singleLine = true,
                    shape = RoundedCornerShape(16.dp),
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    leadingIcon = { Icon(Icons.Rounded.Lock, null, tint = TextSecondaryLight, modifier = Modifier.size(18.dp)) },
                    trailingIcon = {
                        IconButton(onClick = { showPassword = !showPassword }) {
                            Icon(
                                if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                contentDescription = "Toggle password",
                                tint = TextSecondaryLight,
                                modifier = Modifier.size(18.dp)
                            )
                        }
                    },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = SoftFieldBg,
                        unfocusedContainerColor = SoftFieldBg,
                        focusedBorderColor = EspressoPrimary,
                        unfocusedBorderColor = Color.Transparent
                    )
                )

                Spacer(modifier = Modifier.height(18.dp))
                Button(
                    onClick = { onLogin(email, password) },
                    enabled = !isLoading,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(52.dp),
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary, contentColor = Color.White)
                ) {
                    if (isLoading) {
                        CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                    } else {
                        Text("Log in", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))
                Text(
                    text = "or",
                    fontSize = 12.sp,
                    color = TextSecondaryLight,
                    modifier = Modifier.align(Alignment.CenterHorizontally)
                )
                Spacer(modifier = Modifier.height(12.dp))

                // PRD Section 3.1 optional internal demo button (connects to real backend without account)
                OutlinedButton(
                    onClick = onContinueWithoutLogin,
                    enabled = !isLoading,
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(48.dp),
                    shape = RoundedCornerShape(50),
                    border = BorderStroke(1.dp, SubtleBorder),
                    colors = ButtonDefaults.outlinedButtonColors(containerColor = SoftFieldBg, contentColor = TextPrimaryLight)
                ) {
                    Icon(Icons.Rounded.PersonOutline, null, tint = WarmOrange, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Continue without login", fontWeight = FontWeight.Medium, fontSize = 13.sp)
                }
            }

            Spacer(modifier = Modifier.height(18.dp))
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.Center
            ) {
                Text("Belum punya akun? ", fontSize = 13.sp, color = TextSecondaryLight)
                Text(
                    text = "Get Started (Sign Up)",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimaryLight,
                    textDecoration = TextDecoration.Underline,
                    modifier = Modifier.clickable { onGoToSignUp() }
                )
            }
            Spacer(modifier = Modifier.height(16.dp))
        }
    }

    if (showServerDialog) {
        var urlInput by remember(baseUrl) { mutableStateOf(baseUrl) }
        AlertDialog(
            onDismissRequest = { showServerDialog = false },
            containerColor = CreamBackground,
            title = { Text("Backend FastAPI URL", fontFamily = DisplaySerif, fontWeight = FontWeight.Bold) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Emulator: http://10.0.2.2:8080/\nEmulator (adb reverse): http://127.0.0.1:8080/\nHP Fisik (1 Wi-Fi): http://<IP-LAN-PC>:8080/",
                        fontSize = 12.sp,
                        color = TextSecondaryLight
                    )
                    OutlinedTextField(
                        value = urlInput,
                        onValueChange = { urlInput = it },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Base URL") }
                    )
                    if (!healthMessage.isNullOrBlank()) {
                        Text(healthMessage, fontSize = 11.sp, color = TextSecondaryLight)
                    }
                }
            },
            confirmButton = {
                Button(
                    onClick = {
                        onUpdateBaseUrl(urlInput)
                        showServerDialog = false
                    },
                    colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary)
                ) {
                    Text("Save & Test")
                }
            },
            dismissButton = {
                TextButton(onClick = { showServerDialog = false }) { Text("Close", color = TextSecondaryLight) }
            }
        )
    }
}

@Composable
fun SignUpScreen(
    isLoading: Boolean,
    onSignUp: (name: String, email: String, password: String) -> Unit,
    onGoToLogin: () -> Unit
) {
    var ownerName by remember { mutableStateOf("") }
    var email by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var showPassword by remember { mutableStateOf(false) }

    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .imePadding()
                .verticalScroll(rememberScrollState())
                .padding(20.dp)
        ) {
            SentraLogoHeader(subtitle = "Create Account")
            Spacer(modifier = Modifier.height(18.dp))
            Text(
                text = "Mulai pantau kesehatan bisnis Anda.",
                fontFamily = DisplaySerif,
                fontWeight = FontWeight.Bold,
                fontSize = 25.sp,
                lineHeight = 31.sp,
                color = TextPrimaryLight
            )
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Buat akun pemilik bisnis untuk menghubungkan kanal ulasan dan menerima Business Pulse nyata.",
                fontSize = 13.sp,
                color = TextSecondaryLight,
                lineHeight = 19.sp
            )

            Spacer(modifier = Modifier.height(18.dp))
            SentraCard(cornerRadius = 24) {
                Text("Nama Pemilik", fontSize = 12.sp, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedTextField(
                    value = ownerName,
                    onValueChange = { ownerName = it },
                    placeholder = { Text("Nama lengkap Anda", fontSize = 13.sp) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    leadingIcon = { Icon(Icons.Rounded.PersonOutline, null, tint = TextSecondaryLight, modifier = Modifier.size(18.dp)) },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = SoftFieldBg,
                        unfocusedContainerColor = SoftFieldBg,
                        focusedBorderColor = EspressoPrimary,
                        unfocusedBorderColor = Color.Transparent
                    )
                )

                Spacer(modifier = Modifier.height(12.dp))
                Text("Email", fontSize = 12.sp, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedTextField(
                    value = email,
                    onValueChange = { email = it },
                    placeholder = { Text("owner@bisnisanda.id", fontSize = 13.sp) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    leadingIcon = { Icon(Icons.Rounded.MailOutline, null, tint = TextSecondaryLight, modifier = Modifier.size(18.dp)) },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = SoftFieldBg,
                        unfocusedContainerColor = SoftFieldBg,
                        focusedBorderColor = EspressoPrimary,
                        unfocusedBorderColor = Color.Transparent
                    )
                )

                Spacer(modifier = Modifier.height(12.dp))
                Text("Password", fontSize = 12.sp, color = TextSecondaryLight)
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedTextField(
                    value = password,
                    onValueChange = { password = it },
                    placeholder = { Text("Minimal 6 karakter", fontSize = 13.sp) },
                    singleLine = true,
                    modifier = Modifier.fillMaxWidth(),
                    shape = RoundedCornerShape(14.dp),
                    visualTransformation = if (showPassword) VisualTransformation.None else PasswordVisualTransformation(),
                    leadingIcon = { Icon(Icons.Rounded.Lock, null, tint = TextSecondaryLight, modifier = Modifier.size(18.dp)) },
                    trailingIcon = {
                        IconButton(onClick = { showPassword = !showPassword }) {
                            Icon(
                                if (showPassword) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
                                contentDescription = "Toggle password",
                                tint = TextSecondaryLight
                            )
                        }
                    },
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedContainerColor = SoftFieldBg,
                        unfocusedContainerColor = SoftFieldBg,
                        focusedBorderColor = EspressoPrimary,
                        unfocusedBorderColor = Color.Transparent
                    )
                )

                Spacer(modifier = Modifier.height(18.dp))
                Button(
                    onClick = { onSignUp(ownerName, email, password) },
                    enabled = !isLoading,
                    modifier = Modifier.fillMaxWidth().height(52.dp),
                    shape = RoundedCornerShape(50),
                    colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary, contentColor = Color.White)
                ) {
                    if (isLoading) {
                        CircularProgressIndicator(color = Color.White, strokeWidth = 2.dp, modifier = Modifier.size(20.dp))
                    } else {
                        Text("Create Account  →", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                    }
                }
            }

            Spacer(modifier = Modifier.height(20.dp))
            Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.Center) {
                Text("Sudah punya akun? ", fontSize = 13.sp, color = TextSecondaryLight)
                Text(
                    text = "Log in",
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Bold,
                    color = TextPrimaryLight,
                    textDecoration = TextDecoration.Underline,
                    modifier = Modifier.clickable { onGoToLogin() }
                )
            }
        }
    }
}
