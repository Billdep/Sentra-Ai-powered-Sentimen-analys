# SENTRA Pulse Backend — Full Project Brief & Mobile API Specification

**Versi API:** `2.5.0` *(SENTRA Pulse Closed-Loop Mobile Ready)*  
**Service:** SENTRA Pulse — Business Health, Issue Radar, Action Tracker & AI Assistant Backend  
**PRD Mobile Reference:** [PRD_SENTRA_PULSE_MOBILE.md](./PRD_SENTRA_PULSE_MOBILE.md)  
**Target Pembaca:** Android Native Developer (Kotlin + Jetpack Compose)  
**Repository:** https://github.com/Billdep/Sentra-Ai-powered-Sentimen-analys

---

## 1. Ringkasan Proyek & Arsitektur Backend

**SENTRA Backend** adalah layanan REST API berbasis **Python 3.11 + FastAPI** yang menyediakan intelijen reputasi digital *real-time* untuk brand/UMKM Indonesia dengan prinsip **100% Real Data Only** (tidak ada data simulasi/dummy fallback dan tidak ada halusinasi URL).

### Alur Sistem End-to-End
```text
[Mobile App (Flutter / RN / Native)]
        │  REST JSON (HTTP/HTTPS)
        ▼
[FastAPI Server :8080] (ai/api.py)
   ├── 1. Parallel Zero-Budget Scraper (ai/scraper.py, ThreadPoolExecutor)
   │      ├── YouTube     : youtube-comment-downloader + yt-dlp (Video, Shorts, @Channel 3 video terbaru)
   │      ├── Google Maps : Playwright Chromium Headless (maps.app.goo.gl, Place URL, atau Nama Lokasi)
   │      ├── Instagram   : Session ID + CSRF Token + Rate Limiter (Web API + Playwright Reels /api/graphql + Instaloader)
   │      └── X (Twitter) : Twitter API v2 (opsional) -> Nitter Public Instances -> Syndication Embed
   │
   ├── 2. Multi-Engine Sentiment Classification
   │      ├── hybrid   (default): Rule-based Inquiry Filter -> LinearSVC + TF-IDF -> Targeted LLM Verifier
   │      ├── indobert          : Fine-tuned indobenchmark/indobert-base-p1 (CUDA GPU / CPU)
   │      └── svm               : Rule-based Inquiry Filter -> LinearSVC + TF-IDF (ultra cepat lokal)
   │
   ├── 3. Prescriptive PR Consultant LLM (ai/pr_consultant.py)
   │      └── OpenAI-compatible Client (Vikey AI `vikey/plan` / OpenRouter / OpenAI) + Data-driven Fallback
   │
   ├── 4. Local SQLite Persistence (ai/database.py -> ai/storage/sentra.db)
   │      └── Tabel: analysis_runs, crisis_events, alert_settings, alert_logs
   │
   └── 5. Automated Crisis Alerting (ai/alerter.py)
          └── HTTP POST Webhook (WhatsApp Gateway / Slack / Discord / n8n) + Email SMTP (opsional)
```

---

## 2. Base URL, Koneksi Mobile & Cara Menjalankan Backend

### Cara Menjalankan Backend Secara Lokal
```powershell
cd ai
.\venv\Scripts\python.exe api.py
```
- **Swagger / OpenAPI Docs otomatis:** `http://127.0.0.1:8080/docs`
- **ReDoc:** `http://127.0.0.1:8080/redoc`

### Base URL untuk Pengembangan Mobile
| Lingkungan Mobile | Base URL yang Digunakan |
| :--- | :--- |
| **Android Emulator** | `http://10.0.2.2:8080` |
| **iOS Simulator** | `http://127.0.0.1:8080` |
| **HP Fisik (1 Wi-Fi LAN)** | `http://<IP-LAN-PC>:8080` *(backend sudah bind di `0.0.0.0:8080`)* |
| **Tunnel / Staging Publik** | `https://<ngrok-atau-domain-production>` |

> **CORS:** Di mode development (`ENVIRONMENT != "production"`), backend mengizinkan semua origin (`*`). Di production, atur `ALLOWED_ORIGINS=https://domain1.com,https://domain2.com`.

### Variabel Environment Backend (`ai/.env`)
```env
# LLM OpenAI-compatible (Vikey AI / OpenRouter / OpenAI)
LLM_BASE_URL=https://api-plan.vikey.ai/v1
LLM_API_KEY=<secret>
LLM_MODEL=vikey/plan

# Instagram Authenticated Session & Rate Limiter
INSTAGRAM_SESSION_ID=<cookie_sessionid>
INSTAGRAM_CSRF_TOKEN=<cookie_csrftoken>   # Opsional: auto-fetch jika kosong
INSTAGRAM_MIN_DELAY_SEC=2.5
INSTAGRAM_MAX_DELAY_SEC=5.5
INSTAGRAM_MAX_REQ_PER_MIN=10

# Opsional: Email SMTP untuk Alerting Krisis
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=
SMTP_PASS=
SMTP_FROM=

# Opsional: Official API Keys (override zero-budget scraper)
TWITTER_BEARER_TOKEN=
YOUTUBE_API_KEY=
GOOGLE_PLACES_API_KEY=
```

