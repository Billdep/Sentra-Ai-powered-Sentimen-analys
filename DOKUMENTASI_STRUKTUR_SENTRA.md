# Dokumentasi Lengkap Proyek SENTRA: Arsitektur, Struktur File, & Perbandingan Evaluasi Model AI

Dokumen ini merupakan panduan terpusat dan mutakhir untuk mempelajari keseluruhan arsitektur sistem, struktur folder & file, alur data *real-time*, pipeline *preprocessing* NLP Bahasa Indonesia, serta **perbandingan lengkap 2 model AI yang dilatih (Baseline SVM vs Fine-Tuned IndoBERT)** pada proyek **SENTRA (Sentiment Tracking & Reputation Analysis)**.

---

## 1. Gambaran Umum & Arsitektur Sistem

SENTRA dirancang dengan arsitektur **Decoupled Microservices** yang memisahkan lapisan antarmuka pengguna dari lapisan pemrosesan data & kecerdasan buatan:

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
          │      • Hybrid   → ai/hybrid_classifier.py (SVM Lokal + LLM Verifier untuk teks ambigu/sarkas)
          │      • IndoBERT → ai/inference_indobert.py (Fine-Tuned indobenchmark/indobert-base-p1)
          │      • SVM      → ai/inference.py (TF-IDF FeatureUnion + LinearSVC lokal)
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

## 2. Dataset Pelatihan Terbaru & Pipeline Preprocessing NLP

Pelatihan ulang model SENTRA menggunakan dataset publik terverifikasi **IGAR (*Indonesian Government App Review Dataset*)** (`Rating_labeled.csv`, Mendeley Data DOI: `10.17632/7zryc6k76z.3`) dalam **2 skenario eksperimen**:

| Atribut Dataset | Skenario A: Benchmark Seimbang (30K) | Skenario B: Produksi Skala Penuh (367K) |
|---|---|---|
| **File Dataset** | `igar_cleaned_balanced_30k.csv` | `igar_cleaned_full.csv` |
| **Notebook Pelatihan** | `ai/notebooks/Training_30K_data.ipynb` | `ai/notebooks/SENTRA_IGAR_367K_ColabPro.ipynb` |
| **Total Baris Bersih Unik** | **30.000 baris** (0 missing, 0 duplikat) | **367.160 baris** (0 missing, 0 duplikat) |
| **Distribusi Kelas** | Seimbang sempurna: `10.000` Neg · `10.000` Neu · `10.000` Pos | Distribusi alami: `58,2%` Neg · `7,0%` Neu · `34,7%` Pos |
| **Skema Split (Stratified)** | 80 / 10 / 10 → Train `24.000` · Val `3.000` · Test `3.000` | 80 / 10 / 10 → Train `293.728` · Val `36.716` · Test `36.716` |
| **Statistik Panjang Kata (30K)** | Mean `13,06` kata · Median `9` kata · Std `12,48` · Max `129` kata | Konsisten dengan distribusi ulasan aplikasi Indonesia |
| **Tujuan Skenario** | Perbandingan *head-to-head* yang adil antara **SVM vs IndoBERT** | Model produksi aktif di `ai/models/` untuk akurasi & recall krisis maksimal |

