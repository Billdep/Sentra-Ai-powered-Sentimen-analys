# Dokumentasi Lengkap Struktur Folder, File, dan Cara Kerja SENTRA

Dokumen ini merupakan panduan terpusat untuk mempelajari seluruh struktur folder, fungsi setiap file, alur data *real-time*, hasil audit pembersihan repositori, serta status pengujian engine AI dan scraper **SENTRA (AI-Powered Sentiment Analysis & Crisis Detection)**.

---

## 1. Gambaran Umum Arsitektur

SENTRA terdiri dari **2 lapisan utama**:

1. **Frontend & API Proxy (Next.js 15 + React + TypeScript + Tailwind CSS)** — folder `app/`, `components/`, `lib/`, `types/`.
2. **Backend AI & Real-Time Scraper (Python FastAPI)** — folder `ai/`.

### Alur Data Real-Time (End-to-End)

```text
[User di Browser (/setup & /dashboard)]
          │
          ▼  POST /api/sentiment/analyze
[Next.js API Proxy (app/api/sentiment/analyze/route.ts)]
          │
          ▼  POST http://localhost:8000/analyze
[FastAPI Backend (ai/api.py)]
          ├── 1. Scraping Paralel (ai/scraper.py)
          │      • YouTube      → youtube-comment-downloader / yt-dlp
          │      • Google Maps  → Playwright / Maps review parser
          │      • Instagram    → Authenticated session (sessionid + csrftoken) + anti-bot rate limiter
          │      • X (Twitter)  → Public syndication / scraper
          │
          ├── 2. Preprocessing Teks Indonesia (ai/preprocessing.py)
          │      • Normalisasi slang/singkatan, emoji, tanda baca, stopword (menjaga kata negasi)
          │      • Rule-based Inquiry Filter (pertanyaan harga/stok/jam buka → Neutral)
          │
          ├── 3. Klasifikasi Sentimen (pilihan engine di Dashboard)
          │      • Hybrid   → ai/hybrid_classifier.py (Local SVM/Lexicon + LLM Verifier untuk teks ambigu)
          │      • IndoBERT → ai/inference_indobert.py (Transformer Bahasa Indonesia)
          │      • SVM      → ai/inference.py (TF-IDF + LinearSVC lokal)
          │
          ├── 4. Ringkasan AI & Strategi PR (ai/pr_consultant.py)
          │      • Cluster isu krisis, severity, alert level, draf tanggapan resmi
          │
          └── 5. Persistensi & Alerting Otomatis
                 • SQLite (ai/database.py → ai/storage/sentra.db)
                 • Notifikasi Webhook / WhatsApp Gateway / SMTP Email (ai/alerter.py)
```

---

## 2. Hasil Audit & Pembersihan File Tidak Terpakai

File dan folder berikut sebelumnya merupakan sisa template v0/shadcn atau draft *workflow* mobile yang tidak digunakan oleh aplikasi SENTRA, sehingga telah **dihapus** agar struktur project bersih saat dicek dosen:

| Kategori | File / Folder yang Dihapus | Alasan |
|---|---|---|
| Dokumen draft / tidak relevan | `BACKEND_MOBILE_BRIEF.md`, `PRD_SENTRA_PULSE_MOBILE.md`, `PROPOSAL_OBJECTIVE_METHOD.md`, `PROPOSAL_SENTRA_FULL.md`, `SOLUSI_ERROR_API.md` | Draft mobile/proposal lama, bukan bagian dari aplikasi web aktif |
| Duplikat lockfile & cache | `pnpm-lock.yaml`, `tsconfig.tsbuildinfo` | Project memakai `npm` (`package-lock.json`); `tsbuildinfo` adalah cache otomatis |
| Folder frontend tidak terpakai | `styles/`, `public/` (5 file placeholder), `hooks/` (4 file), `data/` (root) | Tidak ada satupun file yang meng-import folder tersebut |
| Komponen theme tidak terpakai | `components/theme-provider.tsx`, `theme-switcher.tsx`, `theme-toggle.tsx` | `app/layout.tsx` langsung memakai `ThemeProvider` dari `next-themes` |
| Komponen UI template | 53 file tidak terpakai di `components/ui/` | Hanya 4 primitif UI yang benar-benar dipakai (`button`, `input`, `label`, `textarea`) |
| Script contoh AI | `ai/client_example.py` | Hanya contoh snippet, tidak dipakai sistem |

