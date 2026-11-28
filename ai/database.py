"""
SENTRA - SQLite Persistence Layer
==================================
Menyimpan riwayat analisis sentimen, status resolusi krisis,
konfigurasi alerting, dan log pengiriman notifikasi secara lokal.
"""

import os
import json
import sqlite3
from pathlib import Path
from datetime import datetime
from typing import List, Dict, Optional

BASE_DIR = Path(__file__).parent
STORAGE_DIR = BASE_DIR / "storage"
DB_PATH = STORAGE_DIR / "sentra.db"


def _get_conn() -> sqlite3.Connection:
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH), timeout=15)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Inisialisasi skema tabel SQLite jika belum ada."""
    with _get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS analysis_runs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                brand_name TEXT NOT NULL,
                brand_industry TEXT DEFAULT '',
                engine_used TEXT DEFAULT 'hybrid',
                platforms_json TEXT DEFAULT '[]',
                total_comments INTEGER DEFAULT 0,
                positive INTEGER DEFAULT 0,
                neutral INTEGER DEFAULT 0,
                negative INTEGER DEFAULT 0,
                positive_ratio REAL DEFAULT 0.0,
                neutral_ratio REAL DEFAULT 0.0,
                negative_ratio REAL DEFAULT 0.0,
                alert_level TEXT DEFAULT 'Low',
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_runs_brand_created
                ON analysis_runs (brand_name, created_at DESC);

            CREATE TABLE IF NOT EXISTS crisis_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_id INTEGER,
                brand_name TEXT NOT NULL,
                issue TEXT NOT NULL,
                platform TEXT NOT NULL,
                mentions INTEGER DEFAULT 1,
                severity TEXT DEFAULT 'Medium',
                status TEXT DEFAULT 'Monitoring',
                resolution TEXT DEFAULT '—',
                source_url TEXT DEFAULT '#',
                date_label TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL,
                FOREIGN KEY (run_id) REFERENCES analysis_runs(id)
            );

            CREATE INDEX IF NOT EXISTS idx_crises_brand_updated
                ON crisis_events (brand_name, updated_at DESC);

            CREATE TABLE IF NOT EXISTS alert_settings (
                brand_name TEXT PRIMARY KEY,
                enabled INTEGER DEFAULT 0,
                negative_threshold_pct REAL DEFAULT 25.0,
                webhook_url TEXT DEFAULT '',
                email_to TEXT DEFAULT '',
                updated_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS alert_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                run_id INTEGER,
                brand_name TEXT NOT NULL,
                alert_level TEXT NOT NULL,
                negative_pct REAL DEFAULT 0.0,
                channel TEXT NOT NULL,
                status TEXT NOT NULL,
                message TEXT DEFAULT '',
                created_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_alert_logs_brand
                ON alert_logs (brand_name, created_at DESC);
            """
        )