---

## 3. Ringkasan Seluruh REST API Endpoints (v2.4.0 — 26 Endpoints)

| # | Method | Path | Fungsi Utama |
| :---: | :---: | :--- | :--- |
| 1 | `GET` | `/` | Metadata service & peta endpoint |
| 2 | `GET` | `/health` | Cek status model ML, IndoBERT, SQLite, Async Jobs, Assistant, LLM, & Instagram |
| 3 | `GET` | `/brands` | Daftar seluruh profil bisnis tersimpan di SQLite |
| 4 | `POST` | `/brands` | Buat / upsert profil bisnis + daftar platform URL |
| 5 | `GET` | `/brands/{brand_name}` | Baca 1 profil bisnis |
| 6 | `PUT` | `/brands/{brand_name}` | Update sebagian/seluruh profil bisnis & platform |
| 7 | `DELETE` | `/brands/{brand_name}` | Hapus profil bisnis |
| 8 | `POST` | `/analyze` | Analisis sentimen sinkron (scrape paralel + sentimen + SQLite + alert + AI summary) |
| 9 | `POST` | `/analyze/jobs` | **Async Analysis Job (Direkomendasikan untuk Android):** langsung return `202` + `job_id` |
| 10 | `GET` | `/analyze/jobs/{job_id}` | Polling status & progress real (`queued` → `connecting` → `collecting_feedback` → `analyzing_sentiment` → `generating_insights` → `completed`) + `result` |
| 11 | `GET` | `/analyze/jobs` | Daftar job analisis terakhir |
| 12 | `POST` | `/assistant/chat` | **AI Business Assistant:** Q&A bisnis kontekstual berbasis snapshot SQLite, tren & krisis |
| 13 | `GET` | `/assistant/conversations` | Daftar percakapan AI Assistant tersimpan per brand |
| 14 | `GET` | `/assistant/conversations/{id}` | Baca seluruh riwayat pesan 1 percakapan |
| 15 | `DELETE` | `/assistant/conversations/{id}` | Hapus / clear percakapan |
| 16 | `POST` | `/assistant/reply` | **AI Customer Response Generator:** buat draf balasan + 2 alternatif untuk 1 komentar |
| 17 | `POST` | `/pr_recommendation` | Generate strategi mitigasi krisis PR mendalam 4-bagian (Markdown) |
| 18 | `POST` | `/predict_sentiment` | Prediksi sentimen 1 teks (mendukung pilihan `engine`) |
| 19 | `POST` | `/predict_batch` | Prediksi sentimen banyak teks sekaligus (maks. 200 teks) |
| 20 | `GET` | `/history/latest` | Ambil snapshot penuh hasil analisis terakhir (untuk instant Home load di Android) |
| 21 | `GET` | `/history/runs` | Riwayat sesi analisis (untuk grafik tren & delta spike) |
| 22 | `GET` | `/history/crises` | Daftar klaster krisis tersimpan beserta status resolusi |
| 23 | `PATCH` | `/history/crises/{crisis_id}` | Update status krisis (`Monitoring` / `In Progress` / `Resolved`) & catatan resolusi |
| 24 | `GET/PUT` | `/alerts/config` | Baca / simpan threshold, Webhook URL, dan Email alert per brand |
| 25 | `GET/POST` | `/alerts/logs`, `/alerts/test` | Riwayat pengiriman alert & kirim test alert |
| 26 | `GET/POST` | `/config/instagram` | Baca status termasking & simpan `sessionid`, `csrftoken`, rate limit Instagram |

### Detail Kontrak Endpoint Baru di v2.4.0 (Mobile PRD)

#### A. Business Profile CRUD (`/brands`)
```json
// POST /brands (201 Created)
{
  "brand_name": "Kopi Nusantara",
  "industry": "Food & Beverage",
  "positioning": "Kopi lokal berkualitas dengan pelayanan hangat",
  "values": ["Kualitas", "Ramah", "Cepat"],
  "platforms": [
    { "platform": "youtube", "url": "https://www.youtube.com/watch?v=..." },
    { "platform": "instagram", "url": "https://www.instagram.com/reel/DVqiD8pkX6w/" }
  ],
  "default_engine": "hybrid",
  "default_limit_per_platform": 30
}
```
> Jika profil sudah disimpan di `/brands`, `POST /analyze` dan `POST /analyze/jobs` boleh dikirim hanya dengan `{"brand_name": "Kopi Nusantara"}` — backend otomatis memuat `platforms`, `industry`, `positioning`, dan `values` dari SQLite!

