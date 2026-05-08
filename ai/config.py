"""
Konfigurasi untuk Sentiment Analysis System
"""
import os

# Paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")

# Dataset paths - multiple sources
DATASETS = {
    "main": os.path.join(BASE_DIR, "dataset_sentiment.csv"),
    "netizen": os.path.join(DATA_DIR, "sentiment_NetizenIndonesianLangugage.csv"),
    "instagram_cyberbully": os.path.join(DATA_DIR, "dataset_komentar_instagram_cyberbullying.csv"),
    "twitter_tv": os.path.join(DATA_DIR, "dataset_tweet_sentimen_tayangan_tv.csv"),
    "twitter_cellular": os.path.join(DATA_DIR, "dataset_tweet_sentiment_cellular_service_provider.csv"),
    "twitter_film": os.path.join(DATA_DIR, "dataset_tweet_sentiment_opini_film.csv"),
}

# Model paths
MODEL_PATH = os.path.join(BASE_DIR, "models", "svm_model.joblib")
VECTORIZER_PATH = os.path.join(BASE_DIR, "models", "tfidf_vectorizer.joblib")
LABEL_ENCODER_PATH = os.path.join(BASE_DIR, "models", "label_encoder.joblib")

# Model Parameters
RANDOM_STATE = 42
TEST_SIZE = 0.2
NGRAM_RANGE = (1, 2)  # Unigram dan Bigram
MAX_FEATURES = 10000  # Increased for larger dataset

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
