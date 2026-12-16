"""
SENTRA AI - Cleaning & Merging Pipeline (IGAR + Tokopedia 2025 + SmSA IndoNLU)
================================================================================
Menggabungkan dan membersihkan 3 dataset sentimen Bahasa Indonesia:
1. IGAR (ai/data/Rating_labeled.csv)
2. Tokopedia Product Reviews 2025 (ai/data/tokopedia_product_reviews_2025.csv)
3. SmSA IndoNLU (ai/data/smsa/{train,valid,test}_preprocess.tsv)

Output di ai/data/processed/:
- sentra_3datasets_cleaned_full.csv      : Seluruh data bersih unik (~400rb+ baris)
- sentra_3datasets_balanced_30k.csv      : 30.000 baris seimbang (10rb/kelas, prioritas keberagaman sumber)
- sentra_3datasets_cleaning_report.json  : Ringkasan audit cleaning untuk dokumentasi/laporan
"""

import os
import sys
import json
from datetime import datetime
from typing import Dict, List
import pandas as pd

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.dirname(SCRIPT_DIR)
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)

# Reuse fungsi cleaning dari clean_igar_dataset agar konsisten tanpa duplikasi logika
from clean_igar_dataset import clean_for_indobert, clean_for_svm, HAS_LETTER_RE

DATA_DIR = os.path.join(BASE_DIR, "data")
PROCESSED_DIR = os.path.join(DATA_DIR, "processed")
os.makedirs(PROCESSED_DIR, exist_ok=True)

LABEL_MAP: Dict[str, str] = {
    "negative": "Negative",
    "negatif": "Negative",
    "0": "Negative",
    "neutral": "Neutral",
    "netral": "Neutral",
    "1": "Neutral",
    "positive": "Positive",
    "positif": "Positive",
    "2": "Positive",
}


def _standardize_label(raw) -> str:
    if pd.isna(raw):
        return ""
    return LABEL_MAP.get(str(raw).strip().lower(), "")


def load_igar() -> pd.DataFrame:
    path = os.path.join(DATA_DIR, "Rating_labeled.csv")
    if not os.path.exists(path):
        raise FileNotFoundError(f"IGAR dataset tidak ditemukan: {path}")
    df = pd.read_csv(
        path,
        usecols=["content", "labelScoreBase"],
        encoding="utf-8",
        on_bad_lines="skip",
    )
    df = df.dropna(subset=["content", "labelScoreBase"]).copy()
    df["raw_text"] = df["content"].astype(str)
    df["label"] = df["labelScoreBase"].map(_standardize_label)
    df["source"] = "igar"
    return df[df["label"] != ""][["source", "raw_text", "label"]]


def load_tokopedia() -> pd.DataFrame:
    path = os.path.join(DATA_DIR, "tokopedia_product_reviews_2025.csv")
    if not os.path.exists(path):
        raise FileNotFoundError(f"Tokopedia dataset tidak ditemukan: {path}")
    df = pd.read_csv(
        path,
        usecols=["review_text", "sentiment_label"],
        encoding="utf-8",
        on_bad_lines="skip",
    )
    df = df.dropna(subset=["review_text", "sentiment_label"]).copy()
    df["raw_text"] = df["review_text"].astype(str)
    df["label"] = df["sentiment_label"].map(_standardize_label)
    df["source"] = "tokopedia"
    return df[df["label"] != ""][["source", "raw_text", "label"]]


def load_smsa() -> pd.DataFrame:
    smsa_dir = os.path.join(DATA_DIR, "smsa")
    frames: List[pd.DataFrame] = []
    for split_name, fname in (
        ("smsa_train", "train_preprocess.tsv"),
        ("smsa_valid", "valid_preprocess.tsv"),
        ("smsa_test", "test_preprocess.tsv"),
    ):
        fpath = os.path.join(smsa_dir, fname)
        if not os.path.exists(fpath):
            raise FileNotFoundError(f"SmSA file tidak ditemukan: {fpath}")
        df = pd.read_csv(fpath, sep="\t", header=None, names=["raw_text", "raw_label"], encoding="utf-8")
        df = df.dropna(subset=["raw_text", "raw_label"]).copy()
        df["raw_text"] = df["raw_text"].astype(str)
        df["label"] = df["raw_label"].map(_standardize_label)
        df["source"] = split_name
        frames.append(df[df["label"] != ""][["source", "raw_text", "label"]])
    return pd.concat(frames, ignore_index=True)


def build_balanced_subset(df_full: pd.DataFrame, per_class: int = 10000, seed: int = 42) -> pd.DataFrame:
    """
    Buat subset seimbang (Negative/Neutral/Positive masing-masing `per_class` baris)
    dengan memprioritaskan variasi dari SmSA dan Tokopedia sebelum melengkapi dari IGAR.
    """
    parts: List[pd.DataFrame] = []
    for lbl in ("Negative", "Neutral", "Positive"):
        cls_df = df_full[df_full["label"] == lbl]
        target = min(len(cls_df), per_class)

        # Ambil dulu sampel dari SmSA dan Tokopedia (dibatasi maks 35% per sumber agar tetap beragam)
        smsa_grp = cls_df[cls_df["source"].str.startswith("smsa")]
        toko_grp = cls_df[cls_df["source"] == "tokopedia"]
        igar_grp = cls_df[cls_df["source"] == "igar"]

        take_smsa = min(len(smsa_grp), int(target * 0.35))
        take_toko = min(len(toko_grp), int(target * 0.35))
        rem = target - take_smsa - take_toko
        take_igar = min(len(igar_grp), rem)

        chosen = []
        if take_smsa > 0:
            chosen.append(smsa_grp.sample(n=take_smsa, random_state=seed))
        if take_toko > 0:
            chosen.append(toko_grp.sample(n=take_toko, random_state=seed))
        if take_igar > 0:
            chosen.append(igar_grp.sample(n=take_igar, random_state=seed))

        # Jika masih kurang (misal total baris < target), lengkapi dari sisa kelas
        taken_df = pd.concat(chosen, ignore_index=True) if chosen else cls_df.iloc[0:0]
        if len(taken_df) < target:
            remaining_pool = cls_df.drop(index=taken_df.index, errors="ignore")
            need = min(len(remaining_pool), target - len(taken_df))
            if need > 0:
                taken_df = pd.concat([taken_df, remaining_pool.sample(n=need, random_state=seed)], ignore_index=True)

        parts.append(taken_df)

    return (
        pd.concat(parts, ignore_index=True)
        .sample(frac=1.0, random_state=seed)
        .reset_index(drop=True)
    )