#### B. Asynchronous Analysis Jobs (`POST /analyze/jobs` & `GET /analyze/jobs/{job_id}`)
```json
// POST /analyze/jobs -> 202 Accepted
{
  "job_id": "job_a1b2c3d4e5f6g7",
  "brand_name": "Kopi Nusantara",
  "status": "queued",
  "stage": "queued",
  "progress_pct": 0,
  "message": "Antrean analisis dibuat...",
  "poll_url": "/analyze/jobs/job_a1b2c3d4e5f6g7"
}

// GET /analyze/jobs/{job_id} -> 200 OK
{
  "job_id": "job_a1b2c3d4e5f6g7",
  "brand_name": "Kopi Nusantara",
  "status": "running | completed | failed",
  "stage": "connecting | collecting_feedback | analyzing_sentiment | generating_insights | completed | failed",
  "progress_pct": 65,
  "message": "Menganalisis sentimen 25 komentar (hybrid)...",
  "run_id": 12,
  "result": { "...payload sama persis dengan POST /analyze saat completed..." },
  "error": null
}
```

#### C. AI Business Assistant (`POST /assistant/chat`)
```json
// Request
{
  "brand_name": "Kopi Nusantara",
  "message": "Kenapa pelanggan banyak yang kecewa minggu ini?",
  "conversation_id": null,
  "context_run_id": null
}

// Response 200 OK
{
  "conversation_id": "conv_9f8e7d6c5b4a",
  "brand_name": "Kopi Nusantara",
  "answer": "Berdasarkan analisis terakhir...",
  "evidence": [
    "Total komentar nyata: 25 (Positif 56%, Negatif 20%)",
    "Service & CS Issues: 3 mentions"
  ],
  "recommendations": [
    "Evaluasi antrean kasir pada jam sibuk",
    "Siapkan template respons empatik untuk keluhan di Instagram"
  ],
  "suggested_follow_ups": [
    "Buatkan action plan 7 hari untuk memperbaiki pelayanan.",
    "Bantu saya balas komentar negatif teratas."
  ],
  "source_run_id": 12,
  "source_run_timestamp": "2026-11-28T09:20:10.501234",
  "is_ai_generated": true,
  "source": "llm",
  "model": "vikey/plan",
  "timestamp": "2026-11-28T09:25:12.000000"
}
```

#### D. AI Customer Reply Generator (`POST /assistant/reply`)
```json
// Request
{
  "brand_name": "Kopi Nusantara",
  "comment_text": "Pelayanannya lama banget, udah nunggu hampir sejam.",
  "platform": "google",
  "issue_label": "Delivery & Wait Time Issues",
  "tone": "empathetic"
}

// Response 200 OK
{
  "brand_name": "Kopi Nusantara",
  "reply": "Halo Kak, mohon maaf atas waktu tunggu yang lama...",
  "alternatives": ["Versi singkat 1...", "Versi alternatif 2..."],
  "tone": "empathetic",
  "is_ai_generated": true,
  "source": "llm",
  "model": "vikey/plan"
}
```

#### E. Latest Analysis Snapshot (`GET /history/latest?brand_name=Kopi%20Nusantara`)
Mengembalikan payload penuh hasil `/analyze` terakhir yang tersimpan di SQLite (`404` jika belum pernah dianalisis) agar Mobile Home langsung terisi instan saat aplikasi dibuka.

---

### Endpoint SENTRA Pulse Closed-Loop Baru di v2.5.0

| Method | Path | Fungsi untuk Layar SENTRA Pulse |
| :---: | :--- | :--- |
| `POST` | `/auth/signup`, `/auth/login` | Registrasi & login email/password MVP (mengembalikan Bearer `access_token`) |
| `GET` | `/auth/me` | Verifikasi Bearer token & ambil profil user aktif |
| `GET` | `/pulse/home?brand_name=...` | **Pulse Home:** Health Score (0–100), trend status (`Improving`/`Stable`/`Declining`), `needs_attention`, `highlights`, `recommended_action`, & `improvement_banner` |
| `GET` | `/pulse/issues?brand_name=...` | **Issue Radar:** daftar klaster isu dengan `delta_pct` & `trend_label` dibanding run sebelumnya (filter `severity` & `status`) |
| `GET` | `/pulse/issues/{crisis_id}` | **Issue Detail:** `why_this_matters`, `evidence[]` (kutipan nyata + `source_url`), `ai_recommendations[]`, dan `linked_action_plans[]` |
| `GET` | `/pulse/insights?brand_name=...&days=30` | **Insights:** filter 7/30/90 hari, clickable `trend_points[]`, `comparison` periode, `top_topics[]`, & `platform_breakdown` |
| `GET` | `/pulse/insights/run/{run_id}` | **Clickable Data Point Drilldown:** feedback negatif, semua komentar, top issues & AI summary untuk tanggal/run yang diklik |
| `GET` | `/action-plans?brand_name=...` | **Action Tracker:** daftar action plan lengkap dengan checklist, `progress_pct`, dan perhitungan **Before vs After `impact`** |
| `POST` | `/action-plans` | Simpan Action Plan baru (otomatis merekam baseline run, mentions, & negative % untuk retention loop) |
| `POST` | `/action-plans/generate` | Generate checklist Action Plan via AI berdasarkan isu/crisis tertentu (`auto_save: true/false`) |
| `PATCH` | `/action-plans/{plan_id}` | Update judul, prioritas, atau status (`Active` / `Completed`) |
| `PATCH` | `/action-plans/{plan_id}/items/{item_id}` | Toggle item checklist `is_completed` (otomatis menghitung progress & menandai selesai jika semua tercentang) |
| `DELETE` | `/action-plans/{plan_id}` | Hapus Action Plan |

