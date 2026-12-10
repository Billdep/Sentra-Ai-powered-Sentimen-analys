package com.sentra.mobile.feature.notifications

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.sentra.mobile.core.design.*
import com.sentra.mobile.data.NotificationUiItem

@Composable
fun NotificationsScreen(
    notifications: List<NotificationUiItem>,
    onBack: () -> Unit,
    onMarkAllRead: () -> Unit,
    onOpenAlertSettings: () -> Unit
) {
    val todayItems = notifications.filter { it.section == "TODAY" }
    val olderItems = notifications.filter { it.section != "TODAY" }

    WarmCreamBackground {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .verticalScroll(rememberScrollState())
                .padding(horizontal = 20.dp, vertical = 14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    IconButton(
                        onClick = onBack,
                        modifier = Modifier.size(40.dp).clip(CircleShape).background(Color.White)
                    ) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, contentDescription = "Back", tint = EspressoPrimary)
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    Text(
                        text = "Alert Logs",
                        fontFamily = DisplaySerif,
                        fontWeight = FontWeight.Bold,
                        fontSize = 22.sp,
                        color = TextPrimaryLight
                    )
                }
                if (notifications.isNotEmpty()) {
                    Text(
                        text = "Mark all read",
                        fontSize = 12.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = WarmOrange,
                        modifier = Modifier.clickable { onMarkAllRead() }
                    )
                }
            }

            Spacer(modifier = Modifier.height(18.dp))

            if (notifications.isEmpty()) {
                SentraCard(cornerRadius = 22) {
                    Text(
                        text = "Belum ada riwayat alert krisis",
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Bold,
                        color = TextPrimaryLight
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    Text(
                        text = "Riwayat peringatan otomatis (Webhook / Email) akan muncul di sini ketika persentase sentimen negatif melewati ambang batas yang Anda atur di Settings.",
                        fontSize = 13.sp,
                        color = TextSecondaryLight,
                        lineHeight = 19.sp
                    )
                    Spacer(modifier = Modifier.height(14.dp))
                    Button(
                        onClick = onOpenAlertSettings,
                        modifier = Modifier.fillMaxWidth().height(46.dp),
                        shape = RoundedCornerShape(50),
                        colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary, contentColor = Color.White)
                    ) {
                        Text("Configure Crisis Alerts", fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                    }
                }
            } else {
                if (todayItems.isNotEmpty()) {
                    Text("TODAY", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight, letterSpacing = 0.7.sp)
                    Spacer(modifier = Modifier.height(10.dp))
                    todayItems.forEach { item ->
                        NotificationCard(item, onOpenAlertSettings)
                        Spacer(modifier = Modifier.height(12.dp))
                    }
                }

                if (olderItems.isNotEmpty()) {
                    Spacer(modifier = Modifier.height(8.dp))
                    Text("RECENT", fontSize = 11.sp, fontWeight = FontWeight.Bold, color = TextSecondaryLight, letterSpacing = 0.7.sp)
                    Spacer(modifier = Modifier.height(10.dp))
                    olderItems.forEach { item ->
                        NotificationCard(item, onOpenAlertSettings)
                        Spacer(modifier = Modifier.height(12.dp))
                    }
                }
            }
        }
    }
}

@Composable
private fun NotificationCard(
    item: NotificationUiItem,
    onOpenSettings: () -> Unit
) {
    val (badgeBg, badgeFg) = when (item.type) {
        "spike" -> NegativeBg to NegativeRed
        "integration" -> WarmAmberBg to WarmOrange
        else -> PositiveBg to PositiveGreen
    }

    SentraCard(cornerRadius = 20) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            SentraStatusPill(text = item.badge, backgroundColor = badgeBg, textColor = badgeFg)
            Text(item.time, fontSize = 11.sp, color = TextSecondaryLight)
        }
        Spacer(modifier = Modifier.height(10.dp))
        Text(
            text = item.title,
            fontSize = 15.sp,
            fontWeight = FontWeight.Bold,
            color = TextPrimaryLight
        )
        Spacer(modifier = Modifier.height(4.dp))
        Text(
            text = item.subtitle,
            fontSize = 13.sp,
            color = TextSecondaryLight,
            lineHeight = 18.sp
        )
        if (item.ctaLabel != null) {
            Spacer(modifier = Modifier.height(12.dp))
            Button(
                onClick = onOpenSettings,
                shape = RoundedCornerShape(50),
                contentPadding = PaddingValues(horizontal = 16.dp, vertical = 6.dp),
                colors = ButtonDefaults.buttonColors(containerColor = EspressoPrimary, contentColor = Color.White),
                modifier = Modifier.height(36.dp)
            ) {
                Text(item.ctaLabel, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
            }
        }
    }
}
