/**
 * API Route: POST /api/sentiment/assistant
 * Proxies Ask SENTRA AI chat and customer reply generation to the Python AI backend.
 */
import { NextRequest, NextResponse } from "next/server"

const AI_API_URL = process.env.SENTRA_AI_API_URL || "http://127.0.0.1:8080"

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const mode = body.mode === "reply" ? "reply" : "chat"

    if (!body.brand_name) {
      return NextResponse.json(
        { status: "error", message: "brand_name is required" },
        { status: 400 }
      )
    }

    const endpoint = mode === "reply" ? "/assistant/reply" : "/assistant/chat"
    const payload =
      mode === "reply"
        ? {
            brand_name: body.brand_name,
            comment_text: body.comment_text || "",
            platform: body.platform || "",
            issue_label: body.issue_label || "",
            tone: body.tone || "empathetic",
            brand_industry: body.brand_industry || "",
            brand_positioning: body.brand_positioning || "",
            brand_values: body.brand_values || [],
          }
        : {
            brand_name: body.brand_name,
            message: body.message || "",
            conversation_id: body.conversation_id || undefined,
            context_run_id: body.context_run_id || undefined,
            entry_context: body.entry_context || "dashboard",
            focus_issue: body.focus_issue || undefined,
          }

    const aiResponse = await fetch(`${AI_API_URL}${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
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
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Unknown error"
    return NextResponse.json(
      {
        status: "error",
        message: message.includes("fetch failed")
          ? "AI Backend tidak berjalan di http://127.0.0.1:8080"
          : message,
      },
      { status: 503 }
    )
  }
}
