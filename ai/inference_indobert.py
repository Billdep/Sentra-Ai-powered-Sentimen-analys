"""
Inference Module untuk IndoBERT Sentiment Analysis.
Digunakan sebagai alternatif dari SVM model jika IndoBERT sudah di-fine-tune.
"""

import os
import sys
import json
import torch
import numpy as np
from typing import Dict, List, Optional

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

try:
    from transformers import AutoTokenizer, AutoModelForSequenceClassification
except ImportError:
    AutoTokenizer = None
    AutoModelForSequenceClassification = None

from preprocessing import is_neutral_inquiry


BASE_DIR = os.path.dirname(os.path.abspath(__file__))
INDOBERT_MODEL_DIR = os.path.join(BASE_DIR, "models", "indobert")
INDOBERT_TOKENIZER_DIR = os.path.join(BASE_DIR, "models", "indobert_tokenizer")

LABEL2ID = {"Negative": 0, "Neutral": 1, "Positive": 2}
ID2LABEL = {0: "Negative", 1: "Neutral", 2: "Positive"}
MAX_LENGTH = 128


class IndoBERTPredictor:
    """Singleton predictor untuk IndoBERT sentiment analysis."""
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
        self.tokenizer = None
        self.device = None
        self._initialized = True

    def is_available(self) -> bool:
        """Cek apakah model IndoBERT sudah tersedia."""
        if AutoTokenizer is None:
            return False
        return os.path.exists(os.path.join(INDOBERT_MODEL_DIR, "config.json"))

    def load_model(self):
        """Load model dan tokenizer dari disk."""
        if self.model is not None:
            return

        if not self.is_available():
            raise FileNotFoundError(
                f"Model IndoBERT tidak ditemukan di {INDOBERT_MODEL_DIR}. "
                "Jalankan: python train_indobert.py"
            )

        print("Loading IndoBERT model...")
        self.device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
        self.tokenizer = AutoTokenizer.from_pretrained(INDOBERT_TOKENIZER_DIR)
        self.model = AutoModelForSequenceClassification.from_pretrained(INDOBERT_MODEL_DIR)
        self.model.to(self.device)
        self.model.eval()
        print(f"IndoBERT loaded on {self.device}")

    def predict(self, text: str) -> Dict:
        """Prediksi sentimen satu teks."""
        # Pendekatan A: Rule-based inquiry filter
        if is_neutral_inquiry(text):
            return {
                "predicted_label": "Neutral",
                "confidence_score": 1.0,
                "all_scores": {"Negative": 0.0, "Neutral": 1.0, "Positive": 0.0},
                "original_text": text,
                "is_inquiry_filtered": True,
                "model": "rule_based",
            }

        self.load_model()

        encoding = self.tokenizer(
            text,
            max_length=MAX_LENGTH,
            padding='max_length',
            truncation=True,
            return_tensors='pt',
        )
        input_ids = encoding['input_ids'].to(self.device)
        attention_mask = encoding['attention_mask'].to(self.device)

        with torch.no_grad():
            outputs = self.model(input_ids=input_ids, attention_mask=attention_mask)
            logits = outputs.logits[0]
            probs = torch.softmax(logits, dim=-1).cpu().numpy()

        pred_id = int(np.argmax(probs))
        label = ID2LABEL[pred_id]
        confidence = float(probs[pred_id])

        all_scores = {ID2LABEL[i]: float(p) for i, p in enumerate(probs)}

        return {
            "predicted_label": label,
            "confidence_score": confidence,
            "all_scores": all_scores,
            "original_text": text,
            "model": "indobert",
        }

    def predict_batch(self, texts: List[str]) -> List[Dict]:
        """Prediksi sentimen batch."""
        return [self.predict(t) for t in texts]


def predict_sentiment_indobert(text: str) -> Dict:
    """Convenience function."""
    predictor = IndoBERTPredictor()
    return predictor.predict(text)


if __name__ == "__main__":
    test_texts = [
        "Produknya bagus banget! Recommended",
        "Parah sih ini, kualitasnya jelek bgt",
        "halo kak berapa harga paket bundling nya?",
        "buka jam berapa ya tokonya min?",
        "makanannya enak banget tempatnya nyaman",
        "Kecewa berat, ga sesuai ekspektasi",
    ]

    predictor = IndoBERTPredictor()
    if predictor.is_available():
        print("=" * 60)
        print("INDOBERT SENTIMENT PREDICTION TEST")
        print("=" * 60)
        for text in test_texts:
            result = predictor.predict(text)
            print(f"\nText: {text}")
            print(f"  Label: {result['predicted_label']}")
            print(f"  Confidence: {result['confidence_score']:.4f}")
            print(f"  Model: {result.get('model', 'unknown')}")
    else:
        print("IndoBERT model belum tersedia. Jalankan: python train_indobert.py")