---

## 3. Status Pengujian Real-Time (Engine & Scraper)

Hasil verifikasi langsung terhadap modul backend di `ai/venv`:

| Komponen | Status | Catatan & Tindakan yang Perlu Diperhatikan |
|---|---|---|
| **YouTube Scraper** | **Berfungsi** | Berhasil menarik komentar nyata + URL asli via `scrape_comments_with_status`. |
| **Google Maps Scraper** | **Berfungsi** | Berhasil menarik ulasan nyata Google Maps (bahasa Indonesia). |
| **Instagram Scraper** | **Berfungsi (Auth aktif)** | `INSTAGRAM_SESSION_ID` & `INSTAGRAM_CSRF_TOKEN` terbaca dan berhasil mengakses postingan. Gunakan link postingan publik yang memiliki komentar (`https://www.instagram.com/p/<SHORTCODE>/`). |
| **Hybrid Engine (SVM + LLM)** | **Fallback aktif (Perlu update API Key)** | Klien LLM siap, namun `LLM_API_KEY` di `ai/.env` saat ini mengembalikan `401 - Invalid API key`. Otomatis fallback ke klasifikasi lokal sehingga tidak crash. **Ganti `LLM_API_KEY` dengan key valid (OpenRouter / Vikey / OpenAI) sebelum demo.** |
| **IndoBERT Engine** | **Fallback ke Hybrid** | `ai/venv` saat ini memakai Python 3.15 tanpa paket `torch` & `transformers`, serta bobot `ai/models/indobert/model.safetensors` belum ada di lokal (baru ada `config.json` & tokenizer). Ketika dipilih di dashboard, sistem aman melakukan fallback ke `hybrid`. Untuk menjalankan IndoBERT secara penuh: gunakan Python 3.11/3.12, install `torch` dan `transformers` (otomatis unduh fallback Hugging Face `mdhugol/indonesia-bert-sentiment-classification` atau hasil `python train_indobert.py`). |

---

## 4. Peta Lengkap Folder & File Beserta Fungsinya

### A. Root Project (`/`)

| File | Fungsi |
|---|---|
| `.env` | Variabel lingkungan Next.js (URL backend AI `SENTRA_AI_API_URL`, dll.). Tidak di-commit ke Git publik. |
| `.env.example` | Contoh template variabel lingkungan agar mudah dikonfigurasi ulang. |
| `.eslintrc.json` | Konfigurasi ESLint untuk pengecekan kualitas kode Next.js/TypeScript. |
| `.gitignore` | Daftar file/folder yang diabaikan Git (`node_modules`, `.next`, `venv`, `.env`, dll.). |
| `components.json` | Konfigurasi CLI shadcn/ui (path alias komponen dan Tailwind). |
| `next.config.mjs` | Konfigurasi Next.js (seperti pengaturan `images.unoptimized`). |
| `next-env.d.ts` | Deklarasi tipe TypeScript bawaan Next.js. |
| `package.json` | Daftar dependensi frontend (`next`, `react`, `recharts`, `lucide-react`, `tailwindcss`, dll.) dan script (`dev`, `build`, `lint`). |
| `package-lock.json` | Lockfile versi eksak paket npm. |
| `postcss.config.mjs` | Konfigurasi PostCSS untuk memproses Tailwind CSS. |
| `tailwind.config.ts` | Konfigurasi tema Tailwind CSS (palet warna `brand` Crimson `#B10100`, font Geist, animasi). |
| `tsconfig.json` | Konfigurasi compiler TypeScript dan path alias `@/*`. |
| `README.md` | Dokumentasi ringkas pengenalan dan panduan instalasi project. |
| `DOKUMENTASI_STRUKTUR_SENTRA.md` | Dokumen ini — panduan lengkap seluruh folder, file, arsitektur, dan fungsi. |
| `Laporan_Big_Data_Analytics_SENTRA.pdf` | Laporan akhir Big Data Analytics SENTRA. |
| `SENTRA Demo.mp4` | Video demo aplikasi SENTRA. |

---

### B. Frontend Pages & API Routes (`app/`)

