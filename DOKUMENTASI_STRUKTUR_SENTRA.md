# Dokumentasi Lengkap Proyek SENTRA: Arsitektur, Struktur File, & Perbandingan Evaluasi Model AI (3 Korpus · 436K Data)

Dokumen ini merupakan panduan terpusat dan mutakhir untuk mempelajari keseluruhan arsitektur sistem, struktur folder & file, alur data *real-time*, pipeline *preprocessing* NLP Bahasa Indonesia dua jalur, serta **perbandingan lengkap 2 model AI yang dilatih pada gabungan 3 korpus berjumlah 436.105 data bersih unik (Baseline SVM vs Fine-Tuned IndoBERT)** melalui notebook `ai/notebooks/SENTRA_3Datasets_436K_Pipeline.ipynb`.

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
          ├── 2. Pipeline Preprocessing NLP Indonesia 2 Jalur (ai/preprocessing.py)
          │      • Rule-Based Neutral Inquiry Filter (harga/stok/jam buka → Neutral 1.0)
          │      • Jalur IndoBERT (cleaning ringan, pertahankan struktur & tanda baca)
          │      • Jalur SVM (lowercasing, kamus slang Indonesia, proteksi kata negasi)
          │
          ├── 3. Klasifikasi Sentimen (3 Pilihan Engine di Dashboard + Graceful Fallback)
          │      • Hybrid   → ai/hybrid_classifier.py (SVM Lokal + LLM Verifier untuk teks ambigu/sarkas)
          │      • IndoBERT → ai/inference_indobert.py (Fine-Tuned indobenchmark/indobert-base-p1 436K)
          │      • SVM      → ai/inference.py (TF-IDF FeatureUnion + LinearSVC 436K)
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

## 2. Dataset Pelatihan Multi-Domain (3 Korpus · 436K) & Pipeline NLP 2 Jalur

Kedua model produksi SENTRA dilatih menggunakan gabungan **3 korpus publik terverifikasi Bahasa Indonesia lintas domain** melalui `ai/notebooks/SENTRA_3Datasets_436K_Pipeline.ipynb`:

### 2.1 Komposisi 3 Korpus Sumber (`696.025` Mentah → `436.105` Bersih Unik)

| Sumber Korpus | Domain & Referensi | Baris Mentah | Distribusi Mentah (Neg / Neu / Pos) |
|---|---|---:|---|
| **1. IGAR** | Ulasan 6 aplikasi layanan publik RI (Mendeley Data DOI: `10.17632/7zryc6k76z.3`) | **617.722** | `246.898` / `34.375` / `336.449` |
| **2. Tokopedia 2025** | Ulasan produk marketplace UMKM Indonesia (Kaggle / `arXiv:2605.03439`) | **65.543** | `798` / `802` / `63.943` (~97,5% Positif) |
| **3. SmSA — IndoNLU** | Benchmark sentimen multi-platform teranotasi linguis (`IndoNLP/indonlu`) | **12.760** | `4.034` / `1.367` / `7.359` |
| **Total Mentah Gabungan** | **3 Domain (Layanan Publik + E-Commerce UMKM + Multi-Platform)** | **696.025** | `26` missing text · `252.232` duplikat eksak |
| **Dataset Bersih Final** | **`sentra_3datasets_cleaned_full.csv`** (0 missing, 0 duplikat, 0 konflik label) | **436.105** | **Neg `218.535` (50,1%) · Pos `189.672` (43,5%) · Neu `27.898` (6,4%)** |

### 2.2 Skema Pembagian Data & Penanganan Class Imbalance
- **Stratified Split (80 / 10 / 10):**
  - **Train (80%):** **`348.884` baris** (`174.828` Negative · `22.318` Neutral · `151.738` Positive).
  - **Validation (10%):** **`43.610` baris** (untuk pemantauan epoch & pemilihan checkpoint terbaik).
  - **Test (10%):** **`43.611` baris** (`21.854` Negative · `2.790` Neutral · `18.967` Positive — tidak pernah dilihat model saat training).
- **Statistik Panjang Kata Mentah:** Median `4` kata · Persentil ke-95 `33` kata · Maks `7.932` kata (menjadi dasar pemilihan `MAX_LENGTH = 96` token untuk IndoBERT).
- **Square-Root Dampened Class Weights:** `[Negative: 0,6157 · Neutral: 1,7233 · Positive: 0,6609]` untuk menjaga performa kelas minoritas `Neutral` (`6,4%`) tanpa merusak presisi `Negative` dan `Positive`.