> **Upgrade `POST /assistant/chat` di v2.5.0:** Kini menerima `entry_context` (`"home" | "issue" | "trend" | "action_plan"`) + `focus_issue` untuk context-aware entry point dan mengembalikan `suggested_action_plan` siap simpan ke `POST /action-plans`.  
> **Upgrade `/brands` di v2.5.0:** Mendukung field `location` (contoh: `"Malang, Indonesia"`).

---

## 4. Kontrak Detail API (Request & Response JSON)

### 4.1 `GET /health`
Gunakan endpoint ini saat *splash screen* / startup mobile app untuk memeriksa koneksi server dan daftar engine AI yang tersedia.

**Response `200 OK`:**
```json
{
  "status": "healthy",
  "model_loaded": true,
  "indobert_available": true,
  "available_engines": ["hybrid", "svm", "indobert"],
  "db_ready": true,
  "llm_configured": true,
  "llm_model": "vikey/plan",
  "llm_base_url": "https://api-plan.vikey.ai/v1",
  "instagram_session_configured": true,
  "instagram_csrf_configured": false,
  "instagram_rate_limit": {
    "min_delay_sec": 2.5,
    "max_delay_sec": 5.5,
    "max_req_per_min": 10
  },
  "timestamp": "2026-11-28T09:10:00.123456"
}
```

---

### 4.2 `POST /analyze` *(Core Endpoint)*
Menjalankan seluruh pipeline secara sinkron: scrape paralel → klasifikasi sentimen → simpan ke SQLite → evaluasi alert → buat ringkasan PR AI.

**Request Body:**
```json
{
  "brand_name": "Kopi Nusantara",
  "platforms": [
    { "platform": "youtube", "url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
    { "platform": "google", "url": "https://maps.app.goo.gl/..." },
    { "platform": "instagram", "url": "https://www.instagram.com/reel/DVqiD8pkX6w/" },
    { "platform": "twitter", "url": "@username" }
  ],
  "limit_per_platform": 30,
  "engine": "hybrid",
  "brand_industry": "Food & Beverage",
  "brand_positioning": "Kopi lokal berkualitas dengan pelayanan hangat",
  "brand_values": ["Kualitas", "Ramah", "Cepat"]
}
```

**Validasi Field:**
- `brand_name` *(required)*: string, `1..100` karakter.
- `platforms` *(required)*: array maksimal `10` item. Nilai `platform` yang didukung: `"youtube"`, `"google"`, `"instagram"`, `"twitter"`.
- `limit_per_platform` *(optional, default `30`)*: integer `1..100`.
- `engine` *(optional, default `"hybrid"`)*: `"hybrid"` | `"svm"` | `"indobert"`.
- `brand_industry` *(optional)*: string maks. `100` karakter.
- `brand_positioning` *(optional)*: string maks. `500` karakter.
- `brand_values` *(optional)*: array string maks. `20` item.
- `api_key`, `model` *(optional)*: override LLM key/model per request.