| File | Fungsi |
|---|---|
| `app/layout.tsx` | Root layout Next.js: memuat font `GeistSans` & `GeistMono`, metadata SEO, dan `ThemeProvider`. |
| `app/globals.css` | Design tokens CSS, base Tailwind, styling `.select-base`, `.panel`, `.pill`, scrollbar, dan aturan print PDF. |
| `app/page.tsx` | **Landing Page** SENTRA (Hero command-center preview, About, Problems, Features, How It Works, Audiences, Pricing, CTA, Footer). |
| `app/setup/page.tsx` | **Halaman Onboarding / Setup Brand** (2 langkah: profil brand & koneksi URL platform YouTube, Google Maps, Instagram, X → simpan ke `localStorage` → arahkan ke `/dashboard`). |
| `app/dashboard/page.tsx` | **Halaman Utama Dashboard** dengan 6 tab: *Overview*, *Spike Monitor*, *Sentiment Trends & Comments Explorer*, *Alert History & Scraping Audit*, *Crisis Reports*, dan *Settings* (Engine, Alerting, Instagram Session, Profil Brand). |
| `app/api/sentiment/route.ts` | Proxy API `POST /api/sentiment` → meneruskan prediksi sentimen 1 teks ke FastAPI `/predict_sentiment`. |
| `app/api/sentiment/batch/route.ts` | Proxy API `POST /api/sentiment/batch` → meneruskan prediksi banyak teks sekaligus ke FastAPI `/predict_batch`. |
| `app/api/sentiment/analyze/route.ts` | Proxy API `POST /api/sentiment/analyze` → endpoint utama analisis real-time (scrape + klasifikasi + AI summary + simpan SQLite). |
| `app/api/sentiment/history/route.ts` | Proxy API `GET/PATCH /api/sentiment/history` → mengambil riwayat sesi analisis & memperbarui status resolusi krisis di SQLite. |
| `app/api/sentiment/alerts/route.ts` | Proxy API `GET/PUT/POST /api/sentiment/alerts` → membaca/menyimpan pengaturan alert threshold & mengirim *test alert*. |
| `app/api/sentiment/instagram-config/route.ts` | Proxy API `GET/POST /api/sentiment/instagram-config` → membaca status & menyimpan `sessionid`, `csrftoken`, serta rate limiter Instagram ke `ai/.env`. |
| `app/api/sentiment/pr/route.ts` | Proxy API `POST /api/sentiment/pr` → menghasilkan rekomendasi strategi PR mendalam melalui FastAPI `/pr_recommendation`. |

---

### C. Komponen Frontend (`components/`, `lib/`, `types/`)

| File | Fungsi |
|---|---|
| `components/brand/logo.tsx` | Komponen logomark SVG `SentraMark` dan wordmark `SentraLogo`. |
| `components/brand/platform-icon.tsx` | Pemetaan ikon vektor & warna badge konsisten untuk YouTube, Instagram, X, Google Maps, TikTok, Shopee, Tokopedia. |
| `components/dashboard/index.ts` | Barrel export untuk komponen-komponen utama dashboard. |
| `components/dashboard/primitives.tsx` | Primitif UI bersama (`PageHeader`, `Panel`, `StatCard`, `EmptyState`, `Notice`, `Pill`, `DataTable`, serta helper warna severity/status/sentimen). |
| `components/dashboard/SentraSentimentDistribution.tsx` | KPI cards (Total Mentions, Positive, Negative, Alert Level), *interactive donut chart* SVG dengan filter per platform, dan *Active Crisis Feed* terintegrasi. |
| `components/dashboard/SentraAiSummary.tsx` | Panel *AI Executive Summary*: menampilkan ringkasan analisis markdown, draf tanggapan yang bisa diedit/disalin, tombol export `.TXT`, dan tombol *PR Strategy*. |
| `components/dashboard/SentraCrisisHistory.tsx` | Tabel riwayat klaster krisis dengan filter severity, dropdown ubah status (`Monitoring` / `In Progress` / `Resolved`), serta export CSV & cetak PDF. |
| `components/dashboard/SentraActiveCrisisFeed.tsx` | Daftar komentar negatif prioritas beserta severity badge, platform, waktu relatif, dan tautan ke sumber asli. |
| `components/ui/button.tsx` | Primitif tombol (variant `default`, `outline`, `ghost`, dll.). |
| `components/ui/input.tsx` | Primitif input teks. |
| `components/ui/label.tsx` | Primitif label form. |
| `components/ui/textarea.tsx` | Primitif input teks multi-baris. |
| `lib/utils.ts` | Utility `cn()` (`clsx` + `tailwind-merge`) untuk menggabungkan class Tailwind secara aman. |
| `types/sentra.ts` | Definisi kontrak tipe TypeScript untuk seluruh respons API SENTRA (`SentraApiResponse`, `SentraEngine`, `SentraCrisisItem`, `SentraAnalysisRun`, `SentraAlertConfig`, dll.). |

