# SENTRA PULSE — Mobile App Product Requirements Document (PRD v2.0)

**Product:** SENTRA Pulse — Closed-Loop Business Health & AI Improvement Assistant  
**Platform:** Android Native Mobile Application  
**Technology:** Kotlin, Jetpack Compose, Material 3, MVVM  
**Backend:** Python 3.11 + FastAPI REST API (**SENTRA Pulse Backend v2.5.0** — 100% Ready)  
**Backend API Contract:** [BACKEND_MOBILE_BRIEF.md](./BACKEND_MOBILE_BRIEF.md)  
**Product Stage:** MVP Development

---

## 1. Product Overview & UX Philosophy

**SENTRA Pulse** adalah aplikasi mobile untuk pemilik UMKM yang mengubah feedback pelanggan lintas platform (Google Reviews, Instagram, YouTube, X) menjadi panduan perbaikan bisnis yang **sederhana, cepat dipahami, dan bisa langsung ditindaklanjuti**.

Target penggunanya adalah **owner UMKM — bukan data analyst**. Pengguna tidak boleh dipaksa memahami istilah teknis seperti *sentiment score*, *LinearSVC*, atau grafik analitik rumit.

### Core UX Principle

> **Open app → Know your business → Know what needs attention → Take action → Track improvement.**

### Closed-Loop Business Improvement (Product Differentiator)

```text
Monitor Feedback ──► Detect Issues ──► Understand Evidence ──► Create Action Plan
        ▲                                                              │
        └────────── Measure Improvement ◄── Re-Analyze ◄── Execute ────┘
```

---

## 2. Information Architecture & Navigation

Aplikasi menggunakan **hanya 4 tab Bottom Navigation** agar tampilan bersih dan tidak membuat pemilik UMKM kewalahan:

| Bottom Tab | Nama Layar | Fokus Utama |
| :---: | :--- | :--- |
| **1. Pulse** | Business Pulse Home | Kondisi bisnis dalam 10 detik: Health Score (0–100), Needs Attention, Highlights, Recommended Action, Improvement Banner |
| **2. Issues** | Issue Radar | Daftar masalah pelanggan berurutan prioritas + tren naik/turun → masuk ke Issue Detail |
| **3. Insights** | Clickable Insights | Tren kesehatan & sentimen (7 / 30 / 90 hari), klik titik data untuk melihat bukti komentar periode tersebut |
| **4. AI** | Ask SENTRA (AI Assistant) | Asisten bisnis kontekstual dengan tombol aksi langsung (*Create Action Plan*, *Reply Customer*, *See Feedback*) |

- **Action Tracker** diakses langsung dari **Pulse Home** (*Recommended Action / View Action Plan*) dan **Issue Detail** (*Generate / Track Action Plan*).
- **Business Profile, Data Sources, Engine, Alerts, & Instagram Session Settings** diakses melalui **Avatar / Header** di kanan atas layar Home.

---

## 3. User Flows

### 3.1 First-Time User Flow (Onboarding → First Pulse)

1. **Splash Screen**: Inisialisasi app + cek koneksi backend (`GET /health`).
2. **Onboarding (Maks. 3 Slide)**:
   - *Slide 1 — Understand your customers:* "Your customers are talking. Are you listening?"
   - *Slide 2 — Understand your business:* "Turn customer feedback into insights that matter."
   - *Slide 3 — Take action:* "Know what needs attention and what to do next."
   - CTA: `Get Started` | `Already have an account? Log in`
3. **Authentication (Email/Password MVP)**:
   - Sign Up (`POST /auth/signup`), Login (`POST /auth/login`), Session check (`GET /auth/me`).
   - Untuk demo internal, dapat menyediakan tombol *Continue without login* opsional.
4. **Step 1 of 3 — Create Your Business Profile** *(ringkas, hanya 3 field wajib)*:
   - Business Name (contoh: *Kopi Senja*)
   - Business Category (*Food & Beverage*, *Retail*, *Beauty & Wellness*, *Fashion*, *Services*, *Education*, *Other*)
   - Location (contoh: *Malang, Indonesia*)
   - Disimpan ke backend via `POST /brands`.