**Response `200 OK`:**
```json
{
  "run_id": 12,
  "meta": {
    "brand": "Kopi Nusantara",
    "platforms": ["youtube", "instagram"],
    "since_hours": 24,
    "last_updated": "2026-11-28T09:20:10.501234",
    "alert_level": "Medium",
    "engine": "hybrid"
  },
  "summary": {
    "total_comments": 25,
    "positive": 14,
    "neutral": 6,
    "negative": 5,
    "positive_ratio": 0.56,
    "neutral_ratio": 0.24,
    "negative_ratio": 0.2
  },
  "distribution_by_sentiment": [
    { "label": "Positive", "count": 14 },
    { "label": "Neutral", "count": 6 },
    { "label": "Negative", "count": 5 }
  ],
  "active_crisis_feed": [
    {
      "id": "crisis_18083391373990232",
      "title": "Service & CS Issues",
      "platform": "Instagram",
      "severity": "High",
      "status": "Ongoing",
      "snippet": "Pelayanannya lama banget, kasirnya juga kurang ramah.",
      "source": "@username_asli",
      "relative_time": "2h ago",
      "source_url": "https://www.instagram.com/p/SHORTCODE/c/18083391373990232/"
    }
  ],
  "ai_summary": {
    "analysis_markdown": "### Ringkasan Sentimen — Kopi Nusantara\n\n- **Total komentar:** 25...",
    "suggested_response": "Hai Kak, terima kasih atas masukannya..."
  },
  "crisis_history": [
    {
      "id": "3",
      "issue": "Service & CS Issues",
      "platform": "Instagram",
      "mentions": 3,
      "severity": "High",
      "status": "Monitoring",
      "date": "Nov 28, 2026",
      "resolution": "—",
      "source_url": "https://www.instagram.com/p/SHORTCODE/c/18083391373990232/",
      "updated_at": "2026-11-28T09:20:08.111111"
    }
  ],
  "platform_status": [
    {
      "platform": "youtube",
      "url": "https://www.youtube.com/watch?v=...",
      "status": "ok",
      "count": 14,
      "message": "Berhasil menarik 14 komentar nyata dari 1 video YouTube."
    },
    {
      "platform": "instagram",
      "url": "https://www.instagram.com/reel/DVqiD8pkX6w/",
      "status": "ok",
      "count": 11,
      "message": "Berhasil menarik 11 komentar nyata dari Instagram (Playwright session)."
    }
  ],
  "platform_breakdown": {
    "youtube": {
      "total_comments": 14,
      "positive": 8,
      "neutral": 4,
      "negative": 2,
      "positive_ratio": 0.57,
      "neutral_ratio": 0.29,
      "negative_ratio": 0.14
    },
    "instagram": {
      "total_comments": 11,
      "positive": 6,
      "neutral": 2,
      "negative": 3,
      "positive_ratio": 0.55,
      "neutral_ratio": 0.18,
      "negative_ratio": 0.27
    }
  },
  "analyzed_comments": [
    {
      "id": "18219174448313043",
      "platform": "Instagram",
      "user": "@shannonariella_",
      "text": "respect 🫡👏👏",
      "sentiment": "Positive",
      "confidence": 0.91,
      "issue_label": null,
      "source_url": "https://www.instagram.com/p/DVqiD8pkX6w/c/18219174448313043/",
      "relative_time": "1d ago"
    }
  ],
  "alert_dispatch": {
    "triggered": false,
    "reason": "Sentimen negatif (20.0%) masih di bawah ambang (25.0%).",
    "deliveries": []
  },
  "_debug": {
    "total_with_real_urls": 25,
    "total_demo_data": 0,
    "engine_used": "hybrid",
    "note": "100% REAL DATA ONLY. Persisted in SQLite."
  }
}
```

> **Catatan Jika 0 Komentar Ditarik:** Endpoint tetap mengembalikan `200 OK` dengan `total_comments: 0`, `active_crisis_feed: []`, `analyzed_comments: []`, dan rincian penyebab per platform di `platform_status` (misal: `empty`, `error`, atau `unsupported`). `run_id` tidak dicatat jika 0 komentar.

---

### 4.3 `POST /pr_recommendation`
Menghasilkan dokumen strategi mitigasi krisis PR 4-bagian (Ringkasan & Akar Masalah, Strategi Komunikasi & Action Plan 24 jam / 7 hari, Template Balasan Komentar, Ide Konten Pemulihan Reputasi).

**Request Body:**
```json
{
  "brand_name": "Kopi Nusantara",
  "brand_industry": "Food & Beverage",
  "brand_positioning": "Kopi lokal berkualitas dengan pelayanan hangat",
  "brand_values": ["Kualitas", "Ramah", "Cepat"],
  "positive_count": 18,
  "negative_count": 7,
  "neutral_count": 5,
  "negative_topics": ["Delivery & Wait Time Issues", "Service & CS Issues"],
  "sample_negative_comments": [
    "Antriannya lama banget 40 menit baru jadi",
    "Kasirnya kurang ramah saat ditanya"
  ]
}
```

**Response `200 OK`:**
```json
{
  "status": "ok",
  "brand": "Kopi Nusantara",
  "pr_recommendation": "## 1. Ringkasan Situasi & Akar Masalah\n...",
  "source": "llm",
  "model": "vikey/plan"
}
```
- `source`: `"llm"` atau `"fallback"`.

---