### 2.3 Pipeline Cleaning & Preprocessing NLP Dua Jalur (`ai/preprocessing.py`)
1. **Rule-Based Customer Inquiry Filter (`is_neutral_inquiry`):** Pertanyaan operasional murni (*berapa, stok, jam buka, ongkir, pricelist*) tanpa kata krisis langsung dikunci `Neutral` (`confidence = 1.0`).
2. **Jalur IndoBERT (`text` — Cleaning Ringan):** Menghapus mojibake/karakter kontrol, URL, dan mention (`@user`), melepas `#` pada hashtag, dan meredam pemanjangan huruf (`jeleeeeek` → `jeleek`) sambil **mempertahankan struktur kalimat & tanda baca** untuk mekanisme *self-attention*.
3. **Jalur SVM (`text_svm` — Cleaning Lanjutan):** *Lowercasing*, hapus angka/simbol non-sentimen, dan **normalisasi slang Indonesia** (`gak/ga/gk/nggak` → `tidak`, `bgt` → `sangat`, `lemot/lelet` → `lambat`, `eror` → `error`).
4. **Konversi Emoji & Proteksi Kata Negasi:** Emoji dipetakan ke `EMOJI_POS`/`EMOJI_NEG`; kata negasi (`tidak`, `bukan`, `belum`, `kurang`, `jangan`) dijaga agar frasa seperti *"tidak bagus"* tidak berbalik makna.
5. **Resolusi Konflik & Deduplikasi Anti-Data Leakage:** Teks identik yang memiliki label berbeda lintas dataset dibuang (`label_nunique > 1`), diikuti deduplikasi menyeluruh **sebelum** pemisahan 80/10/10.

---

## 3. Perbandingan Lengkap 2 Model Terlatih (436K Multi-Domain: SVM vs IndoBERT)

Kedua model dilatih pada **`348.884` data latih** dan dievaluasi secara *head-to-head* pada **`43.611` data uji yang identik**, lalu disimpan ke `ai/models/`.

### 3.1 Jenis Klasifikasi, Kelas Target, & Tipe Pembelajaran (*Supervised* vs *Unsupervised*)

> **Ringkas untuk Tanya-Jawab:** SENTRA **tidak menggunakan *Unsupervised Learning*** (seperti K-Means/LDA) untuk klasifikasi sentimen. Kedua model utama yang dilatih (SVM & IndoBERT) adalah ***Supervised Learning*** untuk tugas ***Multi-Class Text Classification* (3 kelas)** karena dilatih menggunakan pasangan teks dan label sentimen (`Negative`, `Neutral`, `Positive`).

| Model / Komponen | Tipe Pembelajaran | Jenis Klasifikasi | Jumlah & Nama Kelas Target | Keterangan Penting |
|---|---|---|---|---|
| **Model 1: SVM (`LinearSVC`)** | **Supervised Learning** | *Multi-Class Classification* (*One-vs-Rest*) | **3 kelas:** `Negative (0)`, `Neutral (1)`, `Positive (2)` | Dilatih langsung dari `348.884` ulasan berlabel (`TF-IDF` + `LinearSVC`). |
| **Model 2: IndoBERT (`indobert-base-p1`)** | **Supervised Learning** *(via Fine-Tuning)* | *Multi-Class Classification* (*Softmax 3-class*) | **3 kelas:** `Negative (0)`, `Neutral (1)`, `Positive (2)` | Bobot dasarnya awalnya dilatih *Self-Supervised* (MLM oleh IndoBenchmark), lalu di-**fine-tune secara Supervised** di SENTRA pada `348.884` data berlabel. |
| **Engine 3: Hybrid (`SVM + LLM`, Default)** | **Hybrid** *(Supervised + Pre-Trained LLM Zero/Few-Shot)* | *Multi-Class Classification* | **3 kelas:** `Negative`, `Neutral`, `Positive` | Lapisan 1 = SVM (*Supervised*). Lapisan 2 = LLM Verifier (*prompt-based*, tanpa training ulang bobot) khusus komentar ambigu/kontras. |
| **Inquiry Filter & 8 Klaster Isu** (`is_neutral_inquiry`, `detect_issue_label`) | **Non-ML / Rule-Based** *(Deterministik)* | *Binary Filter* (1 kelas netral) & *Keyword Mapping* (8 kategori) | Filter: `Neutral` · Klaster: 8 kategori akar masalah | **Bukan** *Supervised* maupun *Unsupervised* — murni pencocokan aturan/kata kunci di backend tanpa proses training. |