5. **Step 2 of 3 — Connect Data Sources (100% Real, Tanpa Tombol Fiktif)**:
   - Pilih platform yang didukung backend: **Google Reviews**, **Instagram**, **YouTube**, **X (Twitter)**.
   - Masing-masing menggunakan **Input URL / Handle nyata** dengan petunjuk format jelas (misal link video/channel YouTube, link share Google Maps / nama lokasi, link postingan/reel Instagram, atau `@username` X).
   - **Aturan Integritas:** Tidak menampilkan tombol "Connect OAuth" palsu dan tidak menggunakan data simulasi tersembunyi.
   - Disimpan via `PUT /brands/{brand_name}`.
6. **Step 3 of 3 — Your First Business Pulse (Async Analysis)**:
   - Memicu `POST /analyze/jobs` → polling `GET /analyze/jobs/{job_id}` tiap 2–3 detik.
   - Menampilkan progress stage **nyata** dari backend (`connecting` 10% → `collecting_feedback` 30% → `analyzing_sentiment` 65% → `generating_insights` 85% → `completed` 100%).
   - Selesai: *"Your first pulse is ready."* → CTA `View My Business Pulse`.

### 3.2 Returning User Flow

```text
Open SENTRA Pulse
   └─► Home (GET /pulse/home — instan dari SQLite + local cache)
         ├── Tap Health Score       ──► Insights (GET /pulse/insights)
         ├── Tap Negative %         ──► Feedback Explorer (filter Negative lokal)
         ├── Tap Needs Attention    ──► Issue Detail (GET /pulse/issues/{id})
         ├── Tap Recommended Action ──► Action Tracker (GET /action-plans)
         ├── Tap Ask AI             ──► AI Assistant (POST /assistant/chat)
         └── Tap Analyze Again      ──► Async Job (POST /analyze/jobs) -> Before/After Impact
```

---

## 4. Functional Specifications (6 Core MVP Screens)

### Screen 1: Pulse Home (`GET /pulse/home?brand_name={brand}`) — **P0**
Menjawab 3 pertanyaan dalam < 10 detik: *Kondisi bisnis bagaimana? Masalah apa? Harus melakukan apa?*
- **Header:** Greeting (`Good morning, {user.name}`), Business Name & Location, Last analyzed timestamp, Avatar → Profile/Settings.
- **Improvement Banner *(kondisional)*:** Muncul otomatis saat user menyelesaikan Action Plan lalu analisis ulang dan keluhan tercatat menurun (`improvement_banner.summary`).
- **Business Health Card:**
  - Angka besar **`health.score / 100`** (contoh: `78 / 100`), badge `Improving` / `Stable` / `Declining`, dan ringkasan 1 kalimat (`health.summary`).
  - 3 metrik ringkas: **Positive %**, **Neutral %**, **Negative %** + total komentar nyata.
- **Needs Your Attention Card:** Menampilkan 1 isu paling mendesak (`needs_attention`) lengkap dengan jumlah mentions & delta (`↑ 40%`) + CTA `Investigate Issue`.
- **Your Business Highlights:** 2 poin bahasa sehari-hari (apa yang disukai pelanggan + apa yang perlu diperbaiki).
- **Recommended Action Card:** Menampilkan Action Plan aktif terdekat (dengan progress bar) atau saran aksi pertama + CTA `View Action Plan`.
- **Primary Bottom Action:** Tombol `Analyze Business Again` (`POST /analyze/jobs`).

### Screen 2: Issue Radar (`GET /pulse/issues?brand_name={brand}`) — **P0**
- Daftar semua klaster keluhan nyata dengan: Nama Isu, Jumlah Mentions, Badge Prioritas (`High` / `Medium` / `Low`), Status (`Monitoring` / `In Progress` / `Resolved`), dan **Trend Label** (`↑ 40%`, `↓ 10%`, `Stabil`, `Baru terdeteksi`).
- Filter chip lokal/query: `All`, `High`, `Medium`, `Low`, `Resolved`.

