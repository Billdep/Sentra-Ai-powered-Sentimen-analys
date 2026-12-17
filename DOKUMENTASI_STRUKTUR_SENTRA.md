# Dokumentasi Lengkap Proyek SENTRA: Arsitektur, Struktur File, & Perbandingan Evaluasi Model AI (367K IGAR)

Dokumen ini merupakan panduan terpusat dan mutakhir untuk mempelajari keseluruhan arsitektur sistem, struktur folder & file, alur data *real-time*, pipeline *preprocessing* NLP Bahasa Indonesia, serta **perbandingan lengkap 2 model AI yang dilatih pada 367.160 data IGAR (Baseline SVM vs Fine-Tuned IndoBERT)** melalui notebook `ai/notebooks/SENTRA_IGAR_367K_ColabPro.ipynb`.

---

## 1. Gambaran Umum & Arsitektur Sistem

SENTRA (*Sentiment Tracking & Reputation Analysis*) dirancang dengan arsitektur **Decoupled Microservices** yang memisahkan lapisan antarmuka pengguna dari lapisan pemrosesan data & kecerdasan buatan:

1. **Frontend UI & BFF API Proxy (`Next.js 15.2.4` + `React 19` + `TypeScript 5` + `Tailwind CSS` + `Recharts`)** — folder `app/`, `components/`, `lib/`, `types/`.
2. **Backend AI, Parallel Scraper & Persistensi (`Python FastAPI v2.5.0` + `Scikit-learn` + `PyTorch/Transformers` + `SQLite`)** — folder `ai/`.

### Alur Data Real-Time (*Closed-Loop*: Pantau → Pahami → Bertindak → Ukur)

```text
[User di Browser (/ → /setup → /dashboard)]
          │
          ▼  POST /api/sentiment/analyze
[Next.js BFF API Proxy (app/api/sentiment/analyze/route.ts)]
          │
          ▼  POST http://127.0.0.1:8080/analyze
[FastAPI Backend (ai/api.py)]
          ├── 1. Parallel Real-Time Scraping (ai/scraper.py — ThreadPoolExecutor)
          │      • YouTube      → youtube-comment-downloader / yt-dlp
          │      • Google Maps  → Playwright Chromium Headless
          │      • Instagram    → Instaloader / Playwright (sessionid + csrftoken) + Anti-Bot Rate Limiter
          │      • X (Twitter)  → Twitter API v2 / Nitter / Playwright Syndication
          │
          ├── 2. Pipeline Preprocessing NLP Indonesia (ai/preprocessing.py)
          │      • Rule-Based Neutral Inquiry Filter (harga/stok/jam buka → Neutral 1.0)
          │      • Konversi Emoji (EMOJI_POS / EMOJI_NEG), Normalisasi Slang & Pemanjangan Huruf
          │      • Stopword Removal dengan Proteksi Kata Negasi (tidak, bukan, belum, kurang, jangan)
          │
          ├── 3. Klasifikasi Sentimen (3 Pilihan Engine di Dashboard + Graceful Fallback)
          │      • Hybrid   → ai/hybrid_classifier.py (SVM Lokal + LLM Verifier untuk teks ambigu/kontras)
          │      • IndoBERT → ai/inference_indobert.py (Fine-Tuned indobenchmark/indobert-base-p1 367K)
          │      • SVM      → ai/inference.py (TF-IDF FeatureUnion + LinearSVC 367K)
          │
          ├── 4. Analitik Bisnis & Konsultan PR AI (ai/pr_consultant.py & ai/api.py)
          │      • 8 Klaster Akar Masalah, Business Health Score (0–100), Alert Level (Low–Critical)
          │      • Ringkasan Eksekutif & Playbook PR 4 Bagian (Strict JSON Grounding / Anti-Halusinasi)
          │
          └── 5. Persistensi & Alerting Otomatis
                 • SQLite (ai/database.py → ai/storage/sentra.db — 12 tabel operasional)
                 • Notifikasi Otomatis Webhook (WhatsApp/Slack/Discord/n8n) & SMTP Email (ai/alerter.py)
```

