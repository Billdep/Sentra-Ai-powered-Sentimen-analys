"""
SENTRA - SQLite Persistence Layer (v2.4.0)
===========================================
Menyimpan:
- business_profiles       : Profil bisnis/brand & daftar platform terhubung
- analysis_runs           : Ringkasan metrik setiap sesi analisis (untuk grafik tren)
- run_snapshots           : Payload penuh hasil analisis terakhir (untuk Mobile Home & AI Assistant)
- crisis_events           : Klaster krisis beserta status resolusi
- alert_settings / logs   : Konfigurasi & riwayat notifikasi alert
- assistant_conversations : Sesi & riwayat chat AI Business Assistant
- analysis_jobs           : Status & progress async job analisis
"""

import json
import uuid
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
    """Inisialisasi seluruh skema tabel SQLite jika belum ada."""
    with _get_conn() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS business_profiles (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                brand_name TEXT NOT NULL UNIQUE,
                industry TEXT DEFAULT '',
                positioning TEXT DEFAULT '',
                values_json TEXT DEFAULT '[]',
                platforms_json TEXT DEFAULT '[]',
                default_engine TEXT DEFAULT 'hybrid',
                default_limit_per_platform INTEGER DEFAULT 30,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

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

            CREATE TABLE IF NOT EXISTS run_snapshots (
                run_id INTEGER PRIMARY KEY,
                brand_name TEXT NOT NULL,
                snapshot_json TEXT NOT NULL,
                created_at TEXT NOT NULL,
                FOREIGN KEY (run_id) REFERENCES analysis_runs(id)
            );

            CREATE INDEX IF NOT EXISTS idx_snapshots_brand_created
                ON run_snapshots (brand_name, created_at DESC);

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

            CREATE TABLE IF NOT EXISTS assistant_conversations (
                id TEXT PRIMARY KEY,
                brand_name TEXT NOT NULL,
                title TEXT DEFAULT '',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_conv_brand_updated
                ON assistant_conversations (brand_name, updated_at DESC);

            CREATE TABLE IF NOT EXISTS assistant_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                conversation_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                metadata_json TEXT DEFAULT '{}',
                created_at TEXT NOT NULL,
                FOREIGN KEY (conversation_id) REFERENCES assistant_conversations(id)
            );

            CREATE INDEX IF NOT EXISTS idx_msg_conv
                ON assistant_messages (conversation_id, id ASC);

            CREATE TABLE IF NOT EXISTS analysis_jobs (
                job_id TEXT PRIMARY KEY,
                brand_name TEXT NOT NULL,
                status TEXT NOT NULL,
                stage TEXT NOT NULL,
                progress_pct INTEGER DEFAULT 0,
                message TEXT DEFAULT '',
                run_id INTEGER,
                result_json TEXT,
                error TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_jobs_brand_created
                ON analysis_jobs (brand_name, created_at DESC);
            """
        )


# ==============================================================================
# BUSINESS PROFILES CRUD
# ==============================================================================


def _row_to_profile(r: sqlite3.Row) -> Dict:
    return {
        "id": r["id"],
        "brand_name": r["brand_name"],
        "industry": r["industry"] or "",
        "positioning": r["positioning"] or "",
        "values": json.loads(r["values_json"] or "[]"),
        "platforms": json.loads(r["platforms_json"] or "[]"),
        "default_engine": r["default_engine"] or "hybrid",
        "default_limit_per_platform": int(r["default_limit_per_platform"] or 30),
        "created_at": r["created_at"],
        "updated_at": r["updated_at"],
    }


def list_business_profiles() -> List[Dict]:
    init_db()
    with _get_conn() as conn:
        rows = conn.execute(
            "SELECT * FROM business_profiles ORDER BY updated_at DESC"
        ).fetchall()
    return [_row_to_profile(r) for r in rows]


def get_business_profile(brand_name: str) -> Optional[Dict]:
    init_db()
    with _get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM business_profiles WHERE LOWER(brand_name) = LOWER(?)",
            (brand_name.strip(),),
        ).fetchone()
    return _row_to_profile(row) if row else None


def upsert_business_profile(
    brand_name: str,
    industry: str = "",
    positioning: str = "",
    values: Optional[List[str]] = None,
    platforms: Optional[List[Dict]] = None,
    default_engine: str = "hybrid",
    default_limit_per_platform: int = 30,
) -> Dict:
    init_db()
    now_iso = datetime.now().isoformat()
    clean_name = brand_name.strip()
    values_json = json.dumps(values or [], ensure_ascii=False)
    platforms_json = json.dumps(platforms or [], ensure_ascii=False)

    with _get_conn() as conn:
        existing = conn.execute(
            "SELECT id, brand_name FROM business_profiles WHERE LOWER(brand_name) = LOWER(?)",
            (clean_name,),
        ).fetchone()

        if existing:
            conn.execute(
                """
                UPDATE business_profiles
                SET brand_name = ?, industry = ?, positioning = ?, values_json = ?,
                    platforms_json = ?, default_engine = ?, default_limit_per_platform = ?,
                    updated_at = ?
                WHERE id = ?
                """,
                (
                    clean_name,
                    industry or "",
                    positioning or "",
                    values_json,
                    platforms_json,
                    default_engine or "hybrid",
                    int(default_limit_per_platform or 30),
                    now_iso,
                    existing["id"],
                ),
            )
        else:
            conn.execute(
                """
                INSERT INTO business_profiles (
                    brand_name, industry, positioning, values_json, platforms_json,
                    default_engine, default_limit_per_platform, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    clean_name,
                    industry or "",
                    positioning or "",
                    values_json,
                    platforms_json,
                    default_engine or "hybrid",
                    int(default_limit_per_platform or 30),
                    now_iso,
                    now_iso,
                ),
            )
        conn.commit()
    return get_business_profile(clean_name)


def delete_business_profile(brand_name: str) -> bool:
    init_db()
    with _get_conn() as conn:
        cur = conn.execute(
            "DELETE FROM business_profiles WHERE LOWER(brand_name) = LOWER(?)",
            (brand_name.strip(),),
        )
        conn.commit()
        return cur.rowcount > 0


# ==============================================================================
# ANALYSIS RUNS & SNAPSHOTS
# ==============================================================================


def save_analysis_run(
    brand_name: str,
    brand_industry: str,
    engine_used: str,
    platforms: List[str],
    summary: Dict,
    alert_level: str,
    crisis_history: List[Dict],
) -> Dict:
    """Simpan 1 sesi analisis & upsert klaster krisis ke SQLite."""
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


def save_run_snapshot(run_id: int, brand_name: str, payload: Dict) -> None:
    """Simpan snapshot lengkap hasil /analyze untuk Mobile Home & AI Business Assistant."""
    init_db()
    with _get_conn() as conn:
        conn.execute(
            """
            INSERT INTO run_snapshots (run_id, brand_name, snapshot_json, created_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(run_id) DO UPDATE SET snapshot_json = excluded.snapshot_json
            """,
            (
                int(run_id),
                brand_name,
                json.dumps(payload, ensure_ascii=False),
                datetime.now().isoformat(),
            ),
        )
        conn.commit()


def get_run_snapshot(brand_name: str, run_id: Optional[int] = None) -> Optional[Dict]:
    """Ambil snapshot analisis penuh terbaru (atau berdasarkan run_id tertentu)."""
    init_db()
    with _get_conn() as conn:
        if run_id is not None:
            row = conn.execute(
                "SELECT run_id, snapshot_json, created_at FROM run_snapshots WHERE run_id = ?",
                (int(run_id),),
            ).fetchone()
        else:
            row = conn.execute(
                """
                SELECT run_id, snapshot_json, created_at FROM run_snapshots
                WHERE LOWER(brand_name) = LOWER(?)
                ORDER BY run_id DESC LIMIT 1
                """,
                (brand_name.strip(),),
            ).fetchone()

    if not row:
        return None
    try:
        data = json.loads(row["snapshot_json"])
        data.setdefault("run_id", row["run_id"])
        return data
    except Exception:
        return None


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


# ==============================================================================
# CRISIS EVENTS
# ==============================================================================


def get_crisis_events(brand_name: Optional[str] = None, limit: int = 50) -> List[Dict]:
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


# ==============================================================================
# ALERT SETTINGS & LOGS
# ==============================================================================


def get_alert_settings(brand_name: str) -> Dict:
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


# ==============================================================================
# AI BUSINESS ASSISTANT CONVERSATIONS
# ==============================================================================


def create_or_get_conversation(
    brand_name: str,
    conversation_id: Optional[str] = None,
    title: str = "",
) -> str:
    init_db()
    now_iso = datetime.now().isoformat()
    cid = (conversation_id or "").strip() or f"conv_{uuid.uuid4().hex[:12]}"

    with _get_conn() as conn:
        row = conn.execute(
            "SELECT id FROM assistant_conversations WHERE id = ?",
            (cid,),
        ).fetchone()
        if row:
            conn.execute(
                "UPDATE assistant_conversations SET updated_at = ? WHERE id = ?",
                (now_iso, cid),
            )
        else:
            conn.execute(
                """
                INSERT INTO assistant_conversations (id, brand_name, title, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?)
                """,
                (cid, brand_name.strip(), (title or "Diskusi Bisnis")[:120], now_iso, now_iso),
            )
        conn.commit()
    return cid


def append_assistant_message(
    conversation_id: str,
    role: str,
    content: str,
    metadata: Optional[Dict] = None,
) -> int:
    init_db()
    now_iso = datetime.now().isoformat()
    with _get_conn() as conn:
        cur = conn.execute(
            """
            INSERT INTO assistant_messages (conversation_id, role, content, metadata_json, created_at)
            VALUES (?, ?, ?, ?, ?)
            """,
            (
                conversation_id,
                role,
                content,
                json.dumps(metadata or {}, ensure_ascii=False),
                now_iso,
            ),
        )
        conn.execute(
            "UPDATE assistant_conversations SET updated_at = ? WHERE id = ?",
            (now_iso, conversation_id),
        )
        conn.commit()
        return cur.lastrowid


def get_conversation_messages(conversation_id: str, limit: int = 50) -> List[Dict]:
    init_db()
    with _get_conn() as conn:
        rows = conn.execute(
            """
            SELECT * FROM assistant_messages
            WHERE conversation_id = ?
            ORDER BY id ASC LIMIT ?
            """,
            (conversation_id, limit),
        ).fetchall()

    return [
        {
            "id": r["id"],
            "conversation_id": r["conversation_id"],
            "role": r["role"],
            "content": r["content"],
            "metadata": json.loads(r["metadata_json"] or "{}"),
            "created_at": r["created_at"],
        }
        for r in rows
    ]


def list_conversations(brand_name: Optional[str] = None, limit: int = 20) -> List[Dict]:
    init_db()
    with _get_conn() as conn:
        if brand_name:
            rows = conn.execute(
                """
                SELECT c.*, COUNT(m.id) AS message_count
                FROM assistant_conversations c
                LEFT JOIN assistant_messages m ON m.conversation_id = c.id
                WHERE LOWER(c.brand_name) = LOWER(?)
                GROUP BY c.id
                ORDER BY c.updated_at DESC LIMIT ?
                """,
                (brand_name.strip(), limit),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT c.*, COUNT(m.id) AS message_count
                FROM assistant_conversations c
                LEFT JOIN assistant_messages m ON m.conversation_id = c.id
                GROUP BY c.id
                ORDER BY c.updated_at DESC LIMIT ?
                """,
                (limit,),
            ).fetchall()

    return [
        {
            "id": r["id"],
            "brand_name": r["brand_name"],
            "title": r["title"],
            "message_count": r["message_count"],
            "created_at": r["created_at"],
            "updated_at": r["updated_at"],
        }
        for r in rows
    ]


def delete_conversation(conversation_id: str) -> bool:
    init_db()
    with _get_conn() as conn:
        conn.execute(
            "DELETE FROM assistant_messages WHERE conversation_id = ?",
            (conversation_id,),
        )
        cur = conn.execute(
            "DELETE FROM assistant_conversations WHERE id = ?",
            (conversation_id,),
        )
        conn.commit()
        return cur.rowcount > 0


# ==============================================================================
# ASYNC ANALYSIS JOBS
# ==============================================================================


def create_analysis_job(brand_name: str) -> Dict:
    init_db()
    now_iso = datetime.now().isoformat()
    job_id = f"job_{uuid.uuid4().hex[:14]}"
    with _get_conn() as conn:
        conn.execute(
            """
            INSERT INTO analysis_jobs (
                job_id, brand_name, status, stage, progress_pct, message,
                run_id, result_json, error, created_at, updated_at
            ) VALUES (?, ?, 'queued', 'queued', 0, 'Antrean analisis dibuat...', NULL, NULL, NULL, ?, ?)
            """,
            (job_id, brand_name.strip(), now_iso, now_iso),
        )
        conn.commit()
    return get_analysis_job(job_id)


def update_analysis_job(
    job_id: str,
    status: str,
    stage: str,
    progress_pct: int,
    message: str,
    run_id: Optional[int] = None,
    result: Optional[Dict] = None,
    error: Optional[str] = None,
) -> None:
    init_db()
    now_iso = datetime.now().isoformat()
    result_str = json.dumps(result, ensure_ascii=False) if result is not None else None
    with _get_conn() as conn:
        conn.execute(
            """
            UPDATE analysis_jobs
            SET status = ?, stage = ?, progress_pct = ?, message = ?,
                run_id = COALESCE(?, run_id),
                result_json = COALESCE(?, result_json),
                error = COALESCE(?, error),
                updated_at = ?
            WHERE job_id = ?
            """,
            (
                status,
                stage,
                int(progress_pct),
                message,
                run_id,
                result_str,
                error,
                now_iso,
                job_id,
            ),
        )
        conn.commit()


def get_analysis_job(job_id: str, include_result: bool = True) -> Optional[Dict]:
    init_db()
    with _get_conn() as conn:
        row = conn.execute(
            "SELECT * FROM analysis_jobs WHERE job_id = ?",
            (job_id,),
        ).fetchone()
    if not row:
        return None
    out = {
        "job_id": row["job_id"],
        "brand_name": row["brand_name"],
        "status": row["status"],
        "stage": row["stage"],
        "progress_pct": row["progress_pct"],
        "message": row["message"],
        "run_id": row["run_id"],
        "error": row["error"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }
    if include_result:
        out["result"] = json.loads(row["result_json"]) if row["result_json"] else None
    return out


def list_analysis_jobs(brand_name: Optional[str] = None, limit: int = 10) -> List[Dict]:
    init_db()
    with _get_conn() as conn:
        if brand_name:
            rows = conn.execute(
                """
                SELECT * FROM analysis_jobs
                WHERE LOWER(brand_name) = LOWER(?)
                ORDER BY created_at DESC LIMIT ?
                """,
                (brand_name.strip(), limit),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM analysis_jobs ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()

    return [
        {
            "job_id": r["job_id"],
            "brand_name": r["brand_name"],
            "status": r["status"],
            "stage": r["stage"],
            "progress_pct": r["progress_pct"],
            "message": r["message"],
            "run_id": r["run_id"],
            "error": r["error"],
            "created_at": r["created_at"],
            "updated_at": r["updated_at"],
        }
        for r in rows
    ]
