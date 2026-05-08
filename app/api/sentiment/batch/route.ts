/**
 * API Route untuk Batch Sentiment Analysis
 */
import { NextRequest, NextResponse } from 'next/server';

const AI_API_URL = process.env.SENTRA_AI_API_URL || 'http://127.0.0.1:8080';

// POST /api/sentiment/batch - Prediksi sentimen multiple texts
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    
    const response = await fetch(`${AI_API_URL}/predict_batch`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts: body.texts }),
    });
    
    if (!response.ok) {
      throw new Error(`AI API error: ${response.status}`);
    }
    
    const data = await response.json();
    return NextResponse.json(data);
    
  } catch (error: any) {
    const isFetchError = error.message && (error.message.includes("fetch failed") || error.code === "ECONNREFUSED")
    return NextResponse.json(
      { error: isFetchError 
          ? "AI Backend tidak berjalan. Pastikan Anda sudah menjalankan 'python api.py' di folder 'ai'." 
          : (error.message || 'Failed to analyze sentiment') },
      { status: 500 }
    );
  }
}