---

## 2. Dataset Pelatihan (IGAR 367K) & Pipeline Preprocessing NLP

Kedua model produksi SENTRA dilatih menggunakan dataset publik terverifikasi **IGAR (*Indonesian Government App Review Dataset*)** (`igar_cleaned_full.csv`, 6 aplikasi pemerintah RI, Mendeley Data DOI: `10.17632/7zryc6k76z.3`) melalui `ai/notebooks/SENTRA_IGAR_367K_ColabPro.ipynb`:

| Atribut Dataset | Nilai Aktual (`SENTRA_IGAR_367K_ColabPro.ipynb`) |
|---|---|
| **Sumber & File** | `igar_cleaned_full.csv` (65,8 MB, Mendeley Data DOI: `10.17632/7zryc6k76z.3`) |
| **Total Baris Bersih Unik** | **367.160 baris** (`0` missing value, `0` duplikat eksak) |
| **Distribusi Kelas Alami** | **Negative:** `58,2%` · **Positive:** `34,7%` · **Neutral:** `7,0%` |
| **Skema Split (Stratified 80/10/10)** | **Train:** `293.728` (80%) · **Validation:** `36.716` (10%) · **Test:** `36.716` (10%) |
| **Statistik Panjang Kata** | Mean `13,15` kata · Median `9` kata · Std `12,60` · Min `1` · Max `283` kata |
| **Penanganan Class Imbalance** | *Square-Root Dampened Class Weights*: `Negative = 0,580` (`raw 0,572`), `Neutral = 1,670` (`raw 4,746`), `Positive = 0,751` (`raw 0,959`) |
| **Lingkungan Pelatihan** | Google Colab Pro · **NVIDIA A100-SXM4-40GB** (`39,5 GB VRAM`) · `PyTorch 2.14.1+cu130` · `bf16` |

### 6 Tahap Pipeline Preprocessing Teks Bahasa Indonesia (`ai/preprocessing.py`)
1. **Rule-Based Customer Inquiry Filter (`is_neutral_inquiry`):** Pertanyaan informatif/operasional murni (*berapa, stok, jam buka, ongkir, pricelist*) tanpa kata krisis langsung dikunci `Neutral` (`confidence = 1.0`) agar tidak memicu alarm palsu.
2. **Konversi Emoji Sentimen (`convert_emojis`):** Emoji positif (👍❤️🔥💯) diubah menjadi `EMOJI_POS`; emoji negatif (😡👎😭😤) menjadi `EMOJI_NEG`.
3. **Pembersihan & Normalisasi Pemanjangan Huruf:** Lowercase, hapus URL, mention (`@user`), mojibake, dan angka; pertahankan kata hashtag; reduksi huruf berulang (`jeleeeeek` → `jeleek`).
4. **Normalisasi Kamus Slang Indonesia (`SLANG_DICT`):** Mengonversi bahasa gaul (`gak/ga/gk/nggak` → `tidak`, `bgt` → `sangat`, `mantul` → `bagus`, `zonk` → `mengecewakan`).
5. **Stopword Removal dengan Proteksi Kata Negasi:** Kata `tidak`, `bukan`, `belum`, `kurang`, `jangan`, `not`, `never` **sengaja dipertahankan** agar frasa seperti *"tidak bagus"* tidak berbalik menjadi *"bagus"*.
6. **Stratified Split & Sqrt Class Weighting:** Pemisahan *stratified* 80/10/10 setelah deduplikasi penuh (bebas *data leakage*) dipadukan dengan bobot kelas *square-root dampened* agar kelas minoritas `Neutral` (7%) tetap terperhatikan tanpa merusak presisi `Negative` dan `Positive`.

---