---

### D. Backend AI & Scraper (`ai/`)

#### 1. Core API & Engine (`ai/*.py`)

| File | Fungsi |
|---|---|
| `ai/.env` | Konfigurasi rahasia backend (`LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `INSTAGRAM_SESSION_ID`, `INSTAGRAM_CSRF_TOKEN`, rate limit). |
| `ai/requirements.txt` | Daftar dependensi Python backend (`fastapi`, `uvicorn`, `scikit-learn`, `openai`, `playwright`, `youtube-comment-downloader`, `Sastrawi`, dll.). |
| `ai/README.md` | Dokumentasi teknis internal modul Python AI. |
| `ai/config.py` | Konfigurasi path dataset, path model SVM/TF-IDF, parameter n-gram, dan standarisasi label (`Negative`, `Neutral`, `Positive`). |
| `ai/api.py` | **Server FastAPI utama** (port `8000`): menyediakan seluruh endpoint REST (`/analyze`, `/predict_sentiment`, `/predict_batch`, `/pr_recommendation`, `/history/*`, `/alerts/*`, `/config/instagram`, `/health`, serta endpoint pendukung `/pulse/*`, `/assistant/*`, `/brands`). |
| `ai/scraper.py` | **Multi-Platform Real-Time Scraper**: menarik komentar nyata secara paralel (`ThreadPoolExecutor`) dari YouTube, Google Maps, Instagram (dengan autentikasi cookie & anti-bot rate limiter), dan X (Twitter). |
| `ai/preprocessing.py` | Pipeline pembersihan teks Bahasa Indonesia: normalisasi slang/gaul, penghapusan URL/mention, stopword removal (tetap menjaga kata negasi seperti *tidak/bukan/jangan*), serta `is_neutral_inquiry()` untuk mendeteksi pertanyaan netral (harga, stok, jam buka). |
| `ai/inference.py` | Predictor lokal berbasis **TF-IDF + LinearSVC** (`.joblib`), dilengkapi fallback lexicon jika model `.joblib` belum dilatih. |
| `ai/hybrid_classifier.py` | **Hybrid Sentiment Engine**: menggabungkan prediksi lokal cepat + detektor ambiguitas (confidence rendah, margin tipis, atau ada kata kontras seperti *tapi/padahal*) → teks ambigu diverifikasi secara batch lewat **LLM**. |
| `ai/inference_indobert.py` | **IndoBERT Predictor**: memuat model transformer IndoBERT lokal (`ai/models/indobert/`) atau fallback model publik Hugging Face (`mdhugol/indonesia-bert-sentiment-classification`) jika `torch` & `transformers` tersedia. |
| `ai/pr_consultant.py` | Menghasilkan ringkasan eksekutif AI, draf tanggapan resmi, dan strategi PR mendalam (berbasis LLM dengan fallback rule-based) sesuai konteks industri, positioning, dan nilai brand. |
| `ai/database.py` | Layer persistensi **SQLite** (`ai/storage/sentra.db`): menyimpan riwayat sesi analisis (`analysis_runs`), klaster krisis (`crises`), konfigurasi & log alert (`alert_settings`, `alert_logs`), serta data brand/assistant. |
| `ai/alerter.py` | Engine notifikasi krisis otomatis: mengevaluasi persentase sentimen negatif terhadap threshold lalu mengirim alert ke **Webhook (Discord/Slack/n8n/WhatsApp Gateway)** dan/atau **Email (SMTP)**. |
| `ai/assistant.py` | Modul asisten percakapan AI & generator balasan komentar pelanggan (diimpor oleh endpoint `/assistant/*` di `ai/api.py`). |
| `ai/pulse_engine.py` | Engine agregasi insight & action plan (diimpor oleh endpoint `/pulse/*` dan `/action-plans/*` di `ai/api.py`). |
| `ai/train.py` | Script utama untuk melatih model klasik **TF-IDF (word + char n-gram) + LinearSVC** dan menyimpannya ke `ai/models/*.joblib`. |
| `ai/train_indobert.py` | Script fine-tuning **IndoBERT** (`indobenchmark/indobert-base-p1`) pada dataset SENTRA. |
| `ai/dataset_provenance.csv` | Catatan asal-usul (provenance) sumber dataset yang digunakan saat pelatihan model. |

#### 2. Subfolder di dalam `ai/`

| Folder / File | Fungsi |
|---|---|
| `ai/models/__init__.py` & `ai/models/comment.py` | Struktur data standar (`Comment`) yang digunakan oleh `ai/scraper.py` untuk menyeragamkan komentar dari berbagai platform. |
| `ai/models/indobert/` | Konfigurasi (`config.json`) dan metadata hasil training (`training_metadata.json`) model IndoBERT. |
| `ai/models/indobert_tokenizer/` | File tokenizer IndoBERT (`vocab.txt`, `tokenizer.json`, `tokenizer_config.json`, `special_tokens_map.json`). |
| `ai/storage/sentra.db` | Database SQLite lokal yang menyimpan seluruh histori analisis, status resolusi krisis, dan log alert. |
| `ai/tests/test_data_pipeline.py` | Unit test otomatis untuk memvalidasi preprocessing dan pipeline data sentimen. |
| `ai/scripts/` | Kumpulan script *offline* persiapan & evaluasi data ML (tidak dijalankan saat runtime server): |
| — `audit_datasets.py` | Mengaudit kualitas, duplikasi, dan distribusi label tiap file dataset mentah. |
| — `clean_datasets.py` & `clean_and_audit_dataset.py` | Membersihkan noise, duplikat, dan inkonsistensi label pada dataset. |
| — `auto_label_unlabelled.py` & `merge_auto_labeled.py` | Membantu pelabelan otomatis data tak berlabel dan menggabungkannya ke dataset latih. |
| — `build_training_dataset.py` | Menyusun dataset final siap latih (balancing 3 kelas). |
| — `generate_customer_inquiry_dataset.py` & `generate_question_dataset.py` | Membuat dataset pertanyaan pelanggan (harga/stok/jam buka) untuk memperkuat kelas *Neutral*. |
| — `validate_dataset.py` | Memvalidasi format kolom dan integritas dataset sebelum training. |
| — `train_linear_svc.py` | Script alternatif eksperimen pelatihan LinearSVC. |
| — `evaluate_model.py` | Mengevaluasi akurasi, precision, recall, F1-score, dan confusion matrix model. |

---

## 5. Cara Menjalankan SENTRA (Untuk Demo)

### Terminal 1 — Backend Python (FastAPI)
```powershell
cd ai
.\venv\Scripts\python.exe api.py
```
Server AI aktif di `http://localhost:8000` (cek status di `http://localhost:8000/health`).

### Terminal 2 — Frontend Web (Next.js)
```powershell
npm run dev
```
Aplikasi web aktif di `http://localhost:3000`.

---

## 6. Poin Penting untuk Persiapan Tanya-Jawab Dosen

1. **Mengapa pakai pendekatan Hybrid (SVM + LLM) dan IndoBERT?**
   - SVM lokal sangat cepat (milidetik, tanpa biaya API) untuk komentar yang jelas; LLM hanya dipanggil untuk komentar ambigu/sarkasme/mixed sentiment agar akurasi tinggi namun biaya & latensi tetap rendah. IndoBERT disediakan sebagai opsi *deep learning* transformer khusus Bahasa Indonesia.
2. **Bagaimana menangani pertanyaan netral seperti *"min harganya berapa?"*?**
   - Menggunakan *Rule-Based Inquiry Filter* (`is_neutral_inquiry` di `ai/preprocessing.py`) sebelum masuk ke model agar pertanyaan pelanggan tidak salah diklasifikasikan sebagai sentimen negatif.
3. **Bagaimana keamanan scraping agar tidak diblokir platform?**
   - `ai/scraper.py` menerapkan *anti-bot rate limiter* (delay acak 2.5–5.5 detik, batas request per menit, batas maksimal 20 komentar/platform per sesi, serta interval auto-refresh minimal 5 menit).
4. **Bagaimana data historis dan tindak lanjut krisis disimpan?**
   - Seluruh sesi analisis, klaster isu, status penanganan (`Monitoring` → `In Progress` → `Resolved`), dan log pengiriman alert tersimpan persisten di SQLite (`ai/storage/sentra.db`) sehingga tren sentimen dapat dipantau antar waktu.
