package com.sentra.mobile.core.storage

import android.content.Context
import android.content.SharedPreferences
import com.google.gson.Gson
import com.google.gson.reflect.TypeToken
import com.sentra.mobile.core.network.ActionPlanDto
import com.sentra.mobile.core.network.IssueItemDto
import com.sentra.mobile.core.network.PulseHomeResponse
import com.sentra.mobile.core.network.PulseInsightsResponse

class SessionPreferences(context: Context) {

    private val prefs: SharedPreferences =
        context.getSharedPreferences("sentra_prefs", Context.MODE_PRIVATE)
    private val cachePrefs: SharedPreferences =
        context.getSharedPreferences("sentra_pulse_cache", Context.MODE_PRIVATE)
    private val gson = Gson()

    var baseUrl: String
        get() = prefs.getString(KEY_BASE_URL, DEFAULT_BASE_URL) ?: DEFAULT_BASE_URL
        set(value) {
            val trimmed = value.trim()
            val cleaned = if (trimmed.isBlank()) {
                DEFAULT_BASE_URL
            } else if (trimmed.endsWith("/")) {
                trimmed
            } else {
                "$trimmed/"
            }
            prefs.edit().putString(KEY_BASE_URL, cleaned).apply()
        }

    var accessToken: String?
        get() = prefs.getString(KEY_TOKEN, null)
        set(value) = prefs.edit().putString(KEY_TOKEN, value).apply()

    var userName: String
        get() = prefs.getString(KEY_USER_NAME, "") ?: ""
        set(value) = prefs.edit().putString(KEY_USER_NAME, value).apply()

    var userEmail: String
        get() = prefs.getString(KEY_USER_EMAIL, "") ?: ""
        set(value) = prefs.edit().putString(KEY_USER_EMAIL, value).apply()

    var isGuestMode: Boolean
        get() = prefs.getBoolean(KEY_GUEST_MODE, false)
        set(value) = prefs.edit().putBoolean(KEY_GUEST_MODE, value).apply()

    var brandName: String
        get() = prefs.getString(KEY_BRAND_NAME, "") ?: ""
        set(value) = prefs.edit().putString(KEY_BRAND_NAME, value).apply()

    var brandCategory: String
        get() = prefs.getString(KEY_BRAND_CATEGORY, "") ?: ""
        set(value) = prefs.edit().putString(KEY_BRAND_CATEGORY, value).apply()

    var brandLocation: String
        get() = prefs.getString(KEY_BRAND_LOCATION, "") ?: ""
        set(value) = prefs.edit().putString(KEY_BRAND_LOCATION, value).apply()

    var selectedEngine: String
        get() = prefs.getString(KEY_ENGINE, "hybrid") ?: "hybrid"
        set(value) = prefs.edit().putString(KEY_ENGINE, value).apply()

    var limitPerPlatform: Int
        get() = prefs.getInt(KEY_LIMIT_PER_PLATFORM, DEFAULT_LIMIT_PER_PLATFORM).coerceIn(1, 500)
        set(value) = prefs.edit().putInt(KEY_LIMIT_PER_PLATFORM, value.coerceIn(1, 500)).apply()

    var hasSeenOnboarding: Boolean
        get() = prefs.getBoolean(KEY_ONBOARDING_SEEN, false)
        set(value) = prefs.edit().putBoolean(KEY_ONBOARDING_SEEN, value).apply()

    var isLoggedIn: Boolean
        get() = prefs.getBoolean(KEY_LOGGED_IN, false)
        set(value) = prefs.edit().putBoolean(KEY_LOGGED_IN, value).apply()

    var isSetupComplete: Boolean
        get() = prefs.getBoolean(KEY_SETUP_COMPLETE, false) && brandName.isNotBlank()
        set(value) = prefs.edit().putBoolean(KEY_SETUP_COMPLETE, value).apply()

    val hasSession: Boolean
        get() = isLoggedIn || isGuestMode