## 3. Perbandingan Lengkap 2 Model Terlatih (367K IGAR: SVM vs IndoBERT)

Kedua model dilatih pada **293.728 data latih** dan dievaluasi secara *head-to-head* pada **36.716 data uji yang identik** (`21.381` Negative, `2.579` Neutral, `12.756` Positive), lalu diekspor ke `ai/models/` (`sentra_models_367k.zip`).

### 3.1 Perbandingan Atribut Teknis, Arsitektur & Hyperparameter

| Atribut / Parameter | Model 1: Baseline SVM (`LinearSVC`) | Model 2: Fine-Tuned IndoBERT (`indobert-base-p1`) |
|---|---|---|
| **Paradigma Model** | Classical Machine Learning (Linear Support Vector Machine) | Deep Learning Pre-Trained Transformer (BERT Bahasa Indonesia) |
| **Arsitektur Inti** | `FeatureUnion` (TF-IDF) + `LinearSVC` | 12 Hidden Layers · 12 Attention Heads · `hidden_size=768` · GELU · `vocab_size=50.000` |
| **Representasi Fitur / Input** | Word N-Gram `(1, 3)` (60rb) + Char `char_wb` `(3, 5)` (40rb) | Subword WordPiece Tokenization (`max_length = 96`) + **Dynamic Padding** |
| **Dimensi Fitur / Parameter** | **100.000 fitur TF-IDF** (`coef_shape: 3 × 100.000`) | **~124,4 Juta parameter** (`BertForSequenceClassification`, 3 kelas) |
| **Hyperparameter Utama** | `C = 1.0`, `class_weight = 'balanced'`, `sublinear_tf = True`, `random_state = 42` | `batch_size = 64`, `grad_accum = 1`, `lr = 3e-5`, `num_epochs = 2`, `bf16 = True`, `WeightedTrainer` (`sqrt weights = [0.580, 1.670, 0.751]`) |
| **Hardware Pelatihan** | CPU (sangat cepat pada 293K baris) | **NVIDIA A100-SXM4-40GB** (`bf16`, `DataCollatorWithPadding`) |
| **Ukuran Artefak Model** | **6,35 MB total** (`svm_model.joblib` 2,40 MB + `tfidf_vectorizer.joblib` 3,94 MB + `label_encoder.joblib` 423 B) | **498,8 MB total** (`model.safetensors` 497,8 MB + tokenizer & config ~1 MB) |
| **Kecepatan Inferensi** | **Sangat Cepat (1–2 ms/teks di CPU)** | Sedang (~30–80 ms/teks di CPU; <10 ms di GPU) |
| **Biaya Operasional / API** | **Rp0** (100% lokal, RAM ringan) | **Rp0** (lokal, membutuhkan RAM/GPU lebih besar) |
| **Pemahaman Konteks & Sarkasme** | Terbatas pada pola n-gram leksikal & sub-kata | **Tinggi** (self-attention bidirectional menangkap konteks & sarkasme) |
| **Peran di Produksi SENTRA** | Lapisan cepat pertama di **Hybrid Engine** & fallback ringan tanpa GPU | Pilihan **Deep Learning Engine** dengan akurasi & recall krisis tertinggi |

---

### 3.2 Perbandingan Performa Head-to-Head pada 36.716 Data Uji Identik (`N = 36.716`)

Sumber: output aktual Cell 10 & Cell 14 `ai/notebooks/SENTRA_IGAR_367K_ColabPro.ipynb` serta `ai/models/indobert/training_metadata.json` (`2026-12-16T15:33:30`).

