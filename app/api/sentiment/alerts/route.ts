/**
 * API Route: /api/sentiment/alerts
 * GET  -> Fetches alert configuration + delivery logs for a brand
 * PUT  -> Saves alert threshold, webhook URL, and email settings
 * POST -> Triggers a test alert notification
 */
import { NextRequest, NextResponse } from "next/server"

const AI_API_URL = process.env.SENTRA_AI_API_URL || "http://127.0.0.1:8080"

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const brandName = searchParams.get("brand_name")
    if (!brandName) {
      return NextResponse.json({ error: "brand_name is required" }, { status: 400 })
    }

    const qs = new URLSearchParams({ brand_name: brandName })
    const [cfgRes, logsRes] = await Promise.all([
      fetch(`${AI_API_URL}/alerts/config?${qs.toString()}`),
      fetch(`${AI_API_URL}/alerts/logs?${qs.toString()}`),
    ])

    if (!cfgRes.ok || !logsRes.ok) {
      throw new Error(`AI Alerts API error: ${cfgRes.status}/${logsRes.status}`)
    }

    const [config, logsData] = await Promise.all([cfgRes.json(), logsRes.json()])
    return NextResponse.json({
      config,
      logs: logsData.logs || [],
    })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch alerts" },
      { status: 500 }
    )
  }
}

export async function PUT(request: NextRequest) {
  try {
    const body = await request.json()
    const res = await fetch(`${AI_API_URL}/alerts/config`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      return NextResponse.json(
        { error: errData.detail || `Failed to save alert config (${res.status})` },
        { status: res.status }
      )
    }

    return NextResponse.json(await res.json())
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to save alert config" },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const res = await fetch(`${AI_API_URL}/alerts/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ brand_name: body.brand_name }),
    })

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}))
      return NextResponse.json(
        { error: errData.detail || `Failed to send test alert (${res.status})` },
        { status: res.status }
      )
    }

    return NextResponse.json(await res.json())
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to test alert" },
      { status: 500 }
    )
  }
}