### 6 Tahap Pipeline Preprocessing Teks Bahasa Indonesia (`ai/preprocessing.py`)
1. **Rule-Based Customer Inquiry Filter (`is_neutral_inquiry`):** Pertanyaan informatif/operasional murni (*berapa, stok, jam buka, ongkir, pricelist*) tanpa kata krisis langsung dikunci `Neutral` (`confidence = 1.0`) agar tidak memicu alarm palsu.
2. **Konversi Emoji Sentimen (`convert_emojis`):** Emoji positif (👍❤️🔥💯) diubah menjadi `EMOJI_POS`; emoji negatif (😡👎😭😤) menjadi `EMOJI_NEG`.
3. **Pembersihan & Normalisasi Pemanjangan Huruf:** Lowercase, hapus URL, mention (`@user`), mojibake, dan angka; pertahankan kata hashtag; reduksi huruf berulang (`jeleeeeek` → `jeleek`).
4. **Normalisasi Kamus Slang Indonesia (`SLANG_DICT`):** Mengonversi bahasa gaul (`gak/ga/gk/nggak` → `tidak`, `bgt` → `sangat`, `mantul` → `bagus`, `zonk` → `mengecewakan`).
5. **Stopword Removal dengan Proteksi Kata Negasi:** Kata `tidak`, `bukan`, `belum`, `kurang`, `jangan`, `not`, `never` **sengaja dipertahankan** agar frasa seperti *"tidak bagus"* tidak berbalik menjadi *"bagus"*.
6. **Deduplikasi Anti-Data Leakage:** Deduplikasi teks dilakukan sebelum pemisahan *stratified* 80/10/10 agar tidak ada ulasan identik yang bocor ke data uji.

---

## 3. Perbandingan Lengkap 2 Model Terlatih (SVM vs IndoBERT)

SENTRA melatih dan menyimpan **dua arsitektur model berbeda** di `ai/models/` yang keduanya kompatibel langsung dengan backend FastAPI:
- **Model 1 (Baseline Klasik):** `TF-IDF FeatureUnion + LinearSVC` (`svm_model.joblib`, `tfidf_vectorizer.joblib`, `label_encoder.joblib`).
- **Model 2 (Deep Learning Transformer):** `Fine-Tuned IndoBERT` (`indobenchmark/indobert-base-p1` → `ai/models/indobert/model.safetensors`).

### 3.1 Perbandingan Atribut Teknis, Arsitektur & Hyperparameter

| Atribut / Parameter | Model 1: Baseline SVM (`LinearSVC`) | Model 2: Fine-Tuned IndoBERT (`indobert-base-p1`) |
|---|---|---|
| **Paradigma Model** | Classical Machine Learning (Linear Support Vector Machine) | Deep Learning Pre-Trained Transformer (BERT Bahasa Indonesia) |
| **Arsitektur Inti** | `FeatureUnion` (TF-IDF) + `LinearSVC` | 12 Hidden Layers · 12 Attention Heads · `hidden_size=768` · GELU · `vocab_size=50.000` |
| **Representasi Fitur / Input** | Word N-Gram `(1, 3)` + Char `char_wb` `(3, 5)` | Subword WordPiece Tokenization (`max_length = 96`) |
| **Dimensi Fitur / Parameter** | **80.000 fitur** (30K: 50rb word + 30rb char) / **100.000 fitur** (367K: 60rb word + 40rb char) | **~124,4 Juta parameter** (`BertForSequenceClassification`, 3 label) |
| **Hyperparameter Utama** | `C = 1.0`, `class_weight = 'balanced'`, `sublinear_tf = True` | **30K:** `bs=16`, `grad_accum=2`, `lr=2e-5`, `epochs=3`, `fp16=True`, `EarlyStopping`<br>**367K:** `bs=64`, `grad_accum=1`, `lr=3e-5`, `epochs=2`, `class_weights_sqrt=[0.5798, 1.6695, 0.7507]` |
| **Hardware Pelatihan** | CPU (selesai dalam hitungan detik) | GPU NVIDIA Tesla T4 / Colab Pro (`CUDA`, `PyTorch 2.14.1+cu130`) |
| **Ukuran Artefak Model (367K)** | **6,35 MB total** (`svm_model.joblib` 2,40 MB + `tfidf_vectorizer.joblib` 3,94 MB + encoder 423 B) | **498,8 MB total** (`model.safetensors` 497,8 MB + tokenizer & config ~1 MB) |
| **Kecepatan Inferensi** | **Sangat Cepat (1–2 ms/teks di CPU)** | Sedang (~30–80 ms/teks di CPU; <10 ms di GPU) |
| **Biaya Operasional / API** | **Rp0** (100% lokal, RAM ringan) | **Rp0** (lokal, namun butuh RAM/GPU lebih besar) |
| **Pemahaman Konteks & Urutan Kata** | Terbatas pada pola n-gram kata & sub-kata | **Tinggi** (self-attention bidirectional menangkap konteks kalimat) |
| **Peran di Produksi SENTRA** | Lapisan cepat pertama di **Hybrid Engine** & fallback ringan tanpa GPU | Pilihan **Deep Learning Engine** berakurasi & recall negatif tertinggi |

