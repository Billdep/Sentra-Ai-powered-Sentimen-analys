/**
 * API Route: POST /api/sentiment/pr
 * Proxies PR Consultant strategy requests to Python AI backend (POST /pr_recommendation)
 */
import { NextRequest, NextResponse } from "next/server"

const AI_API_URL = process.env.SENTRA_AI_API_URL || "http://127.0.0.1:8080"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()

    if (!body.brand_name) {
      return NextResponse.json(
        { status: "error", message: "brand_name is required" },
        { status: 400 }
      )
    }

    const aiResponse = await fetch(`${AI_API_URL}/pr_recommendation`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        brand_name: body.brand_name,
        brand_industry: body.brand_industry || "",
        brand_positioning: body.brand_positioning || "",
        brand_values: body.brand_values || [],
        positive_count: body.positive_count ?? 0,
        negative_count: body.negative_count ?? 0,
        neutral_count: body.neutral_count ?? 0,
        negative_topics: body.negative_topics || [],
        sample_negative_comments: body.sample_negative_comments || [],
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
        },
        { status: aiResponse.status }
      )
    }

    const aiData = await aiResponse.json()
    return NextResponse.json(aiData)
  } catch (error: any) {
    console.error("PR recommendation error:", error)
    const isFetchError =
      error.message &&
      (error.message.includes("fetch failed") || error.code === "ECONNREFUSED")
    return NextResponse.json(
      {
        status: "error",
        message: isFetchError
          ? "AI Backend tidak berjalan. Pastikan Anda sudah menjalankan 'python api.py' di folder 'ai'."
          : error.message || "Internal server error",
      },
      { status: 500 }
    )
  }
}