| Metrik Evaluasi | Model 1: Baseline SVM (`367K`) | Model 2: Fine-Tuned IndoBERT (`367K`) | Peningkatan (IndoBERT vs SVM) |
|---|---:|---:|---:|
| **Test Accuracy** | **80,12%** (`0,8012`) | **83,86%** (`0,8386`) | **+3,74%** |
| **Test Weighted-F1** | **80,67%** (`0,8067`) | **84,16%** (`0,8416`) | **+3,49%** |
| **Test Macro-F1** | **63,52%** (`0,6352`) | **68,24%** (`0,6824`) | **+4,72%** |
| **Negative** (`n = 21.381` · 58,2%) — P / R / F1 | `0,86` / `0,86` / **`0,86`** | `0,88` / **`0,90`** / **`0,89`** | **+0,03 F1 (+4% Recall)** |
| **Neutral** (`n = 2.579` · 7,0%) — P / R / F1 | `0,19` / `0,24` / **`0,21`** | `0,27` / `0,31` / **`0,29`** | **+0,08 F1 (+8% P, +7% R)** |
| **Positive** (`n = 12.756` · 34,7%) — P / R / F1 | `0,85` / `0,81` / **`0,83`** | **`0,90`** / `0,84` / **`0,87`** | **+0,04 F1 (+5% Precision)** |

#### Analisis Kritis Hasil Perbandingan
1. **Keunggulan Konsisten IndoBERT di Semua Metrik:** Pada 36.716 data uji yang sama persis, **IndoBERT mengungguli SVM di seluruh metrik global maupun per kelas**, termasuk lonjakan **+3,74% Accuracy**, **+4,72% Macro-F1**, dan **Negative Recall 90%** (menangkap 9 dari 10 keluhan negatif pada 21.381 sampel krisis).
2. **Keunggulan Efisiensi SVM:** Meski akurasinya lebih rendah 3,74%, **SVM berukuran 78× lebih ringan** (`6,35 MB` vs `498,8 MB`) dan berjalan **1–2 ms di CPU** tanpa GPU — menjadikannya fondasi ideal untuk lapisan cepat pada **Hybrid Engine** dan mekanisme *graceful fallback*.
3. **Tantangan Kelas Neutral Alami (`7,0%`, F1 `0,29` vs `0,21`):** Pada data ulasan dunia nyata (IGAR), ulasan bintang 3 berjumlah kecil dan secara alami ambigu (*sentimen campuran*). Temuan ini menjustifikasi penerapan **Rule-Based Neutral Inquiry Filter** dan **Hybrid LLM Verifier** di SENTRA.

---

### 3.3 Uji Prediksi Kualitatif IndoBERT 367K (Cell 15 `SENTRA_IGAR_367K_ColabPro.ipynb`)

| Contoh Ulasan Bahasa Indonesia | Prediksi IndoBERT 367K | Confidence | Analisis |
|---|---|---:|---|
| *"Aplikasinya sangat membantu dan cepat sekali prosesnya, mantap!"* | **Positive** | 98,9% | Tepat (ekspresi positif jelas) |
| *"Parah banget selalu error pas mau login, kecewa berat sama layanan ini."* | **Negative** | 97,7% | Tepat (keluhan teknis kuat) |
| *"Tidak bagus sama sekali, buang-buang waktu saja."* | **Negative** | 99,1% | Tepat (proteksi kata negasi berhasil) |
| *"Kok pelayanannya CEPET banget ya, sampe nasi saya dingin"* | **Negative** | 59,6% | **Tepat — Sarkasme berhasil ditangkap!** |
| *"Mohon info min, cara update nomor HP di aplikasi gimana ya?"* | **Positive** *(Ambigu)* | 53,4% | Confidence rendah → di produksi langsung dikunci `Neutral` oleh **Rule-Based Inquiry Filter** |
| *"Lumayan sih, kadang lancar kadang agak lambat tapi masih bisa dipakai."* | **Positive** *(Campuran)* | 61,0% | Mengandung kata kontras `"tapi"` → diteruskan ke **Hybrid LLM Verifier** |

---

## 4. Analitik Bisnis, Skoring, & Alerting

