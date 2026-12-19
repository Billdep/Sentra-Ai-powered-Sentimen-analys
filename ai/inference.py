"""
Inference Module untuk Sentiment Analysis
"""
import os
import sys
import joblib
import numpy as np
from typing import Dict, Optional, List

if hasattr(sys.stdout, 'reconfigure') and (not sys.stdout.encoding or sys.stdout.encoding.lower() != 'utf-8'):
    try:
        sys.stdout.reconfigure(encoding='utf-8')
    except Exception:
        pass

from config import MODEL_PATH, VECTORIZER_PATH, LABEL_ENCODER_PATH
from preprocessing import preprocess_text, is_neutral_inquiry


class SentimentPredictor:
    """
    Kelas untuk prediksi sentimen.
    Singleton pattern untuk efisiensi memory.
    """
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
            cls._instance._initialized = False
        return cls._instance
    
    def __init__(self):
        if self._initialized:
            return
        
        self.model = None
        self.vectorizer = None
        self.label_encoder = None
        self._initialized = True
    
    def is_available(self) -> bool:
        """Cek apakah file model lokal (.joblib) sudah tersedia."""
        return (
            self.model is not None
            or (
                os.path.exists(MODEL_PATH)
                and os.path.exists(VECTORIZER_PATH)
                and os.path.exists(LABEL_ENCODER_PATH)
            )
        )

    def load_models(self):
        """Load model, vectorizer, dan label encoder dari file."""
        if self.model is not None:
            return  # Already loaded
        
        if not os.path.exists(MODEL_PATH):
            raise FileNotFoundError(
                f"Model not found at {MODEL_PATH}. "
                "Please run train.py first."
            )
        
        print("Loading models...")
        self.model = joblib.load(MODEL_PATH)
        self.vectorizer = joblib.load(VECTORIZER_PATH)
        self.label_encoder = joblib.load(LABEL_ENCODER_PATH)
        print("Models loaded successfully!")

    @staticmethod
    def _predict_lexicon_fallback(text: str, processed: str) -> Dict:
        """Fallback lexicon Bahasa Indonesia (mendukung emoji_pos/emoji_neg & negasi) jika .joblib belum ada."""
        combined = f"{text.lower()} {processed.lower()}"
        pos_words = (
            "emoji_pos", "bagus", "mantap", "keren", "enak", "puas", "ramah", "cepat",
            "recommended", "rekomendasi", "rekomen", "terbaik", "best", "suka", "love",
            "aman", "rapi", "bersih", "nyaman", "sepadan", "worth", "juara", "top",
            "makasih", "terima kasih", "sukses", "semangat", "gokil", "cakep", "cantik",
            "ganteng", "asik", "seru", "senang", "unggulan", "hebat", "salut",
        )
        neg_words = (
            "emoji_neg", "jelek", "kecewa", "mengecewakan", "parah", "buruk", "lama",
            "telat", "rusak", "cacat", "mahal", "zonk", "penipuan", "scam", "tipu",
            "tertipu", "menipu", "bohong", "judes", "kasar", "kotor", "bau", "basi",
            "dingin", "error", "lemot", "gangguan", "komplain", "rugi", "nyesel",
            "menyesal", "jera", "kapok", "bocor", "penyok", "pecah", "palsu", "lambat",
            "hancur", "apaan nih", "apaan sih", "tumben", "korban", "kenapa tidak",
            "tidak jelas", "payah", "parah", "miris", "bobrok", "kejam", "jahat",
        )
        pos_hits = sum(1 for w in pos_words if w in combined)
        neg_hits = sum(1 for w in neg_words if w in combined)

        # Tangani negasi pada kata positif (mis. "tidak bagus", "kurang ramah", "gak puas")
        for neg_prefix in ("tidak ", "kurang ", "belum ", "bukan "):
            for pw in ("bagus", "baik", "puas", "ramah", "cepat", "enak", "aman", "rapi", "bersih", "nyaman", "jelas"):
                if f"{neg_prefix}{pw}" in combined:
                    neg_hits += 2
                    pos_hits = max(0, pos_hits - 1)

        if neg_hits > pos_hits:
            conf = min(0.92, 0.62 + 0.12 * neg_hits)
            return {
                "predicted_label": "Negative",
                "confidence_score": conf,
                "all_scores": {"Negative": conf, "Neutral": 0.2, "Positive": 0.1},
                "processed_text": processed,
                "original_text": text,
                "fallback_lexicon": True,
            }
        if pos_hits > neg_hits:
            conf = min(0.92, 0.62 + 0.12 * pos_hits)
            return {
                "predicted_label": "Positive",
                "confidence_score": conf,
                "all_scores": {"Positive": conf, "Neutral": 0.2, "Negative": 0.1},
                "processed_text": processed,
                "original_text": text,
                "fallback_lexicon": True,
            }
        return {
            "predicted_label": "Neutral",
            "confidence_score": 0.65,
            "all_scores": {"Neutral": 0.65, "Positive": 0.2, "Negative": 0.15},
            "processed_text": processed,
            "original_text": text,
            "fallback_lexicon": True,
        }
    
    def predict(self, text: str) -> Dict:
        """
        Prediksi sentimen untuk satu teks.
        
        Args:
            text: Teks mentah (komentar/review)
        
        Returns:
            Dict dengan:
                - predicted_label: Label sentimen (Positive/Negative/Neutral)
                - confidence_score: Skor kepercayaan (decision function)
                - processed_text: Teks setelah preprocessing
        """
        # PENDEKATAN A: Rule-based Inquiry Filter (Customer Inquiry Filter di Preprocessing)
        # Mencegah pertanyaan operasional/harga konsumen masuk ke Active Crisis Feed
        if is_neutral_inquiry(text):
            processed = preprocess_text(text, emoji_mode="sentiment", use_stemming=False)
            return {
                "predicted_label": "Neutral",
                "confidence_score": 1.0,
                "all_scores": {"Neutral": 1.0},
                "processed_text": processed,
                "original_text": text,
                "is_inquiry_filtered": True
            }

        # Preprocessing (use_stemming=False to match training pipeline and preserve exact vocabulary)
        processed = preprocess_text(
            text, 
            emoji_mode="sentiment", 
            use_stemming=False
        )

        if not self.is_available():
            return self._predict_lexicon_fallback(text, processed)

        self.load_models()
        
        # TF-IDF transform
        text_tfidf = self.vectorizer.transform([processed])
        
        # Predict
        prediction = self.model.predict(text_tfidf)[0]
        label = self.label_encoder.inverse_transform([prediction])[0]
        
        # Decision function untuk confidence score
        # LinearSVC menggunakan decision_function, bukan predict_proba
        decision_scores = self.model.decision_function(text_tfidf)[0]
        
        # Untuk multi-class, ambil score tertinggi
        if isinstance(decision_scores, np.ndarray):
            confidence = float(np.max(decision_scores))
            all_scores = {
                self.label_encoder.inverse_transform([i])[0]: float(score)
                for i, score in enumerate(decision_scores)
            }
        else:
            # Binary classification
            confidence = float(abs(decision_scores))
            all_scores = {"score": confidence}
        
        return {
            "predicted_label": label,
            "confidence_score": confidence,
            "all_scores": all_scores,
            "processed_text": processed,
            "original_text": text
        }
    
    def predict_batch(self, texts: List[str]) -> List[Dict]:
        """
        Prediksi sentimen untuk multiple teks.
        
        Args:
            texts: List of raw texts
        
        Returns:
            List of prediction dicts
        """
        return [self.predict(text) for text in texts]


