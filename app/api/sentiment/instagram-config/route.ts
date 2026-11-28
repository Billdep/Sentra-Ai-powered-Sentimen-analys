/**
 * API Route: /api/sentiment/instagram-config
 * GET  -> Reads masked Instagram sessionid / csrftoken & rate-limit configuration
 * POST -> Saves Instagram sessionid, csrftoken, and polite rate-limit settings to backend ai/.env
 */
import { NextRequest, NextResponse } from "next/server"

const AI_API_URL = process.env.SENTRA_AI_API_URL || "http://127.0.0.1:8080"

export async function GET() {
  try {
    const res = await fetch(`${AI_API_URL}/config/instagram`)
    if (!res.ok) {
      throw new Error(`AI API error: ${res.status}`)
    }
    return NextResponse.json(await res.json())
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to read Instagram config" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const res = await fetch(`${AI_API_URL}/config/instagram`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      return NextResponse.json(
        { error: errData.detail || `Failed to save Instagram config (${res.status})` },
        { status: res.status }
      )
    }
    return NextResponse.json(await res.json())
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to save Instagram config" },
      { status: 500 }
    )
  }
}