def main():
    print("=" * 72)
    print("SENTRA AI - CLEANING & MERGING (IGAR + TOKOPEDIA 2025 + SmSA)")
    print("=" * 72)

    print("[1/6] Memuat ketiga dataset...")
    df_igar = load_igar()
    df_toko = load_tokopedia()
    df_smsa = load_smsa()
    print(f"      - IGAR      : {len(df_igar):,} baris")
    print(f"      - Tokopedia : {len(df_toko):,} baris")
    print(f"      - SmSA      : {len(df_smsa):,} baris")

    df = pd.concat([df_igar, df_toko, df_smsa], ignore_index=True)
    raw_total = len(df)
    print(f"      Total gabungan mentah: {raw_total:,} baris")

    print("[2/6] Membersihkan teks (IndoBERT & SVM)...")
    df["text"] = df["raw_text"].map(clean_for_indobert)
    df["text_svm"] = df["text"].map(clean_for_svm)

    print("[3/6] Memfilter teks pendek atau tanpa huruf...")
    valid_mask = (
        (df["text"].str.len() >= 3)
        & (df["text_svm"].str.len() >= 2)
        & (df["text"].str.contains(HAS_LETTER_RE))
    )
    before_filter = len(df)
    df = df[valid_mask].copy()
    dropped_short = before_filter - len(df)
    print(f"      Tersisa {len(df):,} baris (dibuang: {dropped_short:,})")

    print("[4/6] Menghapus konflik label lintas dataset & duplikat...")
    df["dedup_key"] = df["text"].str.lower()
    label_nunique = df.groupby("dedup_key")["label"].transform("nunique")
    conflict_rows = int((label_nunique > 1).sum())
    df = df[label_nunique == 1].copy()

    before_dedup = len(df)
    df = df.drop_duplicates(subset=["dedup_key"], keep="first").copy()
    dropped_dups = before_dedup - len(df)
    print(f"      Konflik label dibuang : {conflict_rows:,} baris")
    print(f"      Duplikat eksak dibuang: {dropped_dups:,} baris")
    print(f"      Total bersih unik     : {len(df):,} baris")

    df_full = df[["source", "text", "text_svm", "label"]].reset_index(drop=True)
    full_dist = df_full["label"].value_counts().to_dict()
    source_dist = df_full["source"].value_counts().to_dict()
    print(f"      Distribusi label      : {full_dist}")
    print(f"      Distribusi sumber     : {source_dist}")

    print("[5/6] Membuat subset seimbang 30K (source-aware)...")
    df_balanced = build_balanced_subset(df_full, per_class=10000, seed=42)
    bal_dist = df_balanced["label"].value_counts().to_dict()
    bal_src_dist = df_balanced["source"].value_counts().to_dict()
    print(f"      Balanced 30K label    : {bal_dist}")
    print(f"      Balanced 30K sumber   : {bal_src_dist}")

    print("[6/6] Menyimpan hasil ke ai/data/processed/...")
    full_out = os.path.join(PROCESSED_DIR, "sentra_3datasets_cleaned_full.csv")
    bal_out = os.path.join(PROCESSED_DIR, "sentra_3datasets_balanced_30k.csv")
    report_out = os.path.join(PROCESSED_DIR, "sentra_3datasets_cleaning_report.json")

    df_full.to_csv(full_out, index=False, encoding="utf-8")
    df_balanced.to_csv(bal_out, index=False, encoding="utf-8")

    report = {
        "timestamp": datetime.now().isoformat(),
        "raw_counts": {
            "igar": len(df_igar),
            "tokopedia": len(df_toko),
            "smsa": len(df_smsa),
            "total": raw_total,
        },
        "dropped_short_or_noise_rows": dropped_short,
        "dropped_label_conflict_rows": conflict_rows,
        "dropped_duplicate_rows": dropped_dups,
        "clean_unique_rows": len(df_full),
        "clean_class_distribution": full_dist,
        "clean_source_distribution": source_dist,
        "balanced_30k_rows": len(df_balanced),
        "balanced_30k_class_distribution": bal_dist,
        "balanced_30k_source_distribution": bal_src_dist,
        "outputs": {
            "full_csv": full_out,
            "full_size_mb": round(os.path.getsize(full_out) / (1024 * 1024), 2),
            "balanced_csv": bal_out,
            "balanced_size_mb": round(os.path.getsize(bal_out) / (1024 * 1024), 2),
        },
    }
    with open(report_out, "w", encoding="utf-8") as f:
        json.dump(report, f, indent=2, ensure_ascii=False)

    print(f"      - {full_out} ({report['outputs']['full_size_mb']} MB)")
    print(f"      - {bal_out} ({report['outputs']['balanced_size_mb']} MB)")
    print(f"      - {report_out}")


if __name__ == "__main__":
    main()
