# Peta Lengkap Backend SENTRA (`ai/`): Fungsi Per File, Koneksi, Workflow, & Status Pemakaian

Dokumen ini memetakan **seluruh 55 file** di dalam folder `ai/` *(di luar `venv/` dan `__pycache__/`)* berdasarkan **audit langsung *import graph* Python (AST)** dan pengecekan rute `app/api/sentiment/*` di Next.js.

---

## 1. Legenda Status File

| Status | Arti | Boleh Dihapus? |
|---|---|---|
| 🟢 **RUNTIME INTI** | Aktif dipakai saat `python api.py` berjalan **dan** terhubung langsung ke Web Dashboard Next.js. | **JANGAN** (server akan error / fitur mati) |
| 🟡 **IMPORTED · OPSIONAL** | Di-import oleh `api.py` (wajib ada agar server tidak *crash* `ImportError`), tetapi endpoint-nya **tidak dipanggil** oleh Web UI saat ini (sisa/ekspansi *SENTRA Pulse Mobile*). | **JANGAN** (kecuali import & rutenya di `api.py` juga dihapus) |
| 🔵 **OFFLINE · AKTIF** | Tidak dipakai saat server berjalan, tetapi dipakai *offline* untuk training 436K, evaluasi, test, atau deliverable notebook dosen. | **Sebaiknya disimpan** (tidak memengaruhi server) |
| ⚪ **TIDAK PENTING / LEGACY** | Tidak dipakai server, sisa eksperimen lama (25K / 30K / 367K), template lama, atau file log sementara. | **Aman diabaikan / dihapus** |

---

## 2. Diagram Koneksi Antar-File Backend (Runtime `python api.py`)

```mermaid
flowchart LR
    Browser["Browser<br/>(/setup & /dashboard)"] --> NextProxy["Next.js BFF Proxy<br/>app/api/sentiment/*"]
    NextProxy -->|"HTTP :8080"| API["ai/api.py<br/>(FastAPI Server · 43 routes)"]

    API --> Scraper["ai/scraper.py"]
    Scraper --> Comment["ai/models/comment.py"]

    API --> Hybrid["ai/hybrid_classifier.py"]
    API --> InfSVM["ai/inference.py"]
    API --> InfBERT["ai/inference_indobert.py"]

    Hybrid --> InfSVM
    Hybrid --> Prep["ai/preprocessing.py"]
    InfSVM --> Prep
    InfSVM --> Config["ai/config.py"]
    InfBERT --> Prep

    InfSVM -.->|"load"| SVMFiles["ai/models/*.joblib<br/>(SVM 436K)"]
    InfBERT -.->|"load"| BERTFiles["ai/models/indobert/<br/>& indobert_tokenizer/"]

    API --> PR["ai/pr_consultant.py"]
    API --> DB["ai/database.py"]
    API --> Alerter["ai/alerter.py"]
    Alerter --> DB
    DB -.->|"read/write"| SQLite[("ai/storage/sentra.db<br/>(12 tabel)")]

    API -.->|"imported, belum dipakai Web"| Pulse["ai/pulse_engine.py"]
    API -.->|"imported, belum dipakai Web"| Assist["ai/assistant.py"]
    Pulse --> Assist
    Pulse --> DB
    Assist --> DB
```

---

## 3. Workflow Backend (`ai/api.py` · Port `8080`)

### A. Saat Server Dinyalakan (`cd ai && .\venv\Scripts\python.exe api.py`)
1. `api.py` memuat variabel lingkungan dari `ai/.env` (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, cookie Instagram, dll.).
2. `database.py` menginisialisasi koneksi ke `ai/storage/sentra.db` dan memastikan 12 tabel sudah tersedia.
3. Engine sentimen dimuat (*lazy/startup*) dengan urutan **graceful fallback**: `IndoBERT` → `Hybrid` → `SVM Lokal`.
4. Server FastAPI aktif di `http://127.0.0.1:8080` (`reload=True`), dokumentasi Swagger otomatis di `/docs`.