def save_analysis_run(
    brand_name: str,
    brand_industry: str,
    engine_used: str,
    platforms: List[str],
    summary: Dict,
    alert_level: str,
    crisis_history: List[Dict],
) -> Dict:
    """
    Simpan 1 sesi analisis & upsert klaster krisis ke SQLite.
    Mengembalikan run_id dan daftar crisis_history yang sudah dilengkapi db_id & status tersimpan.
    """
    init_db()
    now_iso = datetime.now().isoformat()
    date_label = datetime.now().strftime("%b %d, %Y")

    with _get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO analysis_runs (
                brand_name, brand_industry, engine_used, platforms_json,
                total_comments, positive, neutral, negative,
                positive_ratio, neutral_ratio, negative_ratio,
                alert_level, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                brand_name,
                brand_industry or "",
                engine_used or "hybrid",
                json.dumps(platforms),
                int(summary.get("total_comments", 0)),
                int(summary.get("positive", 0)),
                int(summary.get("neutral", 0)),
                int(summary.get("negative", 0)),
                float(summary.get("positive_ratio", 0.0)),
                float(summary.get("neutral_ratio", 0.0)),
                float(summary.get("negative_ratio", 0.0)),
                alert_level,
                now_iso,
            ),
        )
        run_id = cur.lastrowid

        enriched_crises: List[Dict] = []
        for item in crisis_history:
            issue = item.get("issue", "Customer Complaint")
            platform = item.get("platform", "Unknown")
            mentions = int(item.get("mentions", 1))
            severity = item.get("severity", "Medium")
            default_status = item.get("status", "Monitoring")
            source_url = item.get("source_url") or "#"

            # Cek apakah ada record krisis serupa yang masih aktif (belum Resolved)
            existing = conn.execute(
                """
                SELECT id, status, resolution FROM crisis_events
                WHERE LOWER(brand_name) = LOWER(?) AND LOWER(issue) = LOWER(?) AND LOWER(platform) = LOWER(?)
                ORDER BY updated_at DESC LIMIT 1
                """,
                (brand_name, issue, platform),
            ).fetchone()

            if existing and existing["status"] != "Resolved":
                conn.execute(
                    """
                    UPDATE crisis_events
                    SET run_id = ?, mentions = ?, severity = ?, source_url = ?, date_label = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (run_id, mentions, severity, source_url, date_label, now_iso, existing["id"]),
                )
                crisis_id = existing["id"]
                status_val = existing["status"]
                resolution_val = existing["resolution"]
            else:
                c_cur = conn.execute(
                    """
                    INSERT INTO crisis_events (
                        run_id, brand_name, issue, platform, mentions,
                        severity, status, resolution, source_url, date_label,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        run_id,
                        brand_name,
                        issue,
                        platform,
                        mentions,
                        severity,
                        default_status,
                        "—",
                        source_url,
                        date_label,
                        now_iso,
                        now_iso,
                    ),
                )
                crisis_id = c_cur.lastrowid
                status_val = default_status
                resolution_val = "—"

            enriched_crises.append(
                {
                    "id": str(crisis_id),
                    "issue": issue,
                    "platform": platform,
                    "mentions": mentions,
                    "severity": severity,
                    "status": status_val,
                    "date": date_label,
                    "resolution": resolution_val,
                    "source_url": source_url,
                }
            )

        conn.commit()
        return {"run_id": run_id, "crisis_history": enriched_crises}


