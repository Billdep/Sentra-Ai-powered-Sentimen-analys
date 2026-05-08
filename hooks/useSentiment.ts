/**
 * Hook untuk Sentiment Analysis
 */
import { useState, useCallback } from 'react';

interface SentimentResult {
  predicted_label: 'Positive' | 'Negative' | 'Neutral';
  confidence_score: number;
  all_scores: Record<string, number>;
  processed_text: string;
  original_text: string;
}

interface BatchResult {
  results: SentimentResult[];
  total: number;
}

export function useSentiment() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Prediksi single text
  const predictSentiment = useCallback(async (text: string): Promise<SentimentResult | null> => {
    setLoading(true);
    setError(null);
    
    try {
      const res = await fetch('/api/sentiment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      
      if (!res.ok) throw new Error('Failed to analyze');
      
      return await res.json();
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  // Prediksi batch texts
  const predictBatch = useCallback(async (texts: string[]): Promise<BatchResult | null> => {
    setLoading(true);
    setError(null);
    
    try {
      const res = await fetch('/api/sentiment/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ texts }),
      });
      
      if (!res.ok) throw new Error('Failed to analyze');
      
      return await res.json();
    } catch (err: any) {
      setError(err.message);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  return { predictSentiment, predictBatch, loading, error };
}

