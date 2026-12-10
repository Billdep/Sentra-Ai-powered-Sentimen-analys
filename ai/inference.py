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

        self.load_models()
        
        # Preprocessing (use_stemming=False to match training pipeline and preserve exact vocabulary)
        processed = preprocess_text(
            text, 
            emoji_mode="sentiment", 
            use_stemming=False
        )
        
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
        Prediksi sentimen batch ter-vektorisasi untuk ratusan komentar sekaligus (<50ms).
        Menjaga 100% perilaku identik dengan predict() (termasuk rule-based inquiry filter).
        
        Args:
            texts: List of raw texts
        
        Returns:
            List of prediction dicts
        """
        if not texts:
            return []

        results: List[Optional[Dict]] = [None] * len(texts)
        model_indices: List[int] = []
        model_processed: List[str] = []

        for idx, text in enumerate(texts):
            if is_neutral_inquiry(text):
                processed = preprocess_text(text, emoji_mode="sentiment", use_stemming=False)
                results[idx] = {
                    "predicted_label": "Neutral",
                    "confidence_score": 1.0,
                    "all_scores": {"Neutral": 1.0},
                    "processed_text": processed,
                    "original_text": text,
                    "is_inquiry_filtered": True,
                }
            else:
                processed = preprocess_text(
                    text,
                    emoji_mode="sentiment",
                    use_stemming=False,
                )
                model_indices.append(idx)
                model_processed.append(processed)

        if model_indices:
            self.load_models()
            X_tfidf = self.vectorizer.transform(model_processed)
            preds = self.model.predict(X_tfidf)
            labels = self.label_encoder.inverse_transform(preds)
            decision_matrix = self.model.decision_function(X_tfidf)
            class_labels = list(self.label_encoder.classes_)
            is_multiclass = isinstance(decision_matrix, np.ndarray) and decision_matrix.ndim == 2

            for pos, orig_idx in enumerate(model_indices):
                if is_multiclass:
                    row_scores = decision_matrix[pos]
                    confidence = float(np.max(row_scores))
                    all_scores = {
                        str(class_labels[i]): float(score)
                        for i, score in enumerate(row_scores)
                    }
                else:
                    raw_score = float(decision_matrix[pos]) if isinstance(decision_matrix, np.ndarray) else float(decision_matrix)
                    confidence = abs(raw_score)
                    all_scores = {"score": confidence}

                results[orig_idx] = {
                    "predicted_label": str(labels[pos]),
                    "confidence_score": confidence,
                    "all_scores": all_scores,
                    "processed_text": model_processed[pos],
                    "original_text": texts[orig_idx],
                }

        return [r for r in results if r is not None]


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