*Catatan pemetaan ID label standar (`LABEL2ID` di `ai/models/indobert/training_metadata.json` & notebook 436K):*
- `0` → **`Negative`** (keluhan, kekecewaan, laporan error, sarkasme negatif)
- `1` → **`Neutral`** (netral, informatif, atau ulasan bintang 3 campuran)
- `2` → **`Positive`** (pujian, kepuasan, rekomendasi positif)

---

### 3.2 Perbandingan Atribut Teknis, Arsitektur & Hyperparameter

| Atribut / Parameter | Model 1: Baseline SVM (`LinearSVC`) | Model 2: Fine-Tuned IndoBERT (`indobert-base-p1`) |
|---|---|---|
| **Tipe Pembelajaran** | **Supervised Learning** | **Supervised Learning** *(Fine-Tuning dari Self-Supervised Pre-Trained)* |
| **Jenis Klasifikasi & Kelas** | *Multi-Class* (`One-vs-Rest`) · 3 kelas (`0:Neg, 1:Neu, 2:Pos`) | *Multi-Class* (`Softmax`) · 3 kelas (`0:Neg, 1:Neu, 2:Pos`) |
| **Paradigma Model** | Classical Machine Learning (Linear Support Vector Machine) | Deep Learning Pre-Trained Transformer (BERT Bahasa Indonesia) |
| **Arsitektur Inti** | `FeatureUnion` (TF-IDF) + `LinearSVC` | 12 Hidden Layers · 12 Attention Heads · `hidden_size=768` · GELU · `vocab_size=50.000` |
| **Representasi Fitur / Input** | Word N-Gram `(1, 3)` (60rb) + Char `char_wb` `(3, 5)` (40rb) | Subword WordPiece Tokenization (`max_length = 96`) + **Dynamic Padding** |
| **Dimensi Fitur / Parameter** | **100.000 fitur TF-IDF** (`coef_shape: 3 × 100.000`) | **~124,4 Juta parameter** (`BertForSequenceClassification`, 3 label) |
| **Hyperparameter Utama** | `C = 1.0`, `class_weight = 'balanced'`, `sublinear_tf = True` | `eff. batch_size = 64` (`32 × grad_accum 2`), `lr = 3e-5`, `epochs = 2`, `bf16 = True`, `WeightedTrainer` (`[0.6157, 1.7233, 0.6609]`) |
| **Hardware Pelatihan** | CPU (cepat pada 348K baris) | **NVIDIA GeForce RTX 4070 GPU** (`8 GB VRAM`, `bf16`, `PyTorch 2.14.1+cu130`) |
| **Ukuran Artefak Model** | **6,35 MB total** (`svm_model.joblib` 2,40 MB + `tfidf_vectorizer.joblib` 3,94 MB + `label_encoder.joblib` 423 B) | **498,8 MB total** (`model.safetensors` 497,8 MB + tokenizer & config ~1 MB) |
| **Kecepatan Inferensi** | **Sangat Cepat (1–2 ms/teks di CPU)** | Sedang (~30–80 ms/teks di CPU; <10 ms di GPU) |
| **Biaya Operasional / API** | **Rp0** (100% lokal, RAM ringan) | **Rp0** (lokal, membutuhkan RAM/GPU lebih besar) |
| **Pemahaman Konteks & Negasi** | Terbatas pada pola n-gram leksikal & sub-kata | **Tinggi** (self-attention bidirectional menangkap konteks lintas domain) |
| **Peran di Produksi SENTRA** | Lapisan cepat pertama di **Hybrid Engine** & fallback ringan tanpa GPU | Pilihan **Deep Learning Engine** dengan akurasi & recall krisis tertinggi |

---

### 3.3 Perbandingan Performa Head-to-Head pada 43.611 Data Uji Identik (`N = 43.611`)

Sumber: output aktual Cell 12 & Cell 16 `ai/notebooks/SENTRA_3Datasets_436K_Pipeline.ipynb`.

| Metrik Evaluasi | Model 1: Baseline SVM (`436K`) | Model 2: Fine-Tuned IndoBERT (`436K`) | Peningkatan (IndoBERT vs SVM) |
|---|---:|---:|---:|
| **Test Accuracy** | **82,47%** (`0,8247`) | **85,91%** (`0,8591`) | **+3,44%** |
| **Test Weighted-F1** | **83,13%** (`0,8313`) | **86,07%** (`0,8607`) | **+2,94%** |
| **Test Macro-F1** | **66,31%** (`0,6631`) | **70,31%** (`0,7031`) | **+4,00%** |
| **Negative** (`n = 21.854` · 50,1%) — P / R / F1 | `0,8604` / `0,8655` / **`0,8629`** | `0,8749` / **`0,9101`** / **`0,8921`** | **+0,0292 F1 (+4,46% Recall)** |
| **Neutral** (`n = 2.790` · 6,4%) — P / R / F1 | `0,2155` / `0,2849` / **`0,2454`** | `0,3012` / `0,3237` / **`0,3120`** | **+0,0666 F1 (+8,57% Precision)** |
| **Positive** (`n = 18.967` · 43,5%) — P / R / F1 | `0,9063` / `0,8572` / **`0,8811`** | **`0,9327`** / `0,8792` / **`0,9051`** | **+0,0240 F1 (+2,64% Precision)** |

