"""
Contoh Client untuk mengakses Sentiment Analysis API
Bisa digunakan dari dashboard atau social media monitoring tool.
"""
import requests
from typing import List, Dict

# API Configuration
API_BASE_URL = "http://localhost:8000"


def predict_single(text: str) -> Dict:
    """
    Prediksi sentimen untuk satu teks.
    
    Args:
        text: Komentar/review
    
    Returns:
        Dict hasil prediksi
    """
    response = requests.post(
        f"{API_BASE_URL}/predict_sentiment",
        json={"text": text}
    )
    response.raise_for_status()
    return response.json()


def predict_batch(texts: List[str]) -> Dict:
    """
    Prediksi sentimen untuk multiple teks.
    
    Args:
        texts: List of komentar/review
    
    Returns:
        Dict dengan results dan total
    """
    response = requests.post(
        f"{API_BASE_URL}/predict_batch",
        json={"texts": texts}
    )
    response.raise_for_status()
    return response.json()


def check_health() -> Dict:
    """Cek status API."""
    response = requests.get(f"{API_BASE_URL}/health")
    response.raise_for_status()
    return response.json()


# Contoh integrasi dengan dashboard
class SentimentDashboard:
    """
    Contoh kelas untuk integrasi dengan dashboard monitoring.
    """
    
    def __init__(self, api_url: str = API_BASE_URL):
        self.api_url = api_url
    
    def analyze_comments(self, comments: List[Dict]) -> List[Dict]:
        """
        Analisis komentar dari berbagai platform.
        
        Args:
            comments: List of dict dengan keys: id, platform, text
        
        Returns:
            List of dict dengan tambahan sentiment info
        """
        texts = [c['text'] for c in comments]
        
        # Batch prediction untuk efisiensi
        result = predict_batch(texts)
        
        # Gabungkan hasil dengan data original
        enriched = []
        for comment, prediction in zip(comments, result['results']):
            enriched.append({
                **comment,
                'sentiment': prediction['predicted_label'],
                'confidence': prediction['confidence_score']
            })
        
        return enriched
    
    def get_sentiment_summary(self, comments: List[Dict]) -> Dict:
        """
        Generate summary statistik sentimen.
        """
        analyzed = self.analyze_comments(comments)
        
        summary = {
            'total': len(analyzed),
            'positive': sum(1 for c in analyzed if c['sentiment'] == 'Positive'),
            'negative': sum(1 for c in analyzed if c['sentiment'] == 'Negative'),
            'neutral': sum(1 for c in analyzed if c['sentiment'] == 'Neutral'),
        }
        
        summary['positive_pct'] = (summary['positive'] / summary['total'] * 100) if summary['total'] > 0 else 0
        summary['negative_pct'] = (summary['negative'] / summary['total'] * 100) if summary['total'] > 0 else 0
        summary['neutral_pct'] = (summary['neutral'] / summary['total'] * 100) if summary['total'] > 0 else 0
        
        return summary


# Contoh penggunaan
if __name__ == "__main__":
    print("="*60)
    print("SENTIMENT API CLIENT EXAMPLE")
    print("="*60)
    
    # 1. Check health
    print("\n1. Checking API health...")
    try:
        health = check_health()
        print(f"   Status: {health}")
    except requests.exceptions.ConnectionError:
        print("   Error: API not running. Start with: python api.py")
        exit(1)
    
    # 2. Single prediction
    print("\n2. Single prediction:")
    text = "Produknya bagus banget! Worth it 👍"
    result = predict_single(text)
    print(f"   Text: {text}")
    print(f"   Result: {result['predicted_label']} (confidence: {result['confidence_score']:.4f})")
    
    # 3. Batch prediction
    print("\n3. Batch prediction:")
    texts = [
        "Kualitasnya jelek banget, kecewa!",
        "Lumayan lah, sesuai harga",
        "Best purchase ever! 💯"
    ]
    batch_result = predict_batch(texts)
    for i, res in enumerate(batch_result['results']):
        print(f"   [{i+1}] {texts[i]}")
        print(f"       -> {res['predicted_label']} ({res['confidence_score']:.4f})")
    
    # 4. Dashboard integration example
    print("\n4. Dashboard integration example:")
    dashboard = SentimentDashboard()
    
    sample_comments = [
        {"id": 1, "platform": "IG", "text": "Love it! ❤️"},
        {"id": 2, "platform": "TT", "text": "Jelek banget, nyesel beli"},
        {"id": 3, "platform": "YT", "text": "Biasa aja sih"},
        {"id": 4, "platform": "GR", "text": "Pelayanan ramah, recommended!"},
        {"id": 5, "platform": "MP", "text": "Barang ga sesuai foto, kecewa"},
    ]
    
    summary = dashboard.get_sentiment_summary(sample_comments)
    print(f"   Total comments: {summary['total']}")
    print(f"   Positive: {summary['positive']} ({summary['positive_pct']:.1f}%)")
    print(f"   Negative: {summary['negative']} ({summary['negative_pct']:.1f}%)")
    print(f"   Neutral: {summary['neutral']} ({summary['neutral_pct']:.1f}%)")