### B. Alur Utama Analisis Real-Time (`POST /analyze`)
1. **Browser → Next.js Proxy:** Dashboard mengirim `POST /api/sentiment/analyze` berisi profil brand, daftar URL platform, dan pilihan `engine` (`hybrid` / `indobert` / `svm`).
2. **Next.js Proxy → FastAPI:** `app/api/sentiment/analyze/route.ts` meneruskan payload ke `POST http://127.0.0.1:8080/analyze`.
3. **Parallel Scraping (`scraper.py`):** `ThreadPoolExecutor` menarik komentar asli secara bersamaan dari YouTube, Google Maps, Instagram (dengan anti-bot rate limiter), dan X. Format distandarkan menggunakan `models/comment.py`. Status per platform dicatat (`ok`, `empty`, `error`, `unsupported`) — **tanpa data dummy**.
4. **Preprocessing (`preprocessing.py`):** Setiap komentar dicek dengan `is_neutral_inquiry()` (pertanyaan harga/stok/jam buka langsung dikunci `Neutral 1.0`), lalu dibersihkan (emoji, URL, slang, proteksi kata negasi).
5. **Klasifikasi Sentimen (`hybrid_classifier.py` / `inference_indobert.py` / `inference.py`):**
   - Jika `svm`: prediksi instan 1–2 ms via `svm_model.joblib` + `tfidf_vectorizer.joblib`.
   - Jika `indobert`: inferensi Transformer via `indobert/model.safetensors`.
   - Jika `hybrid` *(default)*: SVM memprediksi dulu → komentar ambigu (`conf < 0.35`, `margin < 0.20`, atau kata kontras `tapi/padahal` dengan `conf < 0.60`) dikirim *batch* ke LLM.
6. **Klasterisasi & Skoring (`api.py`):** Komentar `Negative` dipetakan ke **8 klaster akar masalah** secara *rule-based keyword matching* (`detect_issue_label()`). Dihitung *severity*, *Alert Level* (`Low` <15%, `Medium` 15–24%, `High` 25–39%, `Critical` ≥40%), dan **Business Health Score (0–100)**.
7. **Ringkasan PR AI (`pr_consultant.py`):** LLM menyusun *Executive Summary* & draf balasan empatik dengan aturan *strict JSON grounding* (anti-halusinasi).
8. **Persistensi & Alerting (`database.py` & `alerter.py`):** Hasil disimpan ke `sentra.db` (`analysis_runs`, `run_snapshots`, `crisis_events`). Jika `% negatif ≥ threshold`, `alerter.py` mengirim notifikasi ke Webhook (WhatsApp/Slack/Discord/n8n) dan/atau Email SMTP lalu mencatatnya ke `alert_logs`.

### C. Alur Endpoint Lain yang Dipakai Web Dashboard
- `POST /predict_sentiment` & `POST /predict_batch` → prediksi sentimen langsung untuk 1 atau banyak teks tanpa scraping.
- `POST /pr_recommendation` → memanggil `pr_consultant.py` untuk menyusun strategi mitigasi PR 4 bagian (Action Plan 24 jam & 7 hari).
- `GET /history/runs`, `GET /history/crises`, `PATCH /history/crises/{crisis_id}` → membaca histori di SQLite & mengubah status krisis (`Monitoring` → `In Progress` → `Resolved`).
- `GET/PUT /alerts/config`, `GET /alerts/logs`, `POST /alerts/test` → mengatur ambang batas alert & mengirim pesan uji via `alerter.py`.
- `GET/POST /config/instagram` → membaca status & menyimpan `INSTAGRAM_SESSION_ID`, `INSTAGRAM_CSRF_TOKEN`, serta rate limiter ke `ai/.env`.

---

## 4. Katalog Lengkap Seluruh 55 File di Folder `ai/`

### A. Root Folder `ai/` (19 File)

