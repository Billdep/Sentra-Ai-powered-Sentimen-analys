/**
 * API Route: /api/sentiment/history
 * GET  -> Fetches persisted SQLite analysis runs & crisis events for a brand
 * PATCH -> Updates a persisted crisis status and resolution note
 */
import { NextRequest, NextResponse } from "next/server"

const AI_API_URL = process.env.SENTRA_AI_API_URL || "http://127.0.0.1:8080"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const brandName = searchParams.get("brand_name") || ""
    const limit = searchParams.get("limit") || "20"
    const qs = new URLSearchParams()
    if (brandName) qs.set("brand_name", brandName)
    qs.set("limit", limit)

    const [runsRes, crisesRes] = await Promise.all([
      fetch(`${AI_API_URL}/history/runs?${qs.toString()}`),
      fetch(`${AI_API_URL}/history/crises?${qs.toString()}`),
    ])

    if (!runsRes.ok || !crisesRes.ok) {
      throw new Error(`AI History API error: ${runsRes.status}/${crisesRes.status}`)
    }

    const [runsData, crisesData] = await Promise.all([runsRes.json(), crisesRes.json()])
    return NextResponse.json({
      runs: runsData.runs || [],
      crises: crisesData.crises || [],
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch history" },
      { status: 500 }
    )
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json()
    if (!body.id || !body.status) {
      return NextResponse.json(
        { error: "id and status are required" },
        { status: 400 }
      )
    }

    const res = await fetch(`${AI_API_URL}/history/crises/${encodeURIComponent(body.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status: body.status,
        resolution: body.resolution,
      }),
    })

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      return NextResponse.json(
        { error: errData.detail || `Failed to update crisis (${res.status})` },
        { status: res.status }
      )
    }

    return NextResponse.json(await res.json())
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to update crisis" },
      { status: 500 }
    )
  }
}
