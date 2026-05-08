# Sentiment Analysis System

Sistem analisis sentimen end-to-end menggunakan SVM untuk mendeteksi sentimen publik dari komentar multi-platform (Instagram, TikTok, YouTube, X, Google Review, marketplace, dll).

## Arsitektur

```
┌─────────────────────────────────────────────────────────────────┐
│                        DATA INPUT                               │
│  (Instagram, TikTok, YouTube, X, Google Review, Marketplace)    │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                     PREPROCESSING                               │
│  • Lowercasing                                                  │
│  • Remove URLs, mentions, hashtags                              │
│  • Emoji handling (convert to sentiment tokens)                 │
│  • Stopword removal (ID + EN)                                   │
│  • Stemming (Sastrawi)                                          │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                   FEATURE EXTRACTION                            │
│  • TF-IDF Vectorizer                                            │
│  • N-grams (1,2) untuk frasa seperti "nggak bagus"              │
│  • Max features: 5000                                           │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                      SVM MODEL                                  │
│  • LinearSVC dengan class_weight='balanced'                     │
│  • Klasifikasi: Positive / Negative / Neutral                   │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                       REST API                                  │
│  • POST /predict_sentiment - Single prediction                  │
│  • POST /predict_batch - Batch prediction                       │
│  • GET /health - Health check                                   │
└─────────────────────────────────────────────────────────────────┘
```

## Struktur File

```
ai/
├── config.py           # Konfigurasi paths dan parameters
├── preprocessing.py    # Pipeline preprocessing teks
├── train.py           # Script training model
├── inference.py       # Modul inferensi/prediksi
├── api.py             # REST API (FastAPI)
├── client_example.py  # Contoh client untuk integrasi
├── data_sentiment.csv # Dataset contoh
├── requirements.txt   # Dependencies
├── README.md          # Dokumentasi
└── models/            # Folder untuk menyimpan model (auto-created)
    ├── svm_model.joblib
    ├── tfidf_vectorizer.joblib
    └── label_encoder.joblib
```

## Instalasi

```bash
cd ai
pip install -r requirements.txt
```

## Penggunaan

### 1. Training Model

```bash
python train.py
```

Output:
- Model SVM tersimpan di `models/svm_model.joblib`
- TF-IDF vectorizer tersimpan di `models/tfidf_vectorizer.joblib`
- Label encoder tersimpan di `models/label_encoder.joblib`

### 2. Inference (Prediksi)

```python
from inference import predict_sentiment

result = predict_sentiment("Produknya bagus banget! 👍")
print(result)
```

### 3. Menjalankan API

```bash
python api.py
```

API akan berjalan di `http://localhost:8000`

Dokumentasi API: `http://localhost:8000/docs`

### 4. Menggunakan API dari Client

```python
import requests

response = requests.post(
    "http://localhost:8000/predict_sentiment",
    json={"text": "Kualitasnya jelek banget!"}
)
print(response.json())
```

## Handling Class Imbalance

Model menggunakan `class_weight='balanced'` yang otomatis memberikan bobot lebih tinggi ke kelas minoritas. Alternatif lain:

1. **SMOTE** - Synthetic Minority Over-sampling
2. **Undersampling** - Kurangi sampel kelas mayoritas
3. **Oversampling** - Duplikasi sampel kelas minoritas

## Handling Emoji

Sistem mendukung 3 mode penanganan emoji:

1. **sentiment** (default): Konversi emoji ke token `EMOJI_POS`/`EMOJI_NEG`
2. **remove**: Hapus semua emoji
3. **keep**: Biarkan emoji apa adanya

## Trade-offs

| Aspek | Pilihan | Trade-off |
|-------|---------|-----------|
| Emoji | Convert to tokens | + Menangkap emosi, - Bisa noisy |
| Stemming | Sastrawi | + Reduce variasi, - Kehilangan nuansa |
| N-grams | (1,2) | + Tangkap frasa, - Dimensi tinggi |
| Stopwords | ID + EN | + Bersih, - Kehilangan konteks |

## Customization

Edit `config.py` untuk mengubah:
- Path dataset dan model
- Parameter TF-IDF (n-grams, max_features)
- Test size dan random state

