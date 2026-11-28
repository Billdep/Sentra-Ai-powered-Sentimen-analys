# DOKUMEN PROPOSAL PROYEK: SENTRA (Sentiment Tracking & Reputation Analysis)

Dokumen ini merangkum dan menjelaskan arsitektur, latar belakang, tujuan, metodologi, implementasi teknis, serta rencana implementasi menyeluruh untuk platform **SENTRA**.

---

## 1. Ringkasan Eksekutif (Executive Summary)

Perkembangan ruang digital menuntut pelaku Usaha Mikro, Kecil, dan Menengah (UMKM) untuk menjaga citra dan reputasi mereka di berbagai platform media sosial serta kanal ulasan daring. Keluhan pelanggan yang tidak terdeteksi sejak dini dapat dengan cepat berkembang menjadi krisis hubungan masyarakat (*public relations crisis*) yang merusak kepercayaan pasar dan omzet usaha.

**SENTRA (Sentiment Tracking & Reputation Analysis)** hadir sebagai sistem intelijen reputasi digital berbasis kecerdasan buatan (*Artificial Intelligence*) yang menggabungkan:
1. **Penarikan Data Multiplatform Paralel Tanpa Biaya Berlangganan API Resmi (Zero-Budget Real Scraping):** Mengambil komentar dan ulasan riil secara langsung dari YouTube, Google Maps, Instagram, dan X (Twitter).
2. **Klasifikasi Sentimen Cepat Menggunakan Model Lokal (Machine Learning Hybrid):** Memanfaatkan algoritma `LinearSVC` dan ekstraksi fitur `TF-IDF` berbahasa Indonesia untuk mengkategorikan ratusan ulasan tanpa latensi dan tanpa biaya per token.
3. **Konsultan Mitigasi Krisis Preskriptif (LLM Integration):** Menganalisis isu kritis yang muncul dan merumuskan langkah taktis serta draf pesan tanggapan resmi menggunakan model bahasa besar melalui OpenRouter (`google/gemini-2.5-flash`).
4. **Antarmuka Monitoring Interaktif (Modern Web Dashboard):** Menghubungkan seluruh visualisasi data ulasan asli, tautan verifikasi sumber, dan tingkat ancaman krisis dalam satu antarmuka Next.js yang terstruktur.

---

## 2. Latar Belakang dan Permasalahan

### 2.1 Konteks Masalah
Pelaku UMKM di Indonesia umumnya memiliki keterbatasan sumber daya manusia untuk memantau ulasan publik 24/7 di banyak kanal sekaligus. Di sisi lain, solusi pemantauan media (*media monitoring tools*) tingkat perusahaan (*enterprise*) mematok biaya langganan bulanan yang sangat mahal serta bergantung penuh pada kuota API berbayar.

### 2.2 Dampak Ketiadaan Sistem
- Keterlambatan merespons ulasan negatif pada Google Maps atau video komplain di media sosial.
- Tanggapan manajemen yang reaktif, defensif, atau tidak profesional sehingga memperkeruh situasi krisis.
- Ketiadaan data kuantitatif mengenai tren kepuasan pelanggan terhadap layanan atau produk UMKM.

---

## 3. Ruang Lingkup Proyek (Project Scope)

Ruang lingkup sistem SENTRA mencakup:
- **Kanal Sumber Data:** Penarikan data komentar ulasan dari YouTube (video individual atau seluruh kanal), ulasan lokasi Google Maps, postingan Instagram, dan sebutan di X (Twitter).
- **Integritas Data:** Kebijakan data 100% riil tanpa data simulasi atau data tiruan bawaan (*no demo fallback*). Setiap ulasan yang disajikan wajib memiliki tautan sumber asli (*source URL*) yang dapat diverifikasi langsung oleh pengguna.
- **Bahasa yang Diproses:** Teks ulasan berbahasa Indonesia (termasuk bahasa gaul, singkatan, dan slang umum di internet).
- **Pengguna Target:** Pemilik bisnis UMKM, pengelola agensi pemasaran digital (*marketing agencies*), dan konsultan komunikasi publik.

---

## 4. Tujuan dan Pertanyaan Analisis (Objective & Questions)

Analisis sistem SENTRA difokuskan untuk menjawab tiga pertanyaan mendasar:
1. **Bagaimana komposisi dan tren sentimen publik terhadap merek di ranah digital?**  
   Mengukur secara objektif persentase kepuasan pelanggan (positif), netral, dan ulasan negatif dari kumpulan data teks nyata.