    fun clearSession() {
        prefs.edit()
            .remove(KEY_TOKEN)
            .remove(KEY_USER_NAME)
            .remove(KEY_USER_EMAIL)
            .putBoolean(KEY_LOGGED_IN, false)
            .putBoolean(KEY_GUEST_MODE, false)
            .apply()
    }

    // ---------- Local Offline Cache (Real Data Only, per Brand) ----------

    private fun cacheKey(prefix: String, brand: String): String =
        "${prefix}_${brand.trim().lowercase()}"

    fun saveCachedPulseHome(brand: String, data: PulseHomeResponse) {
        if (brand.isBlank()) return
        runCatching {
            cachePrefs.edit().putString(cacheKey("home", brand), gson.toJson(data)).apply()
        }
    }

    fun loadCachedPulseHome(brand: String): PulseHomeResponse? {
        if (brand.isBlank()) return null
        val json = cachePrefs.getString(cacheKey("home", brand), null) ?: return null
        return runCatching { gson.fromJson(json, PulseHomeResponse::class.java) }.getOrNull()
    }

    fun saveCachedIssues(brand: String, items: List<IssueItemDto>) {
        if (brand.isBlank()) return
        runCatching {
            cachePrefs.edit().putString(cacheKey("issues", brand), gson.toJson(items)).apply()
        }
    }

    fun loadCachedIssues(brand: String): List<IssueItemDto> {
        if (brand.isBlank()) return emptyList()
        val json = cachePrefs.getString(cacheKey("issues", brand), null) ?: return emptyList()
        val type = object : TypeToken<List<IssueItemDto>>() {}.type
        return runCatching { gson.fromJson<List<IssueItemDto>>(json, type) }.getOrNull().orEmpty()
    }

    fun saveCachedInsights(brand: String, days: Int, data: PulseInsightsResponse) {
        if (brand.isBlank()) return
        runCatching {
            cachePrefs.edit().putString(cacheKey("insights_$days", brand), gson.toJson(data)).apply()
        }
    }

    fun loadCachedInsights(brand: String, days: Int): PulseInsightsResponse? {
        if (brand.isBlank()) return null
        val json = cachePrefs.getString(cacheKey("insights_$days", brand), null) ?: return null
        return runCatching { gson.fromJson(json, PulseInsightsResponse::class.java) }.getOrNull()
    }

    fun saveCachedActionPlans(brand: String, plans: List<ActionPlanDto>) {
        if (brand.isBlank()) return
        runCatching {
            cachePrefs.edit().putString(cacheKey("plans", brand), gson.toJson(plans)).apply()
        }
    }

    fun loadCachedActionPlans(brand: String): List<ActionPlanDto> {
        if (brand.isBlank()) return emptyList()
        val json = cachePrefs.getString(cacheKey("plans", brand), null) ?: return emptyList()
        val type = object : TypeToken<List<ActionPlanDto>>() {}.type
        return runCatching { gson.fromJson<List<ActionPlanDto>>(json, type) }.getOrNull().orEmpty()
    }

    companion object {
        // Default for Android Emulator. For physical device on same Wi-Fi, change in Settings to http://<PC-IP>:8080/
        const val DEFAULT_BASE_URL = "http://10.0.2.2:8080/"
        const val DEFAULT_LIMIT_PER_PLATFORM = 100
        private const val KEY_BASE_URL = "base_url"
        private const val KEY_TOKEN = "access_token"
        private const val KEY_USER_NAME = "user_name"
        private const val KEY_USER_EMAIL = "user_email"
        private const val KEY_GUEST_MODE = "is_guest_mode"
        private const val KEY_BRAND_NAME = "brand_name"
        private const val KEY_BRAND_CATEGORY = "brand_category"
        private const val KEY_BRAND_LOCATION = "brand_location"
        private const val KEY_ENGINE = "selected_engine"
        private const val KEY_LIMIT_PER_PLATFORM = "limit_per_platform"
        private const val KEY_ONBOARDING_SEEN = "has_seen_onboarding"
        private const val KEY_LOGGED_IN = "is_logged_in"
        private const val KEY_SETUP_COMPLETE = "is_setup_complete"
    }
}