### 4.4 `POST /predict_sentiment` & `POST /predict_batch`
Cocok untuk fitur *Quick Text Checker* / *Comment Tester* di mobile app.

**Single (`POST /predict_sentiment`):**
```json
// Request
{ "text": "kak harga paketnya berapa ya?", "engine": "hybrid" }

// Response
{
  "predicted_label": "Neutral",
  "confidence_score": 1.0,
  "all_scores": { "Neutral": 1.0 },
  "processed_text": "kak harga paketnya berapa",
  "original_text": "kak harga paketnya berapa ya?",
  "is_inquiry_filtered": true,
  "engine_used": "hybrid"
}
```

**Batch (`POST /predict_batch`):**
```json
// Request (maks. 200 teks)
{ "texts": ["Enak banget!", "Kecewa barang rusak"], "engine": "indobert" }

// Response
{
  "results": [ ... ],
  "total": 2,
  "engine_used": "indobert"
}
```

---

### 4.5 Persistence & History Endpoints

#### `GET /history/runs?brand_name=Kopi%20Nusantara&limit=20`
Mengembalikan daftar sesi analisis kronologis (lama → baru) untuk **Line/Area Chart Tren Sentimen** & perhitungan delta spike.
```json
{
  "runs": [
    {
      "id": 1,
      "brand_name": "Kopi Nusantara",
      "brand_industry": "Food & Beverage",
      "engine_used": "hybrid",
      "platforms": ["youtube", "instagram"],
      "total_comments": 25,
      "positive": 14,
      "neutral": 6,
      "negative": 5,
      "positive_ratio": 0.56,
      "neutral_ratio": 0.24,
      "negative_ratio": 0.2,
      "positive_pct": 56,
      "neutral_pct": 24,
      "negative_pct": 20,
      "alert_level": "Medium",
      "created_at": "2026-11-28T09:20:10.501234"
    }
  ]
}
```

#### `GET /history/crises?brand_name=Kopi%20Nusantara&limit=50`
Mengembalikan daftar klaster krisis tersimpan (terbaru dulu).
```json
{
  "crises": [
    {
      "id": "3",
      "issue": "Service & CS Issues",
      "platform": "Instagram",
      "mentions": 3,
      "severity": "High",
      "status": "Monitoring",
      "date": "Nov 28, 2026",
      "resolution": "—",
      "source_url": "https://www.instagram.com/p/SHORTCODE/c/...",
      "updated_at": "2026-11-28T09:20:08.111111"
    }
  ]
}
```

#### `PATCH /history/crises/{crisis_id}`
Memperbarui status penanganan krisis dan catatan resolusi dari mobile app.
```json
// Request
{
  "status": "Resolved",
  "resolution": "Pelanggan sudah dihubungi via DM dan refund selesai."
}

// Response 200 OK
{
  "status": "ok",
  "crisis": { "id": "3", "status": "Resolved", "resolution": "...", ... }
}
```
- `status` wajib salah satu dari: `"Monitoring"` | `"In Progress"` | `"Resolved"`.
- Error `404` jika `crisis_id` tidak ditemukan.

---

### 4.6 Automated Alerting Endpoints

#### `GET /alerts/config?brand_name=Kopi%20Nusantara`
```json
{
  "brand_name": "Kopi Nusantara",
  "enabled": true,
  "negative_threshold_pct": 25.0,
  "webhook_url": "https://discord.com/api/webhooks/...",
  "email_to": "pr@kopinusantara.id",
  "updated_at": "2026-11-28T09:00:00.000000"
}
```

#### `PUT /alerts/config`
```json
// Request
{
  "brand_name": "Kopi Nusantara",
  "enabled": true,
  "negative_threshold_pct": 20.0,
  "webhook_url": "https://...",
  "email_to": "pr@kopinusantara.id"
}

// Response
{ "status": "ok", "config": { ... } }
```

#### `GET /alerts/logs?brand_name=Kopi%20Nusantara&limit=30`
```json
{
  "logs": [
    {
      "id": 1,
      "run_id": 12,
      "brand_name": "Kopi Nusantara",
      "alert_level": "High",
      "negative_pct": 30.0,
      "channel": "webhook",
      "status": "sent",
      "message": "Webhook terkirim (HTTP 204)",
      "created_at": "2026-11-28T09:25:00.000000"
    }
  ]
}
```

#### `POST /alerts/test`
```json
// Request
{ "brand_name": "Kopi Nusantara" }

// Response
{
  "status": "ok",
  "triggered": true,
  "negative_pct": 30.0,
  "threshold_pct": 20.0,
  "deliveries": [
    { "channel": "webhook", "status": "sent", "message": "Webhook terkirim (HTTP 204)" }
  ]
}
```

---

### 4.7 Instagram Session & Rate Limit Configuration Endpoints