2. **Kapan dan pada aspek apa persepsi negatif memicu eskalasi krisis?**  
   Mendeteksi lonjakan isu kritis (kualitas produk, pelayanan pelanggan, harga, atau pengiriman) dan menetapkan indikator tingkat keparahan (*Low*, *Medium*, *High*).
3. **Tindakan komunikasi apa yang harus segera dijalankan untuk menanggulangi komplain?**  
   Menyediakan arahan langkah mitigasi humas dan draf pesan klarifikasi resmi yang disesuaikan dengan nilai serta karakter merek.

---

## 5. Metodologi Analitik (Methodology)

Sistem menggunakan alur pemrosesan analitik berlapis (*multi-stage pipeline*):

```
[Sumber Data Riil] (YouTube, Maps, IG, X)
        │ (Parallel Web Scraping)
        ▼
[Prapemrosesan Teks Bahasa Indonesia] (Pembersihan, Case Folding, Tokenisasi)
        │
        ▼
[Ekstraksi Fitur TF-IDF & Model LinearSVC] ──> [Label Sentimen: Positif, Netral, Negatif]
        │
        ├─> [Kalkulasi Metrik & Distribusi Dasbor]
        │
        ▼ (Penyaringan Komentar Negatif Kritis)
[Konsultan AI / LLM Preskriptif] ──> [Diagnosis Akar Masalah & Draf Klarifikasi]
        │
        ▼
[Dasbor Monitoring Next.js]
```

### 5.1 Penarikan Data (Data Ingestion)
- Menjalankan penarikan data secara paralel menggunakan `ThreadPoolExecutor` di Python. Setiap platform diproses di dalam *worker thread* independen sehingga waktu tunggu sistem tidak bertambah secara kumulatif.
- Menggunakan pustaka *zero-budget*:
  - **YouTube:** `youtube-comment-downloader` dan `yt-dlp` untuk membaca 3 video terbaru kanal secara otomatis.
  - **Google Maps:** Otomasi penjelajah *headless* `Playwright` untuk merender ulasan profil bisnis.
  - **Instagram:** Ekstraksi struktur postingan via browser *headless* dengan injeksi sesi akun.
  - **X (Twitter):** Penelusuran sebutan via *public instance* Nitter.

### 5.2 Prapemrosesan Teks (NLP Preprocessing)
- Pembersihan teks dari karakter asing, emoji tak terbaca, tautan, dan *mention*.
- Penanganan kata singkatan dan bahasa percakapan umum konsumen Indonesia.
- Vektorisasi teks menggunakan representasi bobot kata `TfidfVectorizer`.

### 5.3 Klasifikasi Sentimen Lokal (Machine Learning)
- Menggunakan pengklasifikasi garis pembatas terbaik `LinearSVC` (*Support Vector Classification*) yang telah dilatih secara khusus pada korpus ulasan Indonesia.
- Artefak model tersimpan dalam format biner `.joblib` di `ai/models/` sehingga inferensi dapat berlangsung instan dalam hitungan milidetik tanpa kuota API pihak ketiga.

### 5.4 Penalaran Preskriptif Mitigasi Humas (Generative AI)
- Komentar berkategori negatif diekstraksi dan diagregasikan ke dalam konteks krisis.
- Sistem meneruskan ringkasan isu, profil merek, industri, dan janji layanan ke model bahasa besar `google/gemini-2.5-flash` via OpenRouter.
- Luaran yang dihasilkan berupa:
  - **Executive Summary:** Analisis mendalam mengenai letak keluhan pelanggan.
  - **Action Plan:** Poin perbaikan operasional dan langkah penanganan reputasi.
  - **Suggested Response:** Draf tanggapan resmi yang santun, solutif, dan siap diunggah ke publik.

---

## 6. Arsitektur Teknologi dan Sistem (Tech Stack)

### 6.1 Layanan AI & Backend (Python FastAPI)
- **Runtime & Bahasa:** Python 3.11 di dalam lingkungan virtual terisolasi (`ai/venv`).
- **REST Framework:** `FastAPI` dengan server ASGI `Uvicorn` yang berjalan pada port 8080.
- **Validasi Data:** Pydantic Models untuk skema masukan dan keluaran yang aman.
- **Machine Learning & NLP:** `scikit-learn`, `joblib`, `NLTK`, `Sastrawi`.
- **Automasi Web:** `Playwright` (Chromium Headless), `yt-dlp`, `youtube-comment-downloader`.
- **Integrasi LLM:** OpenAI SDK yang diarahkan ke OpenRouter Endpoint.