#### Analisis Kritis Hasil Perbandingan
1. **Keunggulan Konsisten IndoBERT & Generalisasi Lintas Domain:** Pada `43.611` data uji identik, **IndoBERT mengungguli SVM di seluruh metrik global maupun ketiga kelas sentimen**, meraih **Accuracy 85,91%**, **Weighted-F1 86,07%**, **Macro-F1 70,31%**, dan **Negative Recall 91,01%** (menangkap 9 dari 10 keluhan negatif). Bahkan pada evaluasi per domain (Cell 17), IndoBERT mencapai **93,4%** pada korpus **SmSA IndoNLU** dan **97,2%** pada korpus **Tokopedia 2025**.
2. **Keunggulan Efisiensi SVM:** Meski akurasinya lebih rendah `3,44%`, **SVM berukuran 78× lebih ringan** (`6,35 MB` vs `498,8 MB`) dan berjalan **1–2 ms di CPU** tanpa GPU — menjadikannya lapisan cepat ideal pada **Hybrid Engine** sekaligus *graceful fallback*.
3. **Mengapa Tetap Menggunakan Arsitektur Berlapis (Hybrid Engine):** Kelas `Neutral` pada data dunia nyata hanya `6,4%` (`F1 = 0,3120`) dan sering berupa pertanyaan operasional atau kalimat kontras/sarkasme. Oleh karena itu, SENTRA menggabungkan **Rule-Based Neutral Inquiry Filter** + **SVM/IndoBERT** + **LLM Verifier** untuk kasus ambigu/sarkas.

---

## 4. Analitik Bisnis, Skoring, & Alerting

- **8 Klaster Akar Masalah (`detect_issue_label` di `ai/api.py`):** `Delivery & Wait Time`, `Service & CS`, `Product Quality`, `Pricing Complaints`, `Refund & Trust`, `Packaging`, `Technical & App`, dan `Customer Complaint`.
- **Business Health Score (0–100):**
  `Health Score = clamp[0, 100]( round( (positive_ratio × 100) + (neutral_ratio × 65) − (negative_ratio × 80) ) )`
- **Matriks Alert Level Global:** `Low` (`< 15%` negatif), `Medium` (`15–24%`), `High` (`25–39%`), `Critical` (`≥ 40%`).
- **AI PR Consultant (`ai/pr_consultant.py`):** Menghasilkan *Executive Summary*, Strategi Mitigasi 4 bagian (Action Plan 24 jam & 7 hari), serta 4 pilihan nada balasan (`empathetic`, `formal`, `friendly`, `apologetic`) dengan aturan *strict JSON grounding* (anti-halusinasi).

---

## 5. Peta Lengkap Folder & File Proyek

### A. Root Project (`/`)
| File | Fungsi |
|---|---|
| `app/`, `components/`, `lib/`, `types/` | Aplikasi Frontend Next.js 15 (Landing `/`, Setup 2 langkah `/setup`, Dashboard 6 tab `/dashboard`, & BFF Proxy `/api/sentiment/*`). |
| `ai/` | Backend Python FastAPI v2.5.0, scraper paralel, pipeline NLP 2 jalur, model ML/DL 436K, database SQLite, & notebook pelatihan. |
| `DOKUMENTASI_STRUKTUR_SENTRA.md` & `.pdf` | Dokumen utama ini (versi Markdown & PDF) — arsitektur, peta file, & perbandingan lengkap 2 model 436K. |
| `Laporan_Big_Data_Analytics_SENTRA.pdf` | Laporan teknis akhir mata kuliah Big Data Analytics. |
| `SENTRA_Pitch_Deck.pptx` | Pitch Deck 10 slide untuk stakeholder (memenuhi ketentuan 8–10 slide: *Problem, Approach, Insight, Recommendation*). |
| `SENTRA Demo.mp4` | Video demonstrasi aplikasi SENTRA. |
| `package.json`, `tailwind.config.ts`, `tsconfig.json` | Konfigurasi dependensi frontend, tema Crimson `#B10100`, dan TypeScript. |

