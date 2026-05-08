# SENTRA - AI-Powered Sentiment Analysis & PR Crisis Management

![SENTRA Banner](https://via.placeholder.com/1200x400.png?text=SENTRA+-+AI+Sentiment+Analysis)

**SENTRA (Sentiment Tracking & Reputation Analysis)** adalah platform berbasis kecerdasan buatan (AI) mutakhir yang dirancang khusus untuk memonitor, menganalisis, dan merespons sentimen pelanggan di berbagai platform media sosial secara *real-time*. Platform ini bertindak sebagai asisten *Public Relations* (PR) digital yang tidak pernah tidur, mendeteksi potensi krisis sebelum membesar, dan memberikan rekomendasi balasan secara otomatis.

## 🎯 Tujuan Pembuatan
Tujuan utama dari SENTRA adalah untuk membantu *brand*, agensi *marketing*, dan perusahaan dalam:
1. **Mencegah PR Crisis:** Mendeteksi lonjakan komplain (spike) secara dini.
2. **Memahami Pelanggan:** Menganalisis *feedback* negatif secara otomatis untuk menemukan akar masalah (Delivery, CS Response, Product Quality, dll).
3. **Menghemat Waktu:** Mengotomatiskan pembuatan *draft* tanggapan PR (Press Release & Balasan Komentar) menggunakan *Generative AI*.
4. **Sentralisasi Data:** Mengumpulkan data ulasan dari berbagai sumber (Instagram, X/Twitter, TikTok, YouTube, Google Reviews, e-commerce) ke dalam satu *dashboard* interaktif.

## ✨ Fitur Utama
*   **Real-time Sentiment Analysis:** Mengklasifikasikan komentar menjadi *Positive*, *Neutral*, dan *Negative* menggunakan model **Support Vector Machine (SVM)** yang dilatih dengan dataset Bahasa Indonesia.
*   **Multi-Platform Aggregation:** Kemampuan menarik komentar dari Instagram, Twitter, TikTok, YouTube, dan Google Reviews (membutuhkan API Key resmi).
*   **Active Crisis Feed:** Lini masa khusus yang menyoroti isu-isu berisiko tinggi (*High Severity*) yang memerlukan tindakan instan.
*   **AI PR Consultant:** Integrasi dengan OpenAI GPT/LLM untuk merangkum ribuan komentar menjadi **Executive Summary** dan memberikan **Action Plan** PR.
*   **Auto-generated Suggested Responses:** Menyediakan templat balasan instan yang disesuaikan dengan konteks keluhan pengguna.

## 🛠️ Tech Stack
Proyek ini dibangun menggunakan arsitektur modern pemisahan *Frontend* dan *Backend* (Microservices).

**Frontend:**
*   **Framework:** [Next.js 14](https://nextjs.org/) (React)
*   **Styling:** [Tailwind CSS](https://tailwindcss.com/)
*   **UI Components:** [shadcn/ui](https://ui.shadcn.com/)
*   **Icons:** [Lucide React](https://lucide.dev/)
*   **Language:** TypeScript

**AI & Backend:**
*   **Framework:** [FastAPI](https://fastapi.tiangolo.com/) (Python)
*   **Machine Learning:** Scikit-learn (SVM Model, TF-IDF Vectorizer)
*   **NLP Processing:** NLTK, Sastrawi (Indonesian Stemmer)
*   **LLM Integration:** OpenAI API
*   **Scraping Tools:** Playwright / Official APIs / Requests

---

## 🚀 Panduan Instalasi & Menjalankan Aplikasi

Aplikasi ini membutuhkan Node.js (untuk Frontend) dan Python (untuk Backend AI) agar dapat berjalan.

### 1. Menjalankan AI Backend (Python FastAPI)
Bagian ini memproses prediksi sentimen dan *scraping* data.

```bash
# 1. Masuk ke direktori AI
cd ai

# 2. Buat virtual environment (Disarankan)
python -m venv venv

# 3. Aktifkan virtual environment
# Di Windows:
venv\Scripts\activate
# Di Mac/Linux:
# source venv/bin/activate

# 4. Install dependencies
pip install -r requirements.txt

# 5. Jalankan server API
python api.py
```
> **Catatan:** Server AI akan berjalan di `http://127.0.0.1:8080`. Dokumentasi API bisa diakses di `http://127.0.0.1:8080/docs`.

### 2. Menjalankan Frontend (Next.js)
Bagian ini menampilkan antarmuka pengguna interaktif (Dashboard). Buka terminal baru.

```bash
# 1. Pastikan Anda berada di root direktori proyek (folder SENTRA)

# 2. Install dependencies (Pilih salah satu)
npm install
# atau
pnpm install

# 3. Konfigurasi Environment Variables
# Copy .env.example menjadi .env.local
cp .env.example .env.local
# (Edit .env.local jika diperlukan, pastikan SENTRA_AI_API_URL mengarah ke http://127.0.0.1:8080)

# 4. Jalankan development server
npm run dev
# atau
pnpm dev
```
> Buka browser dan akses `http://localhost:3000`

---

## 🔐 Konfigurasi API Keys (Opsional - Untuk Real Data)
Secara bawaan (*default*), *dashboard* akan menggunakan *dummy data* jika API Key tidak ditemukan. Untuk menggunakan data asli (*real scraping*), buat file `.env` di dalam folder `ai/` dan masukkan API Key Anda:

```env
# /ai/.env
OPENAI_API_KEY=sk-your-openai-api-key
TWITTER_BEARER_TOKEN=your_twitter_bearer_token
YOUTUBE_API_KEY=your_youtube_api_key
GOOGLE_PLACES_API_KEY=your_google_places_api_key
```

## 📄 Lisensi
[MIT License](LICENSE) - Bebas digunakan dan dimodifikasi untuk keperluan pribadi maupun komersial.

---
*Dibuat untuk mempermudah monitoring reputasi digital.*