---

### 3.2 Perbandingan Performa Head-to-Head — Skenario A: Benchmark Seimbang 30K (`N = 3.000`)

Evaluasi dilakukan pada **data uji yang identik** (`1.000` Negative, `1.000` Neutral, `1.000` Positive) dari `ai/notebooks/Training_30K_data.ipynb`:

| Metrik Evaluasi | Model 1: SVM (`LinearSVC`) | Model 2: IndoBERT (`30K`) | Selisih (IndoBERT vs SVM) |
|---|---:|---:|---:|
| **Test Accuracy** | **64,57%** (`0,6457`) | **70,83%** (`0,7083`) | **+6,26%** |
| **Test Macro-F1** | **64,59%** (`0,6459`) | **70,99%** (`0,7099`) | **+6,40%** |
| **Test Weighted-F1** | **64,59%** | **70,99%** | **+6,40%** |
| **Negative — Precision / Recall / F1** | `0,65` / `0,67` / **`0,66`** | `0,70` / `0,72` / **`0,71`** | **+0,05 F1** |
| **Neutral — Precision / Recall / F1** | `0,53` / `0,53` / **`0,53`** | `0,60` / `0,62` / **`0,61`** | **+0,08 F1** |
| **Positive — Precision / Recall / F1** | `0,76` / `0,74` / **`0,75`** | `0,84` / `0,78` / **`0,81`** | **+0,06 F1** |

**Kesimpulan Benchmark 30K:** Pada kondisi data seimbang dan ukuran uji yang identik, **IndoBERT mengungguli SVM secara konsisten di seluruh metrik dan ketiga kelas sentimen**, dengan lonjakan terbesar pada kelas tersulit (**Neutral +0,08 F1**) serta **Positive Precision (+0,08)**.

---

### 3.3 Performa Model Produksi Skala Penuh — Skenario B: IGAR 367K (`N = 36.716`)

Berdasarkan metadata pelatihan aktual terbaru (`ai/models/indobert/training_metadata.json`, tertanggal `2026-12-16T15:33:30`) pada **293.728 data latih**, **36.716 validasi**, dan **36.716 data uji**:

| Kelas Sentimen | Precision | Recall | F1-Score | Support (Data Uji) | Proporsi Alami |
|---|---:|---:|---:|---:|---:|
| **Negative** | **0,88** | **0,90** | **0,89** | 21.381 | 58,2% |
| **Neutral** | 0,27 | 0,31 | 0,29 | 2.579 | 7,0% |
| **Positive** | **0,90** | **0,84** | **0,87** | 12.756 | 34,7% |
| **Accuracy / Macro Avg** | **0,68** | **0,68** | **68,24%** | **36.716** | **Accuracy: 83,86%** |
| **Weighted Average** | **0,85** | **0,84** | **84,16%** | **36.716** | **100%** |