### Screen 3: Issue Detail (`GET /pulse/issues/{crisis_id}`) — **P0**
- **Header:** Nama Isu, Badge Priority, Mentions + Trend Delta (`previous_mentions` → `mentions`).
- **Why This Matters:** Penjelasan dampak bisnis yang mudah dicerna UMKM (`why_this_matters`).
- **Evidence (Komentar Pelanggan Nyata):** Daftar kutipan asli pelanggan lengkap dengan platform, username, waktu relatif, dan tombol buka link sumber asli (`source_url` via Android external browser intent) + tombol **Reply** (`POST /assistant/reply`).
- **AI Recommendation:** 3–4 langkah perbaikan konkret (`ai_recommendations`).
- **CTA Utama:**
  - `Generate Action Plan` (`POST /action-plans/generate` → simpan ke Action Tracker)
  - `Ask AI About This Issue` (buka AI tab dengan `entry_context="issue"` & `focus_issue="{issue}"`)
  - `Update Status` (`PATCH /history/crises/{id}` → `Monitoring` / `In Progress` / `Resolved` + catatan resolusi)

### Screen 4: Insights (`GET /pulse/insights?brand_name={brand}&days={7|30|90}`) — **P1**
- Period selector chips: `7 Days`, `30 Days`, `90 Days`.
- **Period Comparison Card:** Perbandingan langsung run terbaru vs sebelumnya (`Positive: 68% → 75% (+7pp)`, `Health: 72 → 79`).
- **Clickable Trend Line Chart:** Menampilkan `trend_points` (Health Score / Positive % / Negative %). **Tap titik data** memanggil `GET /pulse/insights/run/{run_id}` untuk membuka bottom sheet berisi: komentar negatif pada tanggal tersebut, top issues, platform breakdown, dan AI summary + tombol `Explain This Trend` ke AI Assistant.
- **Top Customer Topics** & **Platform Breakdown** (YouTube, Google Maps, Instagram, X) + `platform_status` transparan (`ok` / `empty` / `error`).

### Screen 5: Ask SENTRA — AI Assistant (`POST /assistant/chat` & `POST /assistant/reply`) — **P1**
- **Context-Aware Entry Points:** Bisa dibuka dari tab `AI`, dari Home (`Ask AI`), dari Issue Detail (`Ask AI about this issue`), dari Insights (`Explain this trend`), atau dari Action Tracker (`Help me improve`).
- **Suggested Prompt Cards** *(tidak pernah kosong)*:
  - *"Why is my sentiment declining?"*
  - *"What should I prioritize this week?"*
  - *"What do my customers love most?"*
  - *"How can I reduce complaints?"*
- **Structured AI Answer Card:** Menampilkan `answer`, kotak `Evidence` (data nyata), daftar `Recommendations`, chip `suggested_follow_ups`, serta tombol aksi langsung:
  - `Save as Action Plan` (jika `suggested_action_plan` tersedia → `POST /action-plans`)
  - `Copy / Share` (Android Sharesheet)
  - `Generate Reply` (`POST /assistant/reply` untuk balas komentar negatif spesifik)
- **Conversation Persistence:** Riwayat chat tersimpan di SQLite (`GET /assistant/conversations`, `DELETE /assistant/conversations/{id}`).

### Screen 6: Action Tracker (`GET /action-plans`, `POST /action-plans`, `PATCH /action-plans/{id}/items/{item_id}`) — **P1**
- Menampilkan daftar **Your Action Plan** dikelompokkan berdasarkan prioritas (`High` / `Medium` / `Low`) dan status (`Active` / `Completed`).
- Setiap kartu memuat: Judul Rencana, `related_issue`, Progress bar (`completed_items / total_items`), dan **Checklist interaktif** (tap checkbox langsung simpan ke `PATCH /action-plans/{plan_id}/items/{item_id}`).
- **Retention Loop — Before vs After Impact Card:** Ketika user menjalankan analisis ulang setelah membuat/menyelesaikan Action Plan, backend otomatis melampirkan objek `impact` (`before_mentions` → `after_mentions`, `before_negative_pct` → `after_negative_pct`, dan ringkasan non-kausal yang jujur).