#### `GET /config/instagram`
Mengembalikan status konfigurasi secara aman (**tidak pernah mengembalikan token mentah**).
```json
{
  "session_configured": true,
  "session_preview": "335464...5Fnw",
  "csrf_configured": false,
  "csrf_preview": "",
  "min_delay_sec": 2.5,
  "max_delay_sec": 5.5,
  "max_req_per_min": 10
}
```

#### `POST /config/instagram`
Memperbarui `INSTAGRAM_SESSION_ID`, `INSTAGRAM_CSRF_TOKEN`, dan parameter rate limit di `ai/.env` secara langsung (tanpa perlu restart backend). Kirim hanya field yang ingin diubah.
```json
// Request
{
  "session_id": "<nilai_cookie_sessionid>",
  "csrf_token": "<nilai_cookie_csrftoken>",
  "min_delay_sec": 2.5,
  "max_delay_sec": 5.5,
  "max_req_per_min": 10
}

// Response
{ "status": "ok", "session_configured": true, ... }
```

---

## 5. Daftar Enum, Aturan Bisnis & Kategori Isu

### Enum Utama
- **`EngineType`**: `"hybrid"` | `"svm"` | `"indobert"`
- **`Platform`**: `"youtube"` | `"google"` | `"instagram"` | `"twitter"`
- **`Sentiment`**: `"Positive"` | `"Neutral"` | `"Negative"`
- **`AlertLevel`** *(berdasarkan `% komentar negatif`)*:
  - `"Critical"`: `>= 40%`
  - `"High"`: `>= 25%`
  - `"Medium"`: `>= 15%`
  - `"Low"`: `< 15%`
- **`Severity`** *(berdasarkan confidence score komentar negatif)*:
  - `"High"`: `>= 0.85`
  - `"Medium"`: `>= 0.55`
  - `"Low"`: `< 0.55`
- **`CrisisStatus`**: `"Monitoring"` | `"In Progress"` | `"Resolved"`
- **`PlatformScrapeStatus`**: `"ok"` | `"empty"` | `"error"` | `"unsupported"`

### Kategori Isu Otomatis (`issue_label` untuk komentar `Negative`)
1. `Delivery & Wait Time Issues` *(pengiriman, kurir, telat, antri, lama)*
2. `Service & CS Issues` *(cs, respon, chat, pelayanan, kasir, staff, admin)*
3. `Product Quality Issues` *(kualitas, rusak, jelek, zonk, cacat, basi, rasa, kotor)*
4. `Pricing Complaints` *(harga, mahal, overprice, worth)*
5. `Refund & Trust Issues` *(refund, retur, uang, tipu, scam, bohong)*
6. `Packaging Issues` *(packing, penyok, bocor, pecah)*
7. `Technical & App Issues` *(aplikasi, app, error, bug, server, lemot, login)*
8. `Customer Complaint` *(default jika tidak cocok kategori spesifik)*

### Skema Database SQLite (`ai/storage/sentra.db`)
1. **`analysis_runs`**: Menyimpan setiap run `/analyze` (`id`, `brand_name`, `brand_industry`, `engine_used`, `platforms_json`, `total_comments`, `positive`, `neutral`, `negative`, `*_ratio`, `alert_level`, `created_at`).
2. **`crisis_events`**: Menyimpan klaster isu negatif per brand + platform. Jika klaster yang sama belum `Resolved`, run baru akan meng-update `mentions`, `severity`, `source_url` sambil **mempertahankan status & catatan resolusi** yang sudah diedit user.
3. **`alert_settings`**: 1 baris per `brand_name` (`enabled`, `negative_threshold_pct`, `webhook_url`, `email_to`, `updated_at`).
4. **`alert_logs`**: Log audit pengiriman alert (`run_id`, `brand_name`, `alert_level`, `negative_pct`, `channel`, `status`, `message`, `created_at`).

---

## 6. Pemetaan Layar Mobile App → Backend API

| Layar Mobile App | Endpoint Backend yang Dipanggil | Penyimpanan Lokal Mobile |
| :--- | :--- | :--- |
| **Splash / Health Check** | `GET /health` | Simpan `available_engines` |
| **Onboarding / Brand Setup** | *(Client-side form)* → lanjut ke Dashboard | Simpan `brand_profile` (`name`, `industry`, `positioning`, `values`, `platforms`) di SharedPreferences / AsyncStorage |
| **Home Dashboard (Overview)** | `POST /analyze` + `GET /history/runs` | Cache hasil analisis terakhir agar buka app instan |
| **Spike Monitor** | Data dari `/analyze` + delta dari `GET /history/runs` | — |
| **Sentiment Trends & Explorer** | `GET /history/runs` (Area/Line Chart) + `analyzed_comments` (filter lokal sentimen/platform/search) | — |
| **Crisis History & Detail** | `GET /history/crises` + `PATCH /history/crises/{id}` | — |
| **AI PR Consultant / Strategy** | `ai_summary` dari `/analyze` + tombol on-demand `POST /pr_recommendation` | Copy to clipboard & share sheet native (WhatsApp/Email) |
| **Quick Sentiment Tester** *(opsional)* | `POST /predict_sentiment` | — |
| **Settings (Engine, Alerts, IG)** | `GET/PUT /alerts/config`, `POST /alerts/test`, `GET /alerts/logs`, `GET/POST /config/instagram` | Simpan `selected_engine` |

