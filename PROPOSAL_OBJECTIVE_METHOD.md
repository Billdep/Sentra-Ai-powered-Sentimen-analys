# Bab 4: Objective & Method - Proyek SENTRA

Dokumen ini disusun sebagai bagian dari proposal proyek analitik data **SENTRA**, yaitu platform deteksi krisis reputasi dan konsultasi komunikasi publik otomatis berbasis kecerdasan buatan untuk pelaku usaha mikro, kecil, dan menengah (UMKM).

---

## 4.1 Tujuan dan Pertanyaan Analisis

Analisis pada proyek ini dirancang untuk menjawab 3 pertanyaan utama:

1. **Bagaimana distribusi sentimen publik terhadap suatu merek di berbagai kanal digital?**
   - Mengidentifikasi proporsi persepsi konsumen secara kuantitatif (positif, netral, negatif) dari data teks ulasan dan komentar nyata.
2. **Kapan dan pada kanal mana anomali sentimen negatif mengindikasikan eskalasi krisis?**
   - Menghitung rasio sentimen negatif serta frekuensi penyebutan isu guna menentukan tingkat keparahan krisis secara objektif.
3. **Langkah mitigasi komunikasi apa yang harus segera diambil oleh pelaku usaha?**
   - Menghasilkan rekomendasi tindakan praktis serta draf komunikasi resmi yang selaras dengan nilai dasar merek untuk meredam persepsi negatif.

---

## 4.2 Metode Analitik yang Digunakan

Proyek ini menerapkan pendekatan analitik hibrida bertingkat:

1. **Descriptive Analytics (Analisis Deskriptif):**
   - Menghitung ringkasan statistik dasar: total penyebutan, rasio perbandingan sentimen, volume interaksi, serta sebaran kanal ulasan.
2. **Sentiment Analysis & Text Classification (Klasifikasi Teks):**
   - Menggunakan kombinasi ekstraksi fitur `TF-IDF` (*Term Frequency-Inverse Document Frequency*) dan algoritma supervised machine learning `LinearSVC` (*Support Vector Classifier*).
   - Pendekatan lokal ini dipilih untuk memproses data teks berbahasa Indonesia dalam jumlah banyak secara cepat, akurat, dan tanpa biaya komputasi berulang.
3. **Prescriptive Analytics & Generative AI (Analisis Preskriptif Berbasis LLM):**
   - Setelah isu negatif terdeteksi oleh model klasifikasi, ringkasan masalah dianalisis oleh model bahasa besar melalui *Large Language Model* API.
   - Luaran berupa diagnosis akar masalah, saran taktis mitigasi hubungan masyarakat, serta draf respon resmi kepada pelanggan.

---

## 4.3 Arsitektur Tools dan Teknologi

Sistem dibangun menggunakan susunan teknologi modern yang terbagi ke dalam tiga lapisan:

- **Lapisan Penarikan Data (Data Ingestion & Web Scraping):**
  - `Python 3.11` sebagai bahasa utama pemrosesan data.
  - `Playwright` (Chromium Headless) untuk penarikan ulasan interaktif pada platform Google Maps dan Instagram.
  - `youtube-comment-downloader` dan `yt-dlp` untuk penarikan komentar video serta kanal YouTube secara efisien.
  - `concurrent.futures` (`ThreadPoolExecutor`) untuk menjalankan proses penarikan lintas platform secara paralel.
- **Lapisan Pemrosesan Data & Kecerdasan Buatan (Data Science & AI Service):**
  - `scikit-learn` & `joblib` untuk pelatihan, penyimpanan artefak model, dan inferensi klasifikasi sentimen teks.
  - `FastAPI` & `Uvicorn` untuk melayani endpoint REST API data dan analitik secara asinkron.
  - `OpenRouter API` (`google/gemini-2.5-flash`) untuk layanan penalaran preskriptif strategi komunikasi.
- **Lapisan Penyajian dan Visualisasi (Frontend & Dashboard):**
  - `Next.js 15` (React 19) dengan TypeScript dan Tailwind CSS untuk antarmuka web yang interaktif.
  - `shadcn/ui` & `Lucide React` untuk standardisasi komponen antarmuka sistem monitoring.

---

## 4.4 Rencana Visualisasi Data

Visualisasi disajikan secara langsung dalam bentuk **Web Dashboard Real-time (Next.js Application)**:

- **Kartu Metrik Kunci (KPI Metric Cards):** Menampilkan total ulasan masuk, persentase ulasan positif, persentase ulasan negatif, dan indikator status krisis.
- **Grafik Donat Distribusi Sentimen (Donut Chart):** Visualisasi proporsi sentimen keseluruhan untuk evaluasi cepat kesehatan merek.
- **Umpan Krisis Aktif (Active Crisis Feed):** Kartu keluhan prioritas tinggi yang dilengkapi tautan langsung ke komentar sumber asli.
- **Tabel Riwayat Krisis (Crisis History Table):** Pencatatan daftar isu yang terdeteksi beserta tingkat keparahan, kanal asal, waktu kejadian, dan status penanganan.
- **Panel Konsultan Komunikasi AI:** Tampilan diagnosis situasi dan draf naskah tanggapan resmi yang siap disalin oleh pengelola usaha.

---

## 4.5 Timeline dan Jadwal Pengerjaan

Pengerjaan proyek dirancang berlangsung selama **6 minggu**:

- **Minggu 1: Persiapan dan Pengumpulan Data**
  - Penentuan kebutuhan parameter masukan profil merek dan platform digital.
  - Pembuatan modul scraper data nyata (YouTube, Google Maps, Instagram, X).
- **Minggu 2: Prapemrosesan dan Pemodelan Sentimen**
  - Pembersihan teks bahasa Indonesia (stemming, penanganan kata slang, stopword removal).
  - Pelatihan model `LinearSVC` + `TF-IDF` dan evaluasi metrik akurasi serta F1-score.
- **Minggu 3: Integrasi Layanan Preskriptif LLM**
  - Penyusunan prompt rekayasa untuk peran konsultan komunikasi publik.
  - Penghubungan endpoint rekomendasi dan draf respon via API model bahasa.
- **Minggu 4: Pengembangan REST API Backend**
  - Pembangunan endpoint `/analyze` berbasis FastAPI dengan arsitektur penarikan data paralel.
  - Uji ketahanan, penanganan error platform, dan validasi skema data.
- **Minggu 5: Perancangan Antarmuka dan Dashboard Frontend**
  - Pembangunan alur formulir persiapan merek dua langkah di Next.js.
  - Integrasi komponen visualisasi grafik, umpan keluhan, dan validasi tautan asli.
- **Minggu 6: Pengujian Terpadu dan Penyusunan Laporan**
  - Pengujian menyeluruh dari masukan pengguna hingga dasbor dengan data nyata UMKM.
  - Dokumentasi teknis sistem dan finalisasi laporan proposal proyek.