#### Analisis Kritis & Implikasi Rekayasa (Mengapa Hybrid AI Dibutuhkan)
1. **Lonjakan Akurasi & Deteksi Krisis:** Peningkatan skala data dari 30K ke 367K mendorong **Test Accuracy menjadi 83,86%**, **Weighted-F1 84,16%**, dan **Negative Recall mencapai 90%** (menangkap 9 dari 10 keluhan negatif pada 21.381 sampel uji) — sangat ideal untuk sistem deteksi dini krisis PR.
2. **Tantangan Kelas Neutral Alami (`F1 = 0,29`):** Pada ulasan aplikasi nyata (IGAR), ulasan bintang 3 hanya 7% dan sering berisi keluhan campuran (*"aplikasinya bagus tapi sering error"*). Oleh karena itu, SENTRA tidak hanya mengandalkan model tunggal, melainkan menerapkan **Rule-Based Neutral Inquiry Filter** untuk pertanyaan operasional murni.
3. **Uji Prediksi Kualitatif & Sarkasme (Cell 16 `Training_30K_data.ipynb`):**

| Contoh Ulasan Bahasa Indonesia | Prediksi IndoBERT | Confidence | Analisis |
|---|---|---:|---|
| *"Aplikasinya sangat membantu dan cepat sekali prosesnya, mantap!"* | **Positive** | 97,8% | Tepat (ekspresi positif jelas) |
| *"Parah banget selalu error pas mau login, kecewa berat sama layanan ini."* | **Negative** | 91,7% | Tepat (keluhan teknis kuat) |
| *"Lumayan sih, kadang lancar kadang agak lambat tapi masih bisa dipakai."* | **Neutral** | 69,3% | Tepat (sentimen campuran/netral) |
| *"Tidak bagus sama sekali, buang-buang waktu saja."* | **Negative** | 98,4% | Tepat (proteksi negasi berhasil) |
| *"Pelayanannya CEPAT, sampai es batu saya mencair baru sampai makanannya"* | **Positive** *(Keliru — Sarkasme)* | 90,8% | **Justifikasi Hybrid Engine:** Sarkasme implisit menipu model klasifikasi tunggal → SENTRA menggunakan **LLM Verifier** pada komentar ambigu/kontras. |

---

## 4. Analitik Bisnis, Skoring, & Alerting

- **8 Klaster Akar Masalah (`detect_issue_label` di `ai/api.py`):** `Delivery & Wait Time`, `Service & CS`, `Product Quality`, `Pricing Complaints`, `Refund & Trust`, `Packaging`, `Technical & App`, dan `Customer Complaint`.
- **Business Health Score (0–100):**
  $$\text{Health Score} = \text{clamp}_{[0,100]}\!\big(\text{round}(P \times 100 + N_{\text{net}} \times 65 - N_{\text{neg}} \times 80)\big)$$
- **Matriks Alert Level Global:** `Low` (`< 15%` negatif), `Medium` (`15–24%`), `High` (`25–39%`), `Critical` (`≥ 40%`).
- **AI PR Consultant (`ai/pr_consultant.py`):** Menghasilkan *Executive Summary*, Strategi Mitigasi 4 bagian (Action Plan 24 jam & 7 hari), serta 4 pilihan nada balasan (`empathetic`, `formal`, `friendly`, `apologetic`) dengan aturan ketat *anti-halusinasi* (*strict JSON grounding*).

---

## 5. Peta Lengkap Folder & File Proyek