---

## 5. Android Technical Architecture (`com.sentra.mobile`)

- **UI:** Kotlin + Jetpack Compose + Material 3 (min 48dp touch targets, label selalu mendampingi warna).
- **State & Architecture:** MVVM + Clean Architecture (`data` / `domain` / `presentation`), `StateFlow`, Kotlin Coroutines.
- **Networking:** Retrofit + OkHttp + Kotlinx Serialization (`15s` timeout standar; `POST /analyze/jobs` async polling tiap 2.5 detik tanpa risiko timeout).
- **Offline Cache:** Room Database (cache payload terakhir `/pulse/home` & `/pulse/issues` agar buka aplikasi instan dan error jaringan tidak menghapus data valid sebelumnya) + DataStore (token auth, selected brand, selected engine).

```text
com.sentra.mobile
├── core
│   ├── network        # Retrofit SentraPulseApi, AuthInterceptor, BaseUrlConfig
│   ├── storage        # Room cache + DataStore preferences
│   ├── design         # SENTRA Pulse Material 3 theme (#B10100 accent, neutral surfaces)
│   └── navigation     # NavHost (Onboarding/Auth/Setup -> 4-tab MainScaffold + Detail routes)
└── feature
    ├── onboarding     # 3-slide welcome + simple auth + 3-step business & source setup
    ├── pulse          # Home Business Pulse + Async Analyze progress modal
    ├── issues         # Issue Radar + Issue Detail + Evidence + Reply Sheet
    ├── insights       # 7/30/90d Clickable Trend Chart + Run Drilldown Sheet
    ├── assistant      # Context-aware Ask SENTRA Chat + Save Action Plan CTA
    ├── actiontracker  # Your Action Plan checklists + Before/After Impact cards
    └── settings       # Business Profile, Data Sources, Engine, Alerts, IG Session/CSRF
```

---

## 6. MVP Prioritization & Acceptance Criteria

| Screen | Priority | Backend Ready (v2.5.0) |
| :--- | :---: | :---: |
| **Pulse Home (Health Score + Needs Attention + Highlights)** | **P0** | `GET /pulse/home` ✅ |
| **Issue Radar** | **P0** | `GET /pulse/issues` ✅ |
| **Issue Detail (Evidence + Status + Reply)** | **P0** | `GET /pulse/issues/{id}`, `PATCH /history/crises/{id}`, `POST /assistant/reply` ✅ |
| **Insights (7/30/90d Clickable Trends)** | **P1** | `GET /pulse/insights`, `GET /pulse/insights/run/{id}` ✅ |
| **AI Assistant (Context-Aware + Save Action Plan)** | **P1** | `POST /assistant/chat`, `GET/DELETE /assistant/conversations` ✅ |
| **Action Tracker (Checklist + Before/After Retention)** | **P1** | `GET/POST/PATCH/DELETE /action-plans`, `POST /action-plans/generate` ✅ |
| **Onboarding, Auth, Business Setup, Async First Pulse** | **P1** | `POST /auth/*`, `POST/PUT /brands`, `POST/GET /analyze/jobs` ✅ |
| **Profile & Settings (Engine, Alerts, IG Session)** | **P2** | `GET/PUT /alerts/config`, `GET/POST /config/instagram` ✅ |

### Kriteria Penerimaan Utama (Demo Golden Path)
1. Owner membuka **SENTRA Pulse** dan langsung melihat **Health Score (0–100)** + perubahan dibanding analisis sebelumnya dalam < 10 detik.
2. Owner mengetuk **Needs Attention** → masuk ke **Issue Detail** → membaca kutipan komentar nyata + link asli sumber.
3. Owner mengetuk **Ask AI About This Issue** → menerima jawaban berbasis bukti nyata + rekomendasi langkah konkret.
4. Owner mengetuk **Create / Save Action Plan** → mencentang checklist di **Action Tracker**.
5. Owner menjalankan **Analyze Business Again** (async job dengan real progress stages) → melihat **Before vs After Improvement Banner** secara nyata.
