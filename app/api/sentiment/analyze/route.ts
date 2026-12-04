/**
 * API Route: POST /api/sentiment/analyze
 * Proxies requests to Python AI backend for sentiment analysis
 */
import { NextRequest, NextResponse } from "next/server"

const AI_API_URL = process.env.SENTRA_AI_API_URL || "http://127.0.0.1:8080"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    // Validate required fields
    if (!body.brand_name) {
      return NextResponse.json(
        { status: "error", message: "brand_name is required" },
        { status: 400 }
      )
    }

    if (!body.platforms || body.platforms.length === 0) {
      return NextResponse.json(
        { status: "error", message: "platforms array is required" },
        { status: 400 }
      )
    }

    // Anti-bot cap: batasi maksimal komentar per platform (default 12, maks 20)
    const safeLimit = Math.max(1, Math.min(Number(body.limit_per_platform) || 12, 20))

    // Forward request to Python AI API
    const aiResponse = await fetch(`${AI_API_URL}/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        brand_name: body.brand_name,
        platforms: body.platforms,
        limit_per_platform: safeLimit,
        engine: body.engine || "hybrid",
        brand_industry: body.brand_industry || "",
        brand_positioning: body.brand_positioning || "",
        brand_values: body.brand_values || [],
        api_key: body.api_key,
        model: body.model,
      }),
    })

    if (!aiResponse.ok) {
      const errorData = await aiResponse.json().catch(() => ({}))
      return NextResponse.json(
        {
          status: "error",
          message: errorData.detail || `AI API error: ${aiResponse.status}`,
          details: errorData,
        },
        { status: aiResponse.status }
      )
    }

    // Python API sudah return format yang benar, langsung pass through
    const aiData = await aiResponse.json()
    
    // Log untuk debug
    console.log("AI API Response summary:", aiData.summary)

    return NextResponse.json(aiData)
  } catch (error: any) {
    console.error("Sentiment analyze error:", error)
    const isFetchError = error.message && (error.message.includes("fetch failed") || error.code === "ECONNREFUSED")
    return NextResponse.json(
      {
        status: "error",
        message: isFetchError 
          ? "AI Backend tidak berjalan. Pastikan Anda sudah menjalankan 'python api.py' di folder 'ai'." 
          : (error.message || "Internal server error"),
        details: process.env.NODE_ENV === "development" ? error.stack : undefined,
      },
      { status: 500 }
    )
  }
}