### B. Modul AI, Notebook & Artefak Model (`ai/`)
| File / Folder | Fungsi |
|---|---|
| `ai/api.py` | Server FastAPI utama (port `8080`/`8000`) untuk seluruh endpoint `/analyze`, `/predict_sentiment`, `/predict_batch`, `/pr_recommendation`, `/history`, `/alerts`, `/config/instagram`, `/health`. |
| `ai/scraper.py` | *Multi-Platform Parallel Scraper* (`ThreadPoolExecutor`) untuk YouTube, Google Maps, Instagram (cookie auth + rate limiter), dan X. |
| `ai/preprocessing.py` | Pipeline pembersihan teks Bahasa Indonesia 2 jalur & `is_neutral_inquiry()`. |
| `ai/inference.py` | Predictor lokal **Model 1: TF-IDF + LinearSVC (436K)**. |
| `ai/inference_indobert.py` | Predictor **Model 2: Fine-Tuned IndoBERT (436K)**. |
| `ai/hybrid_classifier.py` | **Hybrid Engine (Default):** menggabungkan SVM lokal + detektor ambiguitas + batch verifier LLM. |
| `ai/pr_consultant.py`, `ai/assistant.py`, `ai/pulse_engine.py` | Modul Generative AI untuk ringkasan eksekutif, strategi PR 4 bagian, asisten bisnis, & action plan *Before vs After*. |
| `ai/database.py` & `ai/storage/sentra.db` | Layer persistensi SQLite (12 tabel operasional: `analysis_runs`, `run_snapshots`, `crisis_events`, `action_plans`, `alert_settings`, `alert_logs`, dll.). |
| `ai/alerter.py` | Engine notifikasi otomatis ke Webhook (WhatsApp/Slack/Discord/n8n) & SMTP Email. |
| `ai/notebooks/SENTRA_3Datasets_436K_Pipeline.ipynb` | **Notebook pelatihan utama** (3 Korpus: IGAR + Tokopedia 2025 + SmSA IndoNLU, EDA, Cleaning 2 Jalur, Split 80/10/10, SVM vs IndoBERT 436K, & Evaluasi). |
| `ai/models/svm_model.joblib`, `tfidf_vectorizer.joblib`, `label_encoder.joblib` | Artefak produksi **Model 1 (SVM 436K, 100.000 fitur TF-IDF, 6,35 MB)**. |
| `ai/models/indobert/model.safetensors`, `config.json`, `training_metadata.json` | Artefak produksi **Model 2 (IndoBERT 436K, Akurasi 85,91%, Negative Recall 91,0%, 498 MB)**. |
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

1. **Mengapa menggabungkan 3 dataset (IGAR + Tokopedia 2025 + SmSA IndoNLU)?**
   - Tokopedia 2025 sangat condong ke ulasan positif (~97,5%), sedangkan IGAR dominan keluhan layanan publik. Menggabungkan ketiganya dengan SmSA (teranotasi linguis) menghasilkan `436.105` baris bersih yang seimbang lintas domain (`50,1%` Neg · `43,5%` Pos · `6,4%` Neu) sehingga model mampu bekerja untuk instansi pemerintah, UMKM e-commerce, maupun media sosial umum — menaikkan akurasi IndoBERT menjadi **85,91%** (**97,2%** di Tokopedia & **93,4%** di SmSA).
2. **Apakah seluruh 436.105 data dipakai untuk training?**
   - Seluruh `436.105` baris bersih unik masuk ke pipeline tanpa *sampling* acak, lalu dibagi secara *stratified* **80/10/10**: `348.884` untuk *Train*, `43.610` untuk *Validation*, dan `43.611` untuk *Test* (murni ujian akhir tanpa *data leakage*).
3. **Mengapa melatih 2 model (SVM & IndoBERT) lalu membuat Hybrid Engine?**
   - Pada `43.611` data uji identik, **IndoBERT unggul +3,44% Accuracy** (`85,91%` vs `82,47%`) dan **+4,00% Macro-F1** (`70,31%` vs `66,31%`). Namun **SVM 78× lebih ringan** (`6,35 MB` vs `498,8 MB`) dan berjalan **1–2 ms di CPU**. Hybrid Engine memadukan keduanya dengan LLM Verifier agar cepat, hemat biaya, sekaligus akurat pada kasus ambigu & sarkasme.
4. **Bagaimana keamanan scraping agar tidak diblokir platform?**
   - `ai/scraper.py` menerapkan *anti-bot rate limiter* (jeda acak 2,5–5,5 detik, batas request per menit, kuota komentar per sesi) dan mencatat status audit (`ok`, `empty`, `error`) tanpa pernah menyisipkan data fiktif.
