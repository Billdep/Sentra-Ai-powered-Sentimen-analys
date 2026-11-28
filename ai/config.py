"""
Konfigurasi untuk Sentiment Analysis System
"""
import os

# Paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")

# Dataset paths - multiple sources
# Kolom teks/label ditulis EKSAK per file. Otomatis via tebakan keyword
# gagal untuk nama kolom seperti "Text Tweet" / "Instagram Comment Text",
# sehingga 4 dataset dulu diam-diam dilewati saat training.
DATASETS = {
    "dataset_sentra_curated_clean": {
        "path": os.path.join(DATA_DIR, "dataset_sentra_curated_clean.csv"),
        "text": "text",
        "label": "label",
    },
    "customer_inquiry_neutral": {
        "path": os.path.join(DATA_DIR, "customer_inquiry_neutral.csv"),
        "text": "raw_text",
        "label": "label_sentiment",
    },
    "sentra_balanced_3class": {
        "path": os.path.join(DATA_DIR, "sentra_dataset_balanced_3class.csv"),
        "text": "raw_text",
        "label": "label_sentiment",
    },
    "main": {
        "path": os.path.join(DATA_DIR, "dataset_sentiment.csv"),
        "text": "raw_text",
        "label": "label_sentiment",
    },
    # data netizen - INI DATA SINTETIS, bukan tulisan asli user.
    # Hanya 146 teks unik dalam 2194 baris (tiap teks diulang ~15x).
    # Eksperimental - hanya dimuat jika INCLUDE_SYNTHETIC = True.
    "netizen": {
        "path": os.path.join(DATA_DIR, "sentiment_NetizenIndonesianLangugage.csv"),
        "text": "review_text",
        "label": "sentiment",
        "experimental": True,
    },
    "instagram_cyberbully": {
        "path": os.path.join(DATA_DIR, "dataset_komentar_instagram_cyberbullying.csv"),
        "text": "Instagram Comment Text",
        "label": "Sentiment",
    },
    "twitter_tv": {
        "path": os.path.join(DATA_DIR, "dataset_tweet_sentimen_tayangan_tv.csv"),
        "text": "Text Tweet",
        "label": "Sentiment",
    },
    "twitter_cellular": {
        "path": os.path.join(DATA_DIR, "dataset_tweet_sentiment_cellular_service_provider.csv"),
        "text": "Text Tweet",
        "label": "Sentiment",
    },
    "twitter_film": {
        "path": os.path.join(DATA_DIR, "dataset_tweet_sentiment_opini_film.csv"),
        "text": "Text Tweet",
        "label": "Sentiment",
    },
    "twitter_pilkada": {
        "path": os.path.join(DATA_DIR, "dataset_tweet_sentiment_pilkada_DKI_2017.csv"),
        "text": "Text Tweet",
        "label": "Sentiment",
    },
}

# Model paths
MODEL_PATH = os.path.join(BASE_DIR, "models", "svm_model.joblib")
VECTORIZER_PATH = os.path.join(BASE_DIR, "models", "tfidf_vectorizer.joblib")
LABEL_ENCODER_PATH = os.path.join(BASE_DIR, "models", "label_encoder.joblib")

# Model Parameters
RANDOM_STATE = 42
TEST_SIZE = 0.2
NGRAM_RANGE = (1, 3)  # Unigram, Bigram, Trigram untuk konteks lebih kaya
MAX_FEATURES = 50000  # Diperbesar untuk menangkap lebih banyak pola

# Char n-gram range untuk menangani singkatan & typo warganet
CHAR_NGRAM_RANGE = (3, 5)
CHAR_MAX_FEATURES = 30000

# Label mapping - standardized
LABEL_MAP = {
    # From various datasets
    "negative": "Negative",
    "positive": "Positive", 
    "neutral": "Neutral",
    "negatif": "Negative",
    "positif": "Positive",
    "netral": "Neutral",
    0: "Negative",
    1: "Neutral",
    2: "Positive",
    "0": "Negative",
    "1": "Neutral", 
    "2": "Positive",
}

LABELS = ["Negative", "Neutral", "Positive"]

# Apakah muat dataset sintetis (netizen)?
# Default False. Data netizen hanya 146 teks unik (sintetis template),
# dan satu-satunya sumber kelas Neutral. Menghemat 2.047 baris duplikat
# dan menghasilkan dataset binary yang seimbang (rasio 1.02).
INCLUDE_SYNTHETIC = False

# Rasio max/min jumlah baris per kelas. Nilai > 1 memaksa oversampling
# kelas minoritas di train set sampai rasionya mencapai nilai ini.
# 1.0 = tanpa oversampling.
TARGET_RATIO = 1.0

# Minimum baris per kelas agar kelas itu dievaluasi. Di bawah ini kelas
# dianggap tidak punya data cukup dan diabaikan.
MIN_SAMPLES_PER_CLASS = 50
