package com.sentra.mobile.core.design

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable

private val SentraLightColorScheme = lightColorScheme(
    primary = EspressoPrimary,
    onPrimary = CreamBackground,
    secondary = GoldAccent,
    onSecondary = EspressoPrimary,
    background = CreamBackground,
    onBackground = TextPrimaryLight,
    surface = CardSurface,
    onSurface = TextPrimaryLight,
    surfaceVariant = SoftFieldBg,
    onSurfaceVariant = TextSecondaryLight,
    outline = SubtleBorder,
    error = NegativeRed
)

@Composable
fun SentraTheme(
    content: @Composable () -> Unit
) {
    MaterialTheme(
        colorScheme = SentraLightColorScheme,
        typography = SentraTypography,
        content = content
    )
}