---

## 7. Panduan Teknis & Best Practices Khusus Mobile Client

1. **Wajib Timeout Panjang untuk `/analyze` & `/pr_recommendation`:**
   - Karena `/analyze` melakukan real-time scraping paralel (Playwright Google Maps/Instagram + YouTube) dan verifikasi LLM reasoning (`vikey/plan`), satu request dapat memakan waktu **15–75 detik**.
   - Atur `receiveTimeout` HTTP client mobile (Dio / Retrofit / Axios / URLSession) minimal **120 detik** (`120000 ms`) untuk `/analyze` dan `/pr_recommendation`, serta **15 detik** untuk `/health`, `/history/*`, `/alerts/*`, `/config/*`.
   - Tampilkan **multi-step loading UI** (*"Menarik data nyata..." → "Klasifikasi AI..." → "Menyusun rekomendasi PR..."*) dan aktifkan *pull-to-refresh*.
2. **Error Handling HTTP:**
   - `422 Unprocessable Entity`: Kesalahan validasi Pydantic (field kosong / di luar rentang).
   - `503 Service Unavailable`: Model `.joblib` belum dimuat di server (`train.py` belum dijalankan).
   - `500 Internal Server Error`: Cek field `detail` pada JSON response untuk pesan error spesifik.
   - Network / Connection Refused: Tampilkan banner *"Server AI tidak terjangkau — pastikan backend FastAPI berjalan"*.
3. **Penanganan `source_url` & Deep Link:**
   - Selalu cek `source_url != null && source_url.isNotEmpty && source_url != "#"`.
   - Buka tautan valid menggunakan `LaunchMode.externalApplication` (Flutter) atau `Linking.openURL` (React Native) agar otomatis membuka aplikasi YouTube / Instagram / Google Maps / X di HP pengguna.
4. **Render Markdown Aman:**
   - `ai_summary.analysis_markdown` dan `pr_recommendation` berformat GitHub-flavored Markdown. Gunakan library renderer native (`flutter_markdown` / `react-native-markdown-display`) — hindari WebView HTML mentah.
5. **Filter Platform Client-Side Tanpa Request Ulang:**
   - Response `POST /analyze` sudah menyertakan `platform_breakdown`, `active_crisis_feed`, dan `analyzed_comments`. Mobile app dapat melakukan filter per platform dan pencarian komentar langsung secara lokal (*instant UI*) tanpa memanggil `/analyze` lagi.
6. **Manajemen Sesi Instagram dari Mobile:**
   - Sediakan form input password-masked di menu Settings untuk menempel `sessionid` + `csrftoken` (beserta panduan singkat cara mengambilnya dari Chrome DevTools desktop).
   - Tampilkan pesan `platform_status[].message` apa adanya jika Instagram terkena HTTP 429 atau sesi kedaluwarsa, agar pengguna tahu persis tindakan yang diperlukan.

---

## 8. Catatan Scaling Backend untuk Rilis Mobile ke Publik *(Next Phase)*

Backend v2.3.0 saat ini siap dipakai langsung untuk **MVP, demo, dan internal/single-tenant deployment**. Jika mobile app nantinya dirilis ke publik (multi-user Play Store / App Store), tambahkan layer berikut di backend:
1. **Autentikasi User (JWT / Bearer Token):** Tambahkan tabel `users` & `brands` dengan `Authorization: Bearer <token>` pada setiap endpoint agar data brand & riwayat antar pengguna terisolasi.
2. **Asynchronous Job Queue + Mobile Push Notification:** Ubah `/analyze` panjang menjadi job async (`POST /analyze/jobs` → return `job_id`, polling `GET /jobs/{id}` atau WebSocket) + kirim **Firebase Cloud Messaging (FCM) / APNs** push notification ke HP saat `Alert Level` mencapai `High` / `Critical`.
3. **Migrasi Database:** Pindahkan `ai/database.py` dari SQLite ke **PostgreSQL / Supabase** agar mendukung banyak concurrent users dan cloud deployment (Docker / VPS / Railway / Fly.io).
4. **Enkripsi Cookie Sesi:** Enkripsi `INSTAGRAM_SESSION_ID` per user di database menggunakan Fernet/KMS alih-alih file `ai/.env` tunggal.