def get_analysis_runs(brand_name: Optional[str] = None, limit: int = 20) -> List[Dict]:
    """Ambil riwayat run analisis terbaru (urut kronologis naik untuk grafik tren)."""
    init_db()
    with _get_conn() as conn:
        if brand_name:
            rows = conn.execute(
                """
                SELECT * FROM analysis_runs
                WHERE LOWER(brand_name) = LOWER(?)
                ORDER BY id DESC LIMIT ?
                """,
                (brand_name, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM analysis_runs ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()

    result = []
    for r in reversed(rows):
        result.append(
            {
                "id": r["id"],
                "brand_name": r["brand_name"],
                "brand_industry": r["brand_industry"],
                "engine_used": r["engine_used"],
                "platforms": json.loads(r["platforms_json"] or "[]"),
                "total_comments": r["total_comments"],
                "positive": r["positive"],
                "neutral": r["neutral"],
                "negative": r["negative"],
                "positive_ratio": r["positive_ratio"],
                "neutral_ratio": r["neutral_ratio"],
                "negative_ratio": r["negative_ratio"],
                "positive_pct": round(r["positive_ratio"] * 100),
                "neutral_pct": round(r["neutral_ratio"] * 100),
                "negative_pct": round(r["negative_ratio"] * 100),
                "alert_level": r["alert_level"],
                "created_at": r["created_at"],
            }
        )
    return result


def get_crisis_events(brand_name: Optional[str] = None, limit: int = 50) -> List[Dict]:
    """Ambil riwayat krisis yang tersimpan di SQLite."""
    init_db()
    with _get_conn() as conn:
        if brand_name:
            rows = conn.execute(
                """
                SELECT * FROM crisis_events
                WHERE LOWER(brand_name) = LOWER(?)
                ORDER BY updated_at DESC LIMIT ?
                """,
                (brand_name, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM crisis_events ORDER BY updated_at DESC LIMIT ?",
                (limit,),
            ).fetchall()

    return [
        {
            "id": str(r["id"]),
            "issue": r["issue"],
            "platform": r["platform"],
            "mentions": r["mentions"],
            "severity": r["severity"],
            "status": r["status"],
            "date": r["date_label"] or r["created_at"][:10],
            "resolution": r["resolution"],
            "source_url": r["source_url"],
            "updated_at": r["updated_at"],
        }
        for r in rows
    ]


def update_crisis_status(
    crisis_id: int,
    status: str,
    resolution: Optional[str] = None,
) -> Optional[Dict]:
    """Perbarui status & catatan resolusi krisis."""
    init_db()
    now_iso = datetime.now().isoformat()
    with _get_conn() as conn:
        row = conn.execute("SELECT * FROM crisis_events WHERE id = ?", (crisis_id,)).fetchone()
        if not row:
            return None
        new_res = resolution if resolution is not None else row["resolution"]
        conn.execute(
            "UPDATE crisis_events SET status = ?, resolution = ?, updated_at = ? WHERE id = ?",
            (status, new_res, now_iso, crisis_id),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM crisis_events WHERE id = ?", (crisis_id,)).fetchone()

    return {
        "id": str(updated["id"]),
        "issue": updated["issue"],
        "platform": updated["platform"],
        "mentions": updated["mentions"],
        "severity": updated["severity"],
        "status": updated["status"],
        "date": updated["date_label"] or updated["created_at"][:10],
        "resolution": updated["resolution"],
        "source_url": updated["source_url"],
        "updated_at": updated["updated_at"],
    }


def get_alert_settings(brand_name: str) -> Dict:
    """Ambil konfigurasi alert untuk brand tertentu."""
    init_db()
    with _get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM alert_settings WHERE LOWER(brand_name) = LOWER(?)",
            (brand_name,),
        ).fetchone()

    if not row:
        return {
            "brand_name": brand_name,
            "enabled": False,
            "negative_threshold_pct": 25.0,
            "webhook_url": "",
            "email_to": "",
            "updated_at": None,
        }

    return {
        "brand_name": row["brand_name"],
        "enabled": bool(row["enabled"]),
        "negative_threshold_pct": float(row["negative_threshold_pct"]),
        "webhook_url": row["webhook_url"] or "",
        "email_to": row["email_to"] or "",
        "updated_at": row["updated_at"],
    }


def upsert_alert_settings(
    brand_name: str,
    enabled: bool,
    negative_threshold_pct: float,
    webhook_url: str = "",
    email_to: str = "",
) -> Dict:
    """Simpan / update konfigurasi alerting untuk brand."""
    init_db()
    now_iso = datetime.now().isoformat()
    with _get_conn() as conn:
        conn.execute(
            """
            INSERT INTO alert_settings (brand_name, enabled, negative_threshold_pct, webhook_url, email_to, updated_at)
            VALUES (?, ?, ?, ?, ?, ?)
            ON CONFLICT(brand_name) DO UPDATE SET
                enabled = excluded.enabled,
                negative_threshold_pct = excluded.negative_threshold_pct,
                webhook_url = excluded.webhook_url,
                email_to = excluded.email_to,
                updated_at = excluded.updated_at
            """,
            (
                brand_name,
                1 if enabled else 0,
                float(negative_threshold_pct),
                (webhook_url or "").strip(),
                (email_to or "").strip(),
                now_iso,
            ),
        )
        conn.commit()
    return get_alert_settings(brand_name)


def log_alert_event(
    run_id: Optional[int],
    brand_name: str,
    alert_level: str,
    negative_pct: float,
    channel: str,
    status: str,
    message: str,
) -> None:
    """Catat hasil pengiriman alert ke tabel alert_logs."""
    init_db()
    with _get_conn() as conn:
        conn.execute(
            """
            INSERT INTO alert_logs (run_id, brand_name, alert_level, negative_pct, channel, status, message, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run_id,
                brand_name,
                alert_level,
                float(negative_pct),
                channel,
                status,
                message,
                datetime.now().isoformat(),
            ),
        )
        conn.commit()


def get_alert_logs(brand_name: Optional[str] = None, limit: int = 30) -> List[Dict]:
    """Ambil riwayat pengiriman alert."""
    init_db()
    with _get_conn() as conn:
        if brand_name:
            rows = conn.execute(
                """
                SELECT * FROM alert_logs
                WHERE LOWER(brand_name) = LOWER(?)
                ORDER BY id DESC LIMIT ?
                """,
                (brand_name, limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM alert_logs ORDER BY id DESC LIMIT ?",
                (limit,),
            ).fetchall()

    return [
        {
            "id": r["id"],
            "run_id": r["run_id"],
            "brand_name": r["brand_name"],
            "alert_level": r["alert_level"],
            "negative_pct": r["negative_pct"],
            "channel": r["channel"],
            "status": r["status"],
            "message": r["message"],
            "created_at": r["created_at"],
        }
        for r in rows
    ]