| File | Ukuran | Status | Fungsi Utama | Nyambung ke Mana? |
|---|---:|---|---|---|
| `api.py` | 53,9 KB | 🟢 **RUNTIME INTI** | **Entry point server FastAPI** (`:8080`). Menyediakan 43 endpoint REST, `detect_issue_label()`, `get_severity()`, `get_alert_level()`. | **Dipanggil oleh:** `app/api/sentiment/*`<br>**Import:** `alerter`, `assistant`, `database`, `hybrid_classifier`, `inference`, `inference_indobert`, `pr_consultant`, `pulse_engine`, `scraper` |
| `scraper.py` | 77,9 KB | 🟢 **RUNTIME INTI** | Scraper paralel (`ThreadPoolExecutor`) untuk YouTube, Google Maps, Instagram (cookie auth + anti-bot rate limiter), dan X. | **Di-import:** `api.py`<br>**Import:** `models/comment.py` |
| `preprocessing.py` | 14,6 KB | 🟢 **RUNTIME INTI** | Pipeline NLP Bahasa Indonesia: `is_neutral_inquiry()`, `SLANG_DICT`, konversi emoji, normalisasi huruf berulang, proteksi negasi. | **Di-import:** `hybrid_classifier`, `inference`, `inference_indobert`, notebook 436K, beberapa script offline |
| `hybrid_classifier.py` | 9,6 KB | 🟢 **RUNTIME INTI** | **Engine Default:** jalankan SVM dulu → deteksi ambiguitas → verifikasi batch via LLM (dengan fallback ke SVM). | **Di-import:** `api.py`<br>**Import:** `inference.py`, `preprocessing.py` |
| `inference.py` | 9,2 KB | 🟢 **RUNTIME INTI** | Predictor lokal **Model 1 (SVM)**: memuat `*.joblib` (fallback lexicon jika file belum ada). | **Di-import:** `api.py`, `hybrid_classifier.py`<br>**Import:** `config.py`, `preprocessing.py`<br>**Baca:** `models/*.joblib` |
| `inference_indobert.py` | 7,6 KB | 🟢 **RUNTIME INTI** | Predictor **Model 2 (IndoBERT)**: memuat `model.safetensors` & tokenizer (fallback HuggingFace / hybrid jika tidak ada PyTorch). | **Di-import:** `api.py`<br>**Import:** `preprocessing.py`<br>**Baca:** `models/indobert/`, `models/indobert_tokenizer/` |
| `pr_consultant.py` | 18,7 KB | 🟢 **RUNTIME INTI** | Menghasilkan ringkasan eksekutif, draf balasan, & strategi PR 4 bagian via OpenAI-compatible LLM (dengan fallback rule-based). | **Di-import:** `api.py`<br>**Import lokal:** *(tidak ada)* |
| `database.py` | 49,1 KB | 🟢 **RUNTIME INTI** | Layer SQLite CRUD untuk 12 tabel (`analysis_runs`, `crisis_events`, `alert_settings`, `alert_logs`, `business_profiles`, dll.). | **Di-import:** `api.py`, `alerter.py`, `assistant.py`, `pulse_engine.py`<br>**Akses:** `storage/sentra.db` |
| `alerter.py` | 4,9 KB | 🟢 **RUNTIME INTI** | Evaluasi `% negatif` terhadap threshold & kirim notifikasi Webhook HTTP POST (WA/Slack/Discord/n8n) + Email SMTP. | **Di-import:** `api.py`<br>**Import:** `database.py` |
| `config.py` | 4,0 KB | 🟢 **RUNTIME INTI** | Menyimpan path artefak model (`MODEL_PATH`, `VECTORIZER_PATH`, `LABEL_ENCODER_PATH`). *(Catatan: daftar 10 dataset di dalamnya adalah sisa versi 25K lama).* | **Di-import:** `inference.py` (runtime), `train.py`, `train_indobert.py` |
| `.env` | 1,3 KB | 🟢 **RUNTIME INTI** | Konfigurasi rahasia backend (`LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, cookie Instagram). *Diabaikan Git.* | **Dibaca/ditulis:** `api.py`, `hybrid_classifier.py`, `pr_consultant.py`, `scraper.py` |
| `requirements.txt` | 653 B | 🔵 **OFFLINE · AKTIF** | Daftar paket Python yang wajib di-install di `ai/venv`. | Dipakai saat setup environment (`pip install -r`) |
| `assistant.py` | 18,3 KB | 🟡 **IMPORTED · OPSIONAL** | Asisten chat AI multi-turn & generator balasan 4 nada untuk endpoint `/assistant/*`. | **Di-import:** `api.py`, `pulse_engine.py`<br>**Import:** `database.py`<br>*(Belum dipanggil Web UI)* |
| `pulse_engine.py` | 25,9 KB | 🟡 **IMPORTED · OPSIONAL** | Engine agregasi insight & action plan checklist untuk endpoint `/pulse/*` dan `/action-plans/*`. | **Di-import:** `api.py`<br>**Import:** `assistant.py`, `database.py`<br>*(Belum dipanggil Web UI)* |
| `train.py` | 18,3 KB | ⚪ **LEGACY (25K)** | Script lama melatih SVM pada 9 dataset dari `config.py`. Sudah digantikan notebook 436K. | **Import:** `config.py`, `preprocessing.py` *(tidak dipakai server)* |
| `train_indobert.py` | 12,8 KB | ⚪ **LEGACY (25K)** | Script lama fine-tuning IndoBERT pada 9 dataset lama. Sudah digantikan notebook 436K. | **Import:** `config.py`, `preprocessing.py` *(tidak dipakai server)* |
| `dataset_provenance.csv` | 606 B | ⚪ **LEGACY (25K)** | Catatan asal-usul 10 dataset lama (25K). | Referensi lama *(tidak dipakai server)* |
| `README.md` | 6,4 KB | ⚪ **DOKUMENTASI** | Dokumentasi teknis internal modul Python lama. | Tidak dipakai server |
| `debug.log` | 91 B | ⚪ **SAMPAH / LOG** | Log warning DNS otomatis dari Chromium/Playwright. | **Aman langsung dihapus** |

---

### B. Folder `ai/models/` & `ai/storage/` (13 File)

| File | Ukuran | Status | Fungsi Utama | Nyambung ke Mana? |
|---|---:|---|---|---|
| `models/comment.py` | 5,2 KB | 🟢 **RUNTIME INTI** | Dataclass standar `Comment` untuk menyeragamkan hasil scraping dari YT, Maps, IG, dan X. | **Di-import:** `scraper.py` |
| `models/__init__.py` | 102 B | 🟡 **PACKAGE MARKER** | Penanda folder Python package `models` agar `from models.comment import ...` berfungsi. | Dibutuhkan Python import system |
| `models/svm_model.joblib` | 2,29 MB | 🟢 **RUNTIME INTI** | Bobot model **SVM `LinearSVC`** (436K). | **Dibaca:** `inference.py` |
| `models/tfidf_vectorizer.joblib` | 3,76 MB | 🟢 **RUNTIME INTI** | Vectorizer **TF-IDF FeatureUnion** (100.000 fitur). | **Dibaca:** `inference.py` |
| `models/label_encoder.joblib` | 423 B | 🟢 **RUNTIME INTI** | Encoder label `['Negative', 'Neutral', 'Positive']`. | **Dibaca:** `inference.py` |
| `models/indobert/model.safetensors` | 474,74 MB | 🟢 **RUNTIME INTI** | Bobot **Fine-Tuned IndoBERT 436K** (Akurasi 85,91%). | **Dibaca:** `inference_indobert.py` |
| `models/indobert/config.json` | 1,3 KB | 🟢 **RUNTIME INTI** | Konfigurasi arsitektur BERT (12 layer, 768 hidden, 3 label). | **Dibaca:** `inference_indobert.py` |
| `models/indobert/training_metadata.json` | 1,5 KB | 🔵 **OFFLINE · AKTIF** | Metadata & laporan evaluasi aktual IndoBERT 436K (`2026-12-17`). | Referensi dokumentasi & pitch deck |
| `models/indobert_tokenizer/*` *(4 file)* | ~977 KB | 🟢 **RUNTIME INTI** | Tokenizer WordPiece (`tokenizer.json`, `vocab.txt`, `tokenizer_config.json`, `special_tokens_map.json`). | **Dibaca:** `inference_indobert.py` |
| `storage/sentra.db` | 608 KB | 🟢 **RUNTIME INTI** | **Database SQLite** penyimpan riwayat analisis, krisis, alert, & profil brand. | **Baca/tulis:** `database.py` |

---

### C. Folder `ai/notebooks/` & `ai/data/` (7 File)

| File | Ukuran | Status | Fungsi Utama | Nyambung ke Mana? |
|---|---:|---|---|---|
| `notebooks/SENTRA_3Datasets_436K_Pipeline.ipynb` | 315,3 KB | 🔵 **OFFLINE · AKTIF** | **Notebook utama & deliverable dosen** (3 korpus 436K: IGAR + Tokopedia + SmSA, SVM vs IndoBERT). | **Import:** `preprocessing.py`<br>**Output:** `models/*` |
| `notebooks/SENTRA_IGAR_367K_ColabPro.ipynb` | 488,1 KB | ⚪ **ARSIP (367K)** | Notebook eksperimen sebelumnya (1 dataset IGAR 367K di A100). | Tidak dipakai server / versi final |
| `notebooks/SENTRA_IGAR_Training_Colab.ipynb` | 28,7 KB | ⚪ **ARSIP (TEMPLATE)** | Template notebook kosong (0 output) untuk eksperimen 30K/IGAR. | Tidak dipakai server |
| `data/Rating_labeled.csv` | 95,96 MB | 🔵 **OFFLINE · DATA** | Dataset mentah **IGAR** (1 dari 3 sumber). *Diabaikan Git.* | **Dibaca:** notebook 436K *(hanya jika retrain/run ulang)* |
| `data/processed/igar_cleaned_full.csv` | 65,82 MB | ⚪ **ARSIP (367K)** | Hasil cleaning IGAR versi 367K lama. | Tidak dipakai server maupun notebook 436K |
| `data/processed/igar_cleaned_balanced_30k.csv` | 5,34 MB | ⚪ **ARSIP (30K)** | Hasil cleaning IGAR seimbang 30K lama. | Tidak dipakai server maupun notebook 436K |
| `data/processed/igar_cleaning_report.json` | 934 B | ⚪ **ARSIP (367K)** | Laporan cleaning IGAR 367K lama. | Tidak dipakai server |

---

### D. Folder `ai/scripts/` & `ai/tests/` (16 File — **SEMUA OFFLINE / TIDAK DIPAKAI SERVER**)

| File | Status | Fungsi Singkat |
|---|---|---|
| `scripts/train_3datasets_gpu.py` | 🔵 **OFFLINE · AKTIF** | Script Python training GPU untuk 3 dataset 436K (pendamping notebook utama). |
| `scripts/clean_merge_all_datasets.py` | 🔵 **OFFLINE · AKTIF** | Script cleaning & penggabungan 3 dataset menjadi `sentra_3datasets_cleaned_full.csv`. |
| `scripts/generate_evaluation_evidence.py` | 🔵 **OFFLINE · AKTIF** | Script pembuat grafik/bukti evaluasi model. |
| `tests/test_data_pipeline.py` | 🔵 **OFFLINE · TEST** | Unit test untuk memvalidasi `preprocessing.py` (tidak dipakai server). |
| `scripts/clean_igar_dataset.py` | ⚪ **LEGACY (367K)** | Script cleaning khusus IGAR 367K. |
| `scripts/audit_datasets.py` | ⚪ **LEGACY (25K)** | Audit kualitas 10 dataset lama. |
| `scripts/auto_label_unlabelled.py` | ⚪ **LEGACY (25K)** | Auto-labeling data tak berlabel versi lama. |
| `scripts/build_training_dataset.py` | ⚪ **LEGACY (25K)** | Penyusun dataset final versi lama. |
| `scripts/clean_and_audit_dataset.py` | ⚪ **LEGACY (25K)** | Cleaning & audit dataset versi lama. |
| `scripts/clean_datasets.py` | ⚪ **LEGACY (25K)** | Cleaning batch dataset versi lama. |
| `scripts/evaluate_model.py` | ⚪ **LEGACY** | Evaluasi model standalone lama. |
| `scripts/generate_customer_inquiry_dataset.py` | ⚪ **LEGACY (25K)** | Generator dataset pertanyaan netral sintetis lama. |
| `scripts/generate_question_dataset.py` | ⚪ **LEGACY (25K)** | Generator pertanyaan pelanggan lama. |
| `scripts/merge_auto_labeled.py` | ⚪ **LEGACY (25K)** | Penggabung hasil auto-labeling lama. |
| `scripts/train_linear_svc.py` | ⚪ **LEGACY** | Eksperimen alternatif pelatihan LinearSVC. |
| `scripts/validate_dataset.py` | ⚪ **LEGACY (25K)** | Validator format kolom dataset lama. |

---

## 5. Koneksi Frontend Proxy (`app/api/sentiment/*`) ↔ FastAPI (43 Endpoint)

### A. Endpoint yang **AKTIF DIPAKAI** Web Dashboard (12 Endpoint)
| Next.js Proxy Route | Endpoint FastAPI (`ai/api.py`) |
|---|---|
| `app/api/sentiment/analyze/route.ts` | `POST /analyze` |
| `app/api/sentiment/route.ts` | `POST /predict_sentiment` |
| `app/api/sentiment/batch/route.ts` | `POST /predict_batch` |
| `app/api/sentiment/pr/route.ts` | `POST /pr_recommendation` |
| `app/api/sentiment/history/route.ts` | `GET /history/runs`, `GET /history/crises`, `PATCH /history/crises/{crisis_id}` |
| `app/api/sentiment/alerts/route.ts` | `GET /alerts/config`, `PUT /alerts/config`, `GET /alerts/logs`, `POST /alerts/test` |
| `app/api/sentiment/instagram-config/route.ts` | `GET /config/instagram`, `POST /config/instagram` |

*(Plus `GET /` dan `GET /health` untuk pengecekan status server.)*

### B. Endpoint di `ai/api.py` yang **TIDAK DIPAKAI** Web UI Saat Ini (29 Endpoint)
Disiapkan untuk fitur *SENTRA Pulse Mobile* / ekspansi mendatang:
- `/auth/*` (`signup`, `login`, `me`)
- `/pulse/*` (`home`, `issues`, `issues/{crisis_id}`, `insights`, `insights/run/{run_id}`) → `pulse_engine.py`
- `/action-plans/*` (CRUD + `generate`) → `pulse_engine.py`
- `/brands/*` (CRUD profil brand)
- `/assistant/*` (`chat`, `conversations`, `reply`) → `assistant.py`
- `/analyze/jobs/*` (background job queue) & `/history/latest`

---

## 6. Ringkasan Cepat: File Mana yang Aman Dihapus / Diabaikan?

1. **Langsung aman dihapus kapan saja:**
   - `ai/debug.log` (91 B — log warning Chromium).
2. **Aman dihapus jika ingin merapikan repo (tidak memengaruhi server `api.py` maupun model 436K):**
   - `ai/notebooks/SENTRA_IGAR_367K_ColabPro.ipynb` & `SENTRA_IGAR_Training_Colab.ipynb` *(arsip eksperimen lama)*.
   - `ai/data/processed/igar_cleaned_full.csv`, `igar_cleaned_balanced_30k.csv`, `igar_cleaning_report.json` *(~71 MB arsip 367K/30K)*.
   - `ai/train.py`, `ai/train_indobert.py`, `ai/dataset_provenance.csv` *(sisa pipeline 25K lama)*.
   - 12 file berstatus `LEGACY` di dalam `ai/scripts/`.
3. **⚠️ JANGAN dihapus meskipun belum dipakai Web UI:**
   - `ai/assistant.py`, `ai/pulse_engine.py`, dan `ai/models/__init__.py` — karena masih di-import langsung di bagian atas `ai/api.py` / Python package loader. Menghapusnya akan memicu `ModuleNotFoundError` saat menjalankan `python api.py`.