- **8 Klaster Akar Masalah (`detect_issue_label` di `ai/api.py`):** `Delivery & Wait Time`, `Service & CS`, `Product Quality`, `Pricing Complaints`, `Refund & Trust`, `Packaging`, `Technical & App`, dan `Customer Complaint`.
- **Business Health Score (0–100):**
  $$\text{Health Score} = \text{clamp}_{[0,100]}\!\big(\text{round}(P \times 100 + N_{\text{net}} \times 65 - N_{\text{neg}} \times 80)\big)$$
- **Matriks Alert Level Global:** `Low` (`< 15%` negatif), `Medium` (`15–24%`), `High` (`25–39%`), `Critical` (`≥ 40%`).
- **AI PR Consultant (`ai/pr_consultant.py`):** Menghasilkan *Executive Summary*, Strategi Mitigasi 4 bagian (Action Plan 24 jam & 7 hari), serta 4 pilihan nada balasan (`empathetic`, `formal`, `friendly`, `apologetic`) dengan aturan *strict JSON grounding* (anti-halusinasi).

---

## 5. Peta Lengkap Folder & File Proyek

### A. Root Project (`/`)
| File | Fungsi |
|---|---|
| `app/`, `components/`, `lib/`, `types/` | Aplikasi Frontend Next.js 15 (Landing `/`, Setup 2 langkah `/setup`, Dashboard 6 tab `/dashboard`, & BFF Proxy `/api/sentiment/*`). |
| `ai/` | Backend Python FastAPI v2.5.0, scraper paralel, pipeline NLP, model ML/DL 367K, database SQLite, & notebook pelatihan. |
| `DOKUMENTASI_STRUKTUR_SENTRA.md` | Dokumen utama ini (arsitektur, peta file, & perbandingan lengkap 2 model 367K). |
| `Laporan_Big_Data_Analytics_SENTRA.pdf` | Laporan teknis akhir mata kuliah Big Data Analytics. |
| `SENTRA_Pitch_Deck.pptx` | Pitch Deck 10 slide untuk stakeholder (memenuhi ketentuan 8–10 slide: *Problem, Approach, Insight, Recommendation*). |
| `SENTRA Demo.mp4` | Video demonstrasi aplikasi SENTRA. |
| `package.json`, `tailwind.config.ts`, `tsconfig.json` | Konfigurasi dependensi frontend, tema Crimson `#B10100`, dan TypeScript. |

### B. Modul AI, Notebook & Artefak Model (`ai/`)
| File / Folder | Fungsi |
|---|---|
| `ai/api.py` | Server FastAPI utama (port `8080`/`8000`) untuk seluruh endpoint `/analyze`, `/predict_sentiment`, `/predict_batch`, `/pr_recommendation`, `/history`, `/alerts`, `/config/instagram`, `/health`. |
| `ai/scraper.py` | *Multi-Platform Parallel Scraper* (`ThreadPoolExecutor`) untuk YouTube, Google Maps, Instagram (cookie auth + rate limiter), dan X. |
| `ai/preprocessing.py` | Pipeline 6 tahap pembersihan teks Bahasa Indonesia & `is_neutral_inquiry()`. |
| `ai/inference.py` | Predictor lokal **Model 1: TF-IDF + LinearSVC (367K)**. |
| `ai/inference_indobert.py` | Predictor **Model 2: Fine-Tuned IndoBERT (367K)**. |
| `ai/hybrid_classifier.py` | **Hybrid Engine (Default):** menggabungkan SVM lokal + detektor ambiguitas + batch verifier LLM. |
| `ai/pr_consultant.py`, `ai/assistant.py`, `ai/pulse_engine.py` | Modul Generative AI untuk ringkasan eksekutif, strategi PR 4 bagian, asisten bisnis, & action plan *Before vs After*. |
| `ai/database.py` & `ai/storage/sentra.db` | Layer persistensi SQLite (12 tabel operasional: `analysis_runs`, `run_snapshots`, `crisis_events`, `action_plans`, `alert_settings`, `alert_logs`, dll.). |
| `ai/alerter.py` | Engine notifikasi otomatis ke Webhook (WhatsApp/Slack/Discord/n8n) & SMTP Email. |
| `ai/notebooks/SENTRA_IGAR_367K_ColabPro.ipynb` | **Notebook pelatihan utama** (EDA, Stratified Split 80/10/10, Sqrt Class Weights, Training SVM & IndoBERT 367K di A100, Evaluasi Head-to-Head, & Export Model). |
| `ai/models/svm_model.joblib`, `tfidf_vectorizer.joblib`, `label_encoder.joblib` | Artefak produksi **Model 1 (SVM 367K, 100.000 fitur TF-IDF, 6,35 MB)**. |
| `ai/models/indobert/model.safetensors`, `config.json`, `training_metadata.json` | Artefak produksi **Model 2 (IndoBERT 367K, Akurasi 83,86%, Negative Recall 90%, 498 MB)**. |
| `ai/models/indobert_tokenizer/` | Tokenizer WordPiece IndoBERT (`tokenizer.json`, `vocab.txt`, `tokenizer_config.json`). |