### A. Root Project (`/`)
| File | Fungsi |
|---|---|
| `app/`, `components/`, `lib/`, `types/` | Aplikasi Frontend Next.js 15 (Landing `/`, Setup 2 langkah `/setup`, Dashboard 6 tab `/dashboard`, & BFF Proxy `/api/sentiment/*`). |
| `ai/` | Backend Python FastAPI v2.5.0, scraper paralel, pipeline NLP, model ML/DL, database SQLite, & notebook pelatihan. |
| `DOKUMENTASI_STRUKTUR_SENTRA.md` | Dokumen utama ini (arsitektur, peta file, & evaluasi perbandingan 2 model terbaru). |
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
| `ai/inference.py` | Predictor lokal **Model 1: TF-IDF + LinearSVC** (`.joblib`). |
| `ai/inference_indobert.py` | Predictor **Model 2: Fine-Tuned IndoBERT** (`model.safetensors`). |
| `ai/hybrid_classifier.py` | **Hybrid Engine (Default):** menggabungkan SVM lokal + detektor ambiguitas + batch verifier LLM. |
| `ai/pr_consultant.py`, `ai/assistant.py`, `ai/pulse_engine.py` | Modul Generative AI untuk ringkasan eksekutif, strategi PR 4 bagian, asisten bisnis, & action plan *Before vs After*. |
| `ai/database.py` & `ai/storage/sentra.db` | Layer persistensi SQLite (12 tabel operasional: `analysis_runs`, `run_snapshots`, `crisis_events`, `action_plans`, `alert_settings`, `alert_logs`, dll.). |
| `ai/alerter.py` | Engine notifikasi otomatis ke Webhook (WhatsApp/Slack/Discord/n8n) & SMTP Email. |
| `ai/notebooks/Training_30K_data.ipynb` | Notebook eksekusi lengkap (EDA, Preprocessing, Training SVM & IndoBERT, Evaluasi Head-to-Head 30K, Uji Prediksi). |
| `ai/notebooks/SENTRA_IGAR_367K_ColabPro.ipynb` | Notebook pelatihan skala penuh 367.160 baris IGAR di Colab Pro. |
| `ai/models/svm_model.joblib`, `tfidf_vectorizer.joblib`, `label_encoder.joblib` | Artefak produksi **Model 1 (SVM 367K, 100.000 fitur TF-IDF)**. |
| `ai/models/indobert/model.safetensors`, `config.json`, `training_metadata.json` | Artefak produksi **Model 2 (IndoBERT 367K, Akurasi 83,86%, Negative Recall 90%)**. |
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

1. **Mengapa melatih 2 model (SVM & IndoBERT) lalu membuat Hybrid Engine?**
   - Benchmark 30K membuktikan **IndoBERT unggul +6,26% akurasi** (`70,83%` vs `64,57%`) karena memahami konteks kalimat. Namun **SVM 78× lebih kecil** (`6,35 MB` vs `498 MB`) dan inferensinya **1–2 ms di CPU**. Dengan **Hybrid Engine**, SVM menangani kasus jelas secara instan sementara komentar ambigu/sarkas diverifikasi LLM—menghasilkan keseimbangan terbaik antara akurasi, latensi, dan biaya.
2. **Mengapa Macro-F1 di 367K (`68,24%`) lebih rendah dari Accuracy (`83,86%`)?**
   - Karena pada distribusi data dunia nyata IGAR (367K), kelas `Neutral` (bintang 3) hanya `7%` (`2.579` sampel) dan sifatnya ambigu (`F1 = 0,29`), sedangkan kelas mayoritas `Negative` (`F1 = 0,89`, Recall `90%`) dan `Positive` (`F1 = 0,87`, Precision `90%`) sangat kuat. Di level sistem, kelemahan kelas `Neutral` ini diatasi oleh **Rule-Based Neutral Inquiry Filter** dan **Hybrid LLM Verifier**.
3. **Bagaimana hasil uji sarkasme pada IndoBERT?**
   - Pada uji kualitatif, kalimat sarkasme implisit (*"Pelayanannya CEPAT, sampai es batu saya mencair..."*) masih diprediksi `Positive (90,8%)` oleh model klasifikasi tunggal. Temuan ini menjadi bukti empiris mengapa arsitektur **Hybrid LLM Verifier** penting pada sistem manajemen krisis PR.
4. **Bagaimana keamanan scraping agar tidak diblokir platform?**
   - `ai/scraper.py` menerapkan *anti-bot rate limiter* (jeda acak 2,5–5,5 detik, batas request per menit, kuota komentar per sesi) dan mencatat status audit (`ok`, `empty`, `error`) tanpa pernah menyisipkan data fiktif.
