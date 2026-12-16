"""
SENTRA AI - Cleaning Pipeline untuk Dataset IGAR (Rating_labeled.csv)
=====================================================================
Membersihkan dataset IGAR (Indonesian Government App Review Dataset) sebelum
diupload ke Google Colab untuk training SVM & IndoBERT.

Langkah cleaning:
1. Memuat kolom relevan (app, content, score, labelScoreBase).
2. Menghapus baris dengan teks/label kosong (null).
3. Pembersihan teks:
   - text      : cleaning ringan untuk IndoBERT (hapus URL, mention, kontrol/mojibake,
                 normalisasi huruf berulang, rapikan spasi; pertahankan tanda baca & konteks).
   - text_svm  : cleaning + normalisasi slang Indonesia untuk TF-IDF + SVM
                 (mempertahankan kata negasi agar makna sentimen tidak terbalik).
4. Menghapus teks kosong/terlalu pendek (< 3 karakter atau tanpa huruf).
5. Menghapus konflik label (teks sama persis dengan label berbeda) & deduplikasi
   untuk mencegah data leakage antara train/val/test.
6. Menyimpan:
   - ai/data/processed/igar_cleaned_full.csv          (seluruh data bersih unik)
   - ai/data/processed/igar_cleaned_balanced_30k.csv  (30.000 baris seimbang, siap Colab)
   - ai/data/processed/igar_cleaning_report.json      (ringkasan audit cleaning untuk laporan)
"""

import os
import sys
import re
import json
from datetime import datetime
import pandas as pd

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

DATA_DIR = os.path.join(BASE_DIR, "data")
PROCESSED_DIR = os.path.join(DATA_DIR, "processed")
INPUT_PATH = os.path.join(DATA_DIR, "Rating_labeled.csv")

os.makedirs(PROCESSED_DIR, exist_ok=True)

# Import SLANG_DICT dari modul preprocessing SENTRA agar konsisten dengan inference
try:
    from preprocessing import SLANG_DICT as SENTRA_SLANG
except Exception:
    SENTRA_SLANG = {}

SLANG_DICT = {
    **SENTRA_SLANG,
    "apk": "aplikasi",
    "app": "aplikasi",
    "apps": "aplikasi",
    "eror": "error",
    "lemot": "lambat",
    "lelet": "lambat",
    "login": "masuk",
    "update": "perbarui",
    "updet": "perbarui",
    "susah": "sulit",
    "ribet": "rumit",
    "bgt": "sangat",
    "banget": "sangat",
}

URL_RE = re.compile(r"https?://\S+|www\.\S+", flags=re.IGNORECASE)
MENTION_RE = re.compile(r"@\w+")
HASHTAG_RE = re.compile(r"#(\w+)")
ELONG_RE = re.compile(r"(.)\1{2,}")
CTRL_RE = re.compile(r"[\x00-\x1f\x7f-\x9f\u200b-\u200f\ufeff]")
NON_WORD_SVM_RE = re.compile(r"[^\w\s!?]")
DIGIT_RE = re.compile(r"\d+")
SPACE_RE = re.compile(r"\s+")
HAS_LETTER_RE = re.compile(r"[a-zA-Z]")


def clean_for_indobert(text: str) -> str:
    """Cleaning ringan untuk IndoBERT agar struktur kalimat & konteks terjaga."""
    t = str(text)
    t = CTRL_RE.sub(" ", t)
    t = URL_RE.sub(" ", t)
    t = MENTION_RE.sub(" ", t)
    t = HASHTAG_RE.sub(r"\1", t)
    t = ELONG_RE.sub(r"\1\1", t)
    t = SPACE_RE.sub(" ", t).strip()
    return t


def clean_for_svm(text_bert: str) -> str:
    """Cleaning + normalisasi slang untuk TF-IDF + SVM."""
    t = text_bert.lower()
    t = DIGIT_RE.sub(" ", t)
    t = NON_WORD_SVM_RE.sub(" ", t)
    words = [SLANG_DICT.get(w, w) for w in t.split()]
    return " ".join(words)