---

## 6. Cara Menjalankan SENTRA (Untuk Demo)

### Terminal 1 — Backend AI (Python FastAPI)
```powershell
cd ai
.\venv\Scripts\python.exe api.py
```
Cek kesehatan server & engine aktif di `http://127.0.0.1:8080/health`.

### Terminal 2 — Frontend Web (Next.js)
```powershell
npm run dev
```
Buka browser dan akses `http://localhost:3000`.

---

## 7. Poin Persiapan Tanya-Jawab Dosen & Stakeholder

1. **Mengapa melatih 2 model (SVM & IndoBERT) pada 367K data lalu menggabungkannya dengan Hybrid Engine?**
   - Pada 36.716 data uji identik, **IndoBERT unggul +3,74% Accuracy** (`83,86%` vs `80,12%`), **+4,72% Macro-F1** (`68,24%` vs `63,52%`), dan **90% Negative Recall** (bahkan menangkap sarkasme). Namun **SVM 78× lebih kecil** (`6,35 MB` vs `498,8 MB`) dan berjalan **1–2 ms di CPU**. Dengan **Hybrid Engine**, SVM menangani kasus jelas secara instan sementara komentar ambigu/kontras diverifikasi LLM.
2. **Mengapa Macro-F1 (`68,24%`) lebih rendah dari Accuracy (`83,86%`) dan Weighted-F1 (`84,16%`)?**
   - Karena pada distribusi dunia nyata IGAR (367K), kelas `Neutral` (bintang 3) hanya `7,0%` (`2.579` sampel) dan sifatnya ambigu (`F1 = 0,29`), sementara `Negative` (`F1 = 0,89`, Recall `90%`) dan `Positive` (`F1 = 0,87`, Precision `90%`) sangat kuat. Di level aplikasi, celah kelas `Neutral` ini ditutup oleh **Rule-Based Neutral Inquiry Filter** dan **Hybrid LLM Verifier**.
3. **Apa fungsi Square-Root Dampened Class Weights pada pelatihan IndoBERT 367K?**
   - Bobot mentah kelas `Neutral` terlalu ekstrem (`4,746`), yang berisiko merusak presisi `Negative` dan `Positive`. Dengan *square-root dampening* (`Negative = 0,580`, `Neutral = 1,670`, `Positive = 0,751`), kelas `Neutral` tetap diberi perhatian lebih (+0,08 F1 dibanding SVM) sambil menjaga akurasi keseluruhan tetap tinggi (`83,86%`).
4. **Bagaimana keamanan scraping agar tidak diblokir platform?**
   - `ai/scraper.py` menerapkan *anti-bot rate limiter* (jeda acak 2,5–5,5 detik, batas request per menit, kuota komentar per sesi) dan mencatat status audit (`ok`, `empty`, `error`) tanpa pernah menyisipkan data fiktif.