# Convenience function
def predict_sentiment(text: str) -> Dict:
    """
    Fungsi convenience untuk prediksi sentimen.
    
    Args:
        text: Teks mentah
    
    Returns:
        Dict dengan predicted_label, confidence_score, dll.
    
    Example:
        >>> result = predict_sentiment("Produknya bagus banget!")
        >>> print(result['predicted_label'])
        'Positive'
    """
    predictor = SentimentPredictor()
    return predictor.predict(text)


# Contoh penggunaan
if __name__ == "__main__":
    # Test samples
    test_texts = [
        "Produknya bagus banget! Recommended 👍",
        "Parah sih ini, kualitasnya jelek bgt 😤",
        "Lumayan lah, sesuai harga",
        "Worth it banget sih ini!",
        "Kecewa berat, ga sesuai ekspektasi",
        "So so aja, nothing special",
        "Love it! Best purchase ever 💯",
        "Scam! Uang hilang barang ga datang",
    ]
    
    print("="*60)
    print("SENTIMENT PREDICTION TEST")
    print("="*60)
    
    for text in test_texts:
        result = predict_sentiment(text)
        print(f"\nText: {text}")
        print(f"  Label: {result['predicted_label']}")
        print(f"  Confidence: {result['confidence_score']:.4f}")
        print(f"  Processed: {result['processed_text']}")