def main():
    if not os.path.exists(INPUT_PATH):
        raise FileNotFoundError(f"Dataset tidak ditemukan di: {INPUT_PATH}")

    print("=" * 70)
    print("SENTRA AI - CLEANING DATASET IGAR (Rating_labeled.csv)")
    print("=" * 70)

    print(f"[1/6] Membaca {INPUT_PATH}...")
    df = pd.read_csv(
        INPUT_PATH,
        usecols=["app", "content", "score", "labelScoreBase"],
        encoding="utf-8",
        on_bad_lines="skip",
    )
    raw_count = len(df)
    print(f"      Total baris mentah: {raw_count:,}")

    # 2. Drop null
    df = df.dropna(subset=["content", "labelScoreBase"]).copy()
    after_dropna = len(df)
    dropped_null = raw_count - after_dropna
    print(f"[2/6] Drop null -> tersisa {after_dropna:,} (dibuang: {dropped_null:,})")

    # Standarisasi label
    valid_labels = {"Negative", "Neutral", "Positive"}
    df["label"] = df["labelScoreBase"].astype(str).str.strip()
    df = df[df["label"].isin(valid_labels)].copy()

    # 3. Cleaning teks
    print("[3/6] Membersihkan teks (IndoBERT & SVM)...")
    df["text"] = df["content"].map(clean_for_indobert)
    df["text_svm"] = df["text"].map(clean_for_svm)

    # 4. Filter teks terlalu pendek / tanpa huruf
    valid_mask = (
        (df["text"].str.len() >= 3)
        & (df["text_svm"].str.len() >= 2)
        & (df["text"].str.contains(HAS_LETTER_RE))
    )
    before_short = len(df)
    df = df[valid_mask].copy()
    dropped_short = before_short - len(df)
    print(f"[4/6] Filter teks pendek/non-huruf -> tersisa {len(df):,} (dibuang: {dropped_short:,})")

    # 5. Resolusi konflik label & deduplikasi
    print("[5/6] Menghapus konflik label & duplikat...")
    df["dedup_key"] = df["text"].str.lower()

    # Cari teks yang punya >1 label berbeda (label conflict)
    label_nunique = df.groupby("dedup_key")["label"].transform("nunique")
    conflict_rows = int((label_nunique > 1).sum())
    df = df[label_nunique == 1].copy()

    before_dedup = len(df)
    df = df.drop_duplicates(subset=["dedup_key"], keep="first").copy()
    dropped_dups = before_dedup - len(df)
    print(f"      Konflik label dibuang : {conflict_rows:,} baris")
    print(f"      Duplikat eksak dibuang: {dropped_dups:,} baris")
    print(f"      Total bersih unik     : {len(df):,} baris")

    # Pilih kolom final
    final_cols = ["app", "score", "text", "text_svm", "label"]
    df_full = df[final_cols].reset_index(drop=True)

    full_dist = df_full["label"].value_counts().to_dict()
    print(f"      Distribusi bersih     : {full_dist}")

    # 6. Simpan hasil full & versi balanced 30k untuk Google Colab
    full_out = os.path.join(PROCESSED_DIR, "igar_cleaned_full.csv")
    df_full.to_csv(full_out, index=False, encoding="utf-8")

    samples_per_class = 10000
    balanced_parts = []
    for lbl in ["Negative", "Neutral", "Positive"]:
        grp = df_full[df_full["label"] == lbl]
        n = min(len(grp), samples_per_class)
        balanced_parts.append(grp.sample(n=n, random_state=42))
    df_balanced = (
        pd.concat(balanced_parts, ignore_index=True)
        .sample(frac=1, random_state=42)
        .reset_index(drop=True)
    )
    balanced_out = os.path.join(PROCESSED_DIR, "igar_cleaned_balanced_30k.csv")
    df_balanced.to_csv(balanced_out, index=False, encoding="utf-8")

    # Simpan laporan audit cleaning (JSON)
    report = {
        "timestamp": datetime.now().isoformat(),
        "source_file": "ai/data/Rating_labeled.csv",
        "raw_rows": raw_count,
        "dropped_null_rows": dropped_null,
        "dropped_short_or_noise_rows": dropped_short,
        "dropped_label_conflict_rows": conflict_rows,
        "dropped_duplicate_rows": dropped_dups,
        "clean_unique_rows": len(df_full),
        "clean_class_distribution": full_dist,
        "clean_app_distribution": df_full["app"].value_counts().to_dict(),
        "balanced_colab_rows": len(df_balanced),
        "balanced_class_distribution": df_balanced["label"].value_counts().to_dict(),
        "outputs": {
            "full_csv": "ai/data/processed/igar_cleaned_full.csv",
            "full_size_mb": round(os.path.getsize(full_out) / (1024 * 1024), 2),
            "balanced_csv": "ai/data/processed/igar_cleaned_balanced_30k.csv",
            "balanced_size_mb": round(os.path.getsize(balanced_out) / (1024 * 1024), 2),
        },
    }
    report_out = os.path.join(PROCESSED_DIR, "igar_cleaning_report.json")
    with open(report_out, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)

    print("[6/6] Selesai! File tersimpan:")
    print(f"      - {full_out} ({report['outputs']['full_size_mb']} MB)")
    print(f"      - {balanced_out} ({report['outputs']['balanced_size_mb']} MB)")
    print(f"      - {report_out}")


if __name__ == "__main__":
    main()
