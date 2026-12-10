package com.sentra.mobile.core.network

import com.sentra.mobile.core.storage.SessionPreferences
import okhttp3.Interceptor
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import java.util.concurrent.TimeUnit

class RetrofitClient(private val prefs: SessionPreferences) {

    @Volatile
    private var currentBaseUrl: String = ""

    @Volatile
    private var cachedApi: SentraApiService? = null

    fun api(): SentraApiService {
        val targetUrl = prefs.baseUrl.ifBlank { SessionPreferences.DEFAULT_BASE_URL }
        if (cachedApi != null && currentBaseUrl == targetUrl) {
            return cachedApi!!
        }

        val authInterceptor = Interceptor { chain ->
            val builder = chain.request().newBuilder()
            prefs.accessToken?.takeIf { it.isNotBlank() }?.let { token ->
                builder.addHeader("Authorization", "Bearer $token")
            }
            chain.proceed(builder.build())
        }

        val logging = HttpLoggingInterceptor().apply {
            level = HttpLoggingInterceptor.Level.BASIC
        }

        val okHttpClient = OkHttpClient.Builder()
            .addInterceptor(authInterceptor)
            .addInterceptor(logging)
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(120, TimeUnit.SECONDS)
            .writeTimeout(30, TimeUnit.SECONDS)
            .build()

        val safeUrl = try {
            if (targetUrl.startsWith("http://") || targetUrl.startsWith("https://")) {
                if (targetUrl.endsWith("/")) targetUrl else "$targetUrl/"
            } else {
                SessionPreferences.DEFAULT_BASE_URL
            }
        } catch (_: Exception) {
            SessionPreferences.DEFAULT_BASE_URL
        }

        val service = Retrofit.Builder()
            .baseUrl(safeUrl)
            .client(okHttpClient)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(SentraApiService::class.java)

        currentBaseUrl = safeUrl
        cachedApi = service
        return service
    }

    fun reset() {
        cachedApi = null
    }
}