### 6.2 Antarmuka & Frontend (Next.js Application)
- **Framework:** `Next.js 15` (React 19) berbasis App Router yang berjalan pada port 3000.
- **Bahasa:** TypeScript untuk keamanan tipe data secara menyeluruh.
- **Desain & Gaya Antarmuka:** Tailwind CSS dengan panduan sistem desain profesional (spasi 8-point, palet netral modern, aksen merek `#B10100`).
- **Komponen UI:** Standardisasi pustaka `shadcn/ui` dan ikonografi `Lucide React`.
- **Manajemen State & API Bridge:** Route handler internal Next.js (`/api/sentiment/analyze`) yang meneruskan permintaan ke backend Python secara aman.

---

## 7. Rencana Desain Antarmuka dan Visualisasi Data

Visualisasi disajikan secara terpadu pada dasbor web sentral:

1. **Alur Onboarding Bertahap (`/setup`):**
   - **Langkah 1 (Profil Usaha):** Menginput nama merek, sektor industri, janji layanan (*positioning*), dan nilai budaya brand.
   - **Langkah 2 (Tautan Platform Nyata):** Kartu pemilih kanal dengan panduan format URL spesifik dan lencana jaminan data asli (*100% Data Nyata*).
2. **Ringkasan Indikator Kinerja Utama (Metric Cards):**
   - Menampilkan angka Total Ulasan yang ditarik, Persentase Ulasan Positif, Persentase Ulasan Negatif, dan Indikator Status Kewaspadaan Krisis (*Alert Level*).
3. **Diagram Donat Sebaran Sentimen (Sentiment Distribution Donut):**
   - Memvisualisasikan perbandingan proporsi ulasan Positif, Netral, dan Negatif secara interaktif.
4. **Umpan Krisis Aktif (Active Crisis Feed):**
   - Menyoroti ulasan negatif paling mendesak dengan identitas pengulas, kanal asal, ringkasan komplain, dan tombol langsung **"Buka Ulasan ↗"** ke komentar asli.
5. **Tabel Riwayat Krisis (Crisis History Log):**
   - Mencatat isu terdahulu, kanal platform, jumlah penyebutan, tingkat urgensi, serta status penanganan.
6. **Panel Konsultan Komunikasi AI (AI Strategic Summary):**
   - Menampilkan diagnosis risiko humas dalam format teks terstruktur serta draf balasan resmi yang dapat langsung disalin ke papan klip (*clipboard*).

---

## 8. Rencana Anggaran dan Efisiensi Biaya (Cost Efficiency)

Salah satu keunggulan terbesar SENTRA adalah efisiensi biayanya yang sangat tinggi bagi UMKM:
- **Biaya Scraping:** Rp0,- (Memanfaatkan pengurai DOM publik dan otomasi browser tanpa kuota berbayar).
- **Biaya Klasifikasi Sentimen:** Rp0,- (Model `LinearSVC` berjalan lokal di mesin komputasi server).
- **Biaya Rekomendasi Humas:** Sangat terjangkau (Model `google/gemini-2.5-flash` hanya memakan fraksi kecil token per pemanggilan mitigasi).

---

## 9. Jadwal Rencana Kerja (Project Timeline - 6 Minggu)

| Pekan | Aktivitas Utama | Luaran yang Dihasilkan |
|---|---|---|
| **Minggu 1** | Riset kebutuhan UMKM & pembuatan modul scraper paralel | Skrip scraper data nyata multiplatform (YouTube, Maps, IG, X) |
| **Minggu 2** | Prapemrosesan teks & pelatihan model klasifikasi lokal | Model `LinearSVC` + `TF-IDF` teruji dengan metrik evaluasi akurasi |
| **Minggu 3** | Rekayasa prompt konsultasi humas & integrasi LLM | Kelas `PRConsultant` terhubung ke OpenRouter API |
| **Minggu 4** | Pembangunan backend REST API & audit keamanan | Endpoint `/analyze` FastAPI paralel dengan validasi ketat Pydantic |
| **Minggu 5** | Perombakan UI/UX frontend & sistem navigasi tautan nyata | Halaman `/setup` dan dasbor monitoring Next.js responsif |
| **Minggu 6** | Uji coba menyeluruh (*End-to-End Testing*) & dokumentasi | Sistem beroperasi penuh dan dokumen proposal final tersusun |

---

## 10. Kesimpulan

Proyek **SENTRA** memberikan solusi teknologi yang terjangkau, cepat, dan terpercaya bagi pelaku usaha UMKM untuk menjaga reputasi digital mereka. Dengan memadukan model klasifikasi lokal berlatensi nol, penarikan data nyata lintas platform yang berjalan secara paralel, serta penalaran preskriptif model bahasa besar, SENTRA menutup celah antara pemantauan data pasif dengan aksi nyata perlindungan reputasi merek.
