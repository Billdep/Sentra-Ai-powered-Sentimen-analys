"""
SENTRA - Crisis Alerting & Notification Dispatcher
===================================================
Mengirim notifikasi otomatis ketika persentase sentimen negatif melewati ambang batas:
- Webhook HTTP POST (kompatibel dengan Slack, Discord, n8n, Zapier, WhatsApp Gateway)
- Email SMTP (opsional, jika SMTP_HOST, SMTP_USER, SMTP_PASS dikonfigurasi di ai/.env)
"""

import os
import smtplib
from email.mime.text import MIMEText
from typing import Dict, List, Optional
import requests

from database import get_alert_settings, log_alert_event


def _send_webhook(webhook_url: str, payload: Dict) -> tuple[bool, str]:
    try:
        resp = requests.post(webhook_url, json=payload, timeout=10)
        if 200 <= resp.status_code < 300:
            return True, f"Webhook terkirim (HTTP {resp.status_code})"
        return False, f"Webhook gagal (HTTP {resp.status_code}): {resp.text[:120]}"
    except Exception as e:
        return False, f"Webhook error: {str(e)}"


def _send_email(email_to: str, subject: str, body_text: str) -> tuple[bool, str]:
    smtp_host = os.getenv("SMTP_HOST")
    smtp_port = int(os.getenv("SMTP_PORT", "587"))
    smtp_user = os.getenv("SMTP_USER")
    smtp_pass = os.getenv("SMTP_PASS")
    smtp_from = os.getenv("SMTP_FROM") or smtp_user

    if not (smtp_host and smtp_user and smtp_pass):
        return False, "SMTP belum dikonfigurasi di ai/.env (SMTP_HOST, SMTP_USER, SMTP_PASS)."

    try:
        msg = MIMEText(body_text, "plain", "utf-8")
        msg["Subject"] = subject
        msg["From"] = smtp_from
        msg["To"] = email_to

        with smtplib.SMTP(smtp_host, smtp_port, timeout=12) as server:
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.sendmail(smtp_from, [email_to], msg.as_string())
        return True, f"Email terkirim ke {email_to}"
    except Exception as e:
        return False, f"SMTP error: {str(e)}"


def evaluate_and_dispatch_alerts(
    brand_name: str,
    run_id: Optional[int],
    alert_level: str,
    summary: Dict,
    top_issues: List[str],
    force_test: bool = False,
) -> Dict:
    """
    Evaluasi threshold alert untuk brand dan kirim notifikasi jika memenuhi syarat.
    """
    settings = get_alert_settings(brand_name)
    neg_pct = round(float(summary.get("negative_ratio", 0.0)) * 100, 1)
    threshold = float(settings.get("negative_threshold_pct", 25.0))

    if not force_test:
        if not settings.get("enabled"):
            return {"triggered": False, "reason": "Alerting nonaktif untuk brand ini.", "deliveries": []}
        if neg_pct < threshold:
            return {
                "triggered": False,
                "reason": f"Sentimen negatif ({neg_pct}%) masih di bawah ambang ({threshold}%).",
                "deliveries": [],
            }

    issues_text = ", ".join(top_issues[:3]) if top_issues else "Tidak ada klaster isu spesifik"
    text_summary = (
        f"[SENTRA ALERT - {alert_level.upper()}] {brand_name}\n"
        f"Sentimen Negatif: {neg_pct}% ({summary.get('negative', 0)}/{summary.get('total_comments', 0)} komentar)\n"
        f"Isu Teratas: {issues_text}"
    )

    deliveries = []
    webhook_url = settings.get("webhook_url", "").strip()
    email_to = settings.get("email_to", "").strip()

    if webhook_url:
        payload = {
            # Kompatibel dengan Discord ("content"), Slack ("text"), dan custom webhook/WhatsApp gateway
            "content": text_summary,
            "text": text_summary,
            "brand": brand_name,
            "alert_level": alert_level,
            "negative_pct": neg_pct,
            "summary": summary,
            "top_issues": top_issues[:5],
            "is_test": force_test,
        }
        ok, msg = _send_webhook(webhook_url, payload)
        status = "sent" if ok else "failed"
        log_alert_event(run_id, brand_name, alert_level, neg_pct, "webhook", status, msg)
        deliveries.append({"channel": "webhook", "status": status, "message": msg})

    if email_to:
        subject = f"[SENTRA {alert_level}] Peringatan Sentimen {brand_name} ({neg_pct}% Negatif)"
        ok, msg = _send_email(email_to, subject, text_summary)
        status = "sent" if ok else "failed"
        log_alert_event(run_id, brand_name, alert_level, neg_pct, "email", status, msg)
        deliveries.append({"channel": "email", "status": status, "message": msg})

    if not webhook_url and not email_to:
        msg = "Threshold terlampaui, namun Webhook URL dan Email tujuan belum diisi."
        log_alert_event(run_id, brand_name, alert_level, neg_pct, "internal", "logged", msg)
        deliveries.append({"channel": "internal", "status": "logged", "message": msg})

    return {
        "triggered": True,
        "negative_pct": neg_pct,
        "threshold_pct": threshold,
        "deliveries": deliveries,
    }
