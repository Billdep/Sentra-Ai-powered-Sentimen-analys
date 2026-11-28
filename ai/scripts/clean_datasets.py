"""
SENTRA AI - Reproducible Data Cleaning Pipeline
Standardizes raw datasets, removes encoding artifacts, strips metadata tags,
resolves label mappings, eliminates cross-file duplicates, and exports
the canonical master cleaned dataset.
"""
import os
import sys
import re
import json
import hashlib
import pandas as pd
import numpy as np
from datetime import datetime

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")
PROCESSED_DIR = os.path.join(DATA_DIR, "processed")
QUARANTINE_DIR = os.path.join(DATA_DIR, "quarantine")
MANIFESTS_DIR = os.path.join(DATA_DIR, "manifests")

os.makedirs(PROCESSED_DIR, exist_ok=True)
os.makedirs(QUARANTINE_DIR, exist_ok=True)
os.makedirs(MANIFESTS_DIR, exist_ok=True)

# Documented Label Standardization Map
LABEL_STANDARDIZATION = {
    "positive": "Positive",
    "positif": "Positive",
    "pos": "Positive",
    "2": "Positive",
    "2.0": "Positive",
    "negative": "Negative",
    "negatif": "Negative",
    "neg": "Negative",
    "0": "Negative",
    "0.0": "Negative",
    "neutral": "Neutral",
    "netral": "Neutral",
    "neu": "Neutral",
    "1": "Neutral",
    "1.0": "Neutral",
}

def clean_social_text(text):
    """
    Cleans noise while PRESERVING emojis and emoticons essential for sentiment analysis.
    """
    if pd.isna(text):
        return ""
    t = str(text)
    # 1. Clean mojibake encoding artifacts
    t = t.replace('Ö', '').replace('≤', '').replace('Ã°Å¸â€ Â¥', '')
    # 2. Clean artificial dataset placeholder tags
    t = re.sub(r'<(URL|USER_MENTION|USERNAME|PROVIDER_NAME|PRODUCT_NAME)>', ' ', t, flags=re.IGNORECASE)
    # 3. Clean trailing underscores on hashtags (e.g., #BOIKOT_ -> #BOIKOT)
    t = re.sub(r'#([A-Za-z0-9]+)_+\b', r'#\1', t)
    # 4. Remove leading retweet marker
    t = re.sub(r'^\s*RT\s*:?\s*', '', t, flags=re.IGNORECASE)
    # 5. Clean whitespace
    t = re.sub(r'\s+', ' ', t).strip()
    return t

def extract_username(text, default_user):
    if pd.isna(text):
        return default_user
    m = re.search(r'@([A-Za-z0-9_]+)', str(text))
    return "@" + m.group(1) if m else default_user

def make_normalized_fingerprint(text):
    """Normalized fingerprint for duplicate detection and leakage prevention."""
    if pd.isna(text):
        return ""
    t = str(text).lower()
    t = re.sub(r'@[a-z0-9_]+', ' ', t)
    t = re.sub(r'#[a-z0-9_]+', ' ', t)
    t = re.sub(r'[^a-z0-9\s]', ' ', t)
    return ' '.join(t.split())

def run_cleaning_pipeline():
    print("=" * 70)
    print("SENTRA AI - DATA CLEANING & CANONICAL MASTER BUILDER")
    print("=" * 70)

    # 1. Quarantine Unlabelled Scrapes
    unlabelled_files = [
        ("IG_Arief Muhammad (378).csv", "instagram", "_ap3a"),
        ("IG_KAI Indonesia (232).csv", "instagram", "_ap3a"),
        ("IG_Tulus (336).csv", "instagram", "_ap3a"),
        ("IG_Turah (280).csv", "instagram", "_ap3a"),
        ("youtube_ KOMPAS (77).csv", "youtube", "yt-core-attributed-string"),
        ("youtube_ MAY I SEE (160).csv", "youtube", "yt-core-attributed-string"),
        ("youtube_Kementrian Hukum RI.csv", "youtube", "yt-core-attributed-string"),
        ("youtube_Malaka Project.csv", "youtube", "yt-core-attributed-string"),
        ("youtube_Official Inews.csv", "youtube", "yt-core-attributed-string"),
    ]

    quarantine_manifest = []
    for fname, plat, tcol in unlabelled_files:
        fpath = os.path.join(DATA_DIR, fname)
        if os.path.exists(fpath):
            try:
                df_raw = pd.read_csv(fpath, on_bad_lines='skip')
                quarantine_manifest.append({
                    "filename": fname,
                    "platform": plat,
                    "text_column": tcol,
                    "raw_rows": len(df_raw),
                    "reason": "Unlabelled web scrape (lacks ground truth sentiment labels)"
                })
            except Exception as e:
                print(f"Error reading unlabelled file {fname}: {e}")

    quarantine_df = pd.DataFrame(quarantine_manifest)
    quarantine_csv = os.path.join(QUARANTINE_DIR, "unlabelled_scrapes_manifest.csv")
    quarantine_df.to_csv(quarantine_csv, index=False, encoding="utf-8")
    print(f"[QUARANTINE] {len(quarantine_manifest)} unlabelled files cataloged in {quarantine_csv}")

    # 2. Ingest Ground Truth Labeled Sources
    # We ingest from original raw files + curated UMKM sentences + balanced neutral additions
    # to avoid double-counting dataset_sentiment.csv and sentra_dataset_cleaned.csv!
    sources = [
        {
            "name": "TW_CELL",
            "file": "dataset_tweet_sentiment_cellular_service_provider.csv",
            "platform": "twitter",
            "text_col": "Text Tweet",
            "label_col": "Sentiment",
            "user_col": None
        },
        {
            "name": "TW_TV",
            "file": "dataset_tweet_sentimen_tayangan_tv.csv",
            "platform": "twitter",
            "text_col": "Text Tweet",
            "label_col": "Sentiment",
            "user_col": None
        },
        {
            "name": "IG_CYBERBULLY",
            "file": "dataset_komentar_instagram_cyberbullying.csv",
            "platform": "instagram",
            "text_col": "Instagram Comment Text",
            "label_col": "Sentiment",
            "user_col": None
        },
        {
            "name": "TW_FILM",
            "file": "dataset_tweet_sentiment_opini_film.csv",
            "platform": "twitter",
            "text_col": "Text Tweet",
            "label_col": "Sentiment",
            "user_col": None
        },
        {
            "name": "TW_PILKADA",
            "file": "dataset_tweet_sentiment_pilkada_DKI_2017.csv",
            "platform": "twitter",
            "text_col": "Text Tweet",
            "label_col": "Sentiment",
            "user_col": None
        },
        {
            "name": "SENTRA_BALANCED_ADDITIONS",
            "file": "sentra_dataset_balanced_3class.csv",
            "platform": "multi_platform",
            "text_col": "raw_text",
            "label_col": "label_sentiment",
            "user_col": "user",
            # Only ingest UMKM reviews and NEU_ADD neutral sentences from here,
            # since TW_CELL, TW_TV, IG_CYBERBULLY are already ingested above!
            "filter_id_prefix": ["UMKM_", "NEU_ADD_"]
        }
    ]

    all_cleaned_records = []
    quarantined_invalids = []
    source_stats = {}

    for src in sources:
        fname = src["file"]
        fpath = os.path.join(DATA_DIR, fname)
        if not os.path.exists(fpath):
            print(f"[MISSING] Source file not found: {fname}")
            continue

        df = pd.read_csv(fpath, on_bad_lines='skip')
        tcol = src["text_col"]
        lcol = src["label_col"]

        # Filter if prefix specified
        if "filter_id_prefix" in src and "id" in df.columns:
            prefixes = tuple(src["filter_id_prefix"])
            df = df[df['id'].astype(str).str.startswith(prefixes)].copy()

        initial_count = len(df)
        kept_count = 0
        dropped_null = 0
        dropped_unmapped = 0

        for idx, row in df.iterrows():
            raw_t = row.get(tcol, None)
            raw_l = row.get(lcol, None)
            
            # Check empty
            if pd.isna(raw_t) or pd.isna(raw_l):
                quarantined_invalids.append({
                    "source": src["name"],
                    "file": fname,
                    "raw_text": str(raw_t),
                    "raw_label": str(raw_l),
                    "reason": "Missing text or label"
                })
                dropped_null += 1
                continue

            cleaned_t = clean_social_text(raw_t)
            if len(cleaned_t) < 2:
                quarantined_invalids.append({
                    "source": src["name"],
                    "file": fname,
                    "raw_text": str(raw_t),
                    "raw_label": str(raw_l),
                    "reason": "Empty or sub-character text after cleaning"
                })
                dropped_null += 1
                continue

            # Standardize label
            l_key = str(raw_l).strip().lower()
            std_label = LABEL_STANDARDIZATION.get(l_key, None)
            if not std_label:
                # Try keyword fallback
                if any(k in l_key for k in ['pos', 'good', 'bagus', 'baik']):
                    std_label = "Positive"
                elif any(k in l_key for k in ['neg', 'bad', 'buruk', 'jelek']):
                    std_label = "Negative"
                elif any(k in l_key for k in ['neu', 'netral']):
                    std_label = "Neutral"

            if not std_label:
                quarantined_invalids.append({
                    "source": src["name"],
                    "file": fname,
                    "raw_text": cleaned_t,
                    "raw_label": str(raw_l),
                    "reason": f"Unrecognized label '{raw_l}'"
                })
                dropped_unmapped += 1
                continue

            # User & Platform
            user = row.get(src["user_col"], None) if src.get("user_col") else None
            if not user or pd.isna(user):
                user = extract_username(cleaned_t, f"anon_{src['platform']}")

            platform = row.get("platform", src["platform"]) if "platform" in df.columns else src["platform"]
            fingerprint = make_normalized_fingerprint(cleaned_t)

            all_cleaned_records.append({
                "source_dataset": src["name"],
                "source_file": fname,
                "raw_text": cleaned_t,
                "label_sentiment": std_label,
                "platform": str(platform),
                "user": str(user),
                "fingerprint": fingerprint
            })
            kept_count += 1

        source_stats[src["name"]] = {
            "initial": initial_count,
            "kept": kept_count,
            "dropped_null": dropped_null,
            "dropped_unmapped": dropped_unmapped
        }
        print(f"[LOADED] {src['name']:<25}: {kept_count:>5}/{initial_count} records kept.")

    raw_pool_df = pd.DataFrame(all_cleaned_records)
    print(f"\nTotal collected pre-dedup records: {len(raw_pool_df)}")

    # 3. Detect and Resolve Label Conflicts
    conflicts = []
    conflict_fingerprints = set()
    grouped = raw_pool_df.groupby('fingerprint')['label_sentiment'].unique()
    for fp, labels in grouped.items():
        if len(labels) > 1 and fp != '':
            conflict_fingerprints.add(fp)

    if conflict_fingerprints:
        print(f"[WARNING] Detected {len(conflict_fingerprints)} fingerprints with conflicting labels!")
        conflicting_rows = raw_pool_df[raw_pool_df['fingerprint'].isin(conflict_fingerprints)]
        conflicts_csv = os.path.join(QUARANTINE_DIR, "conflicts_quarantined.csv")
        conflicting_rows.to_csv(conflicts_csv, index=False, encoding="utf-8")
        print(f"[QUARANTINE] Quarantined {len(conflicting_rows)} conflicting records to {conflicts_csv}")
        # Exclude from master
        raw_pool_df = raw_pool_df[~raw_pool_df['fingerprint'].isin(conflict_fingerprints)].copy()

    # Save invalid/null quarantined
    if quarantined_invalids:
        invalids_df = pd.DataFrame(quarantined_invalids)
        invalids_csv = os.path.join(QUARANTINE_DIR, "invalid_null_records.csv")
        invalids_df.to_csv(invalids_csv, index=False, encoding="utf-8")
        print(f"[QUARANTINE] {len(invalids_df)} null/invalid records saved to {invalids_csv}")

    # 4. Strict Deduplication by Normalized Fingerprint
    print("\nPerforming deterministic deduplication...")
    before_dedup = len(raw_pool_df)
    # Sort so ground truth sources have priority over derived
    source_priority = {
        "TW_CELL": 1, "TW_TV": 1, "IG_CYBERBULLY": 1, "TW_FILM": 1, "TW_PILKADA": 1,
        "SENTRA_BALANCED_ADDITIONS": 2
    }
    raw_pool_df['priority'] = raw_pool_df['source_dataset'].map(source_priority).fillna(99)
    raw_pool_df = raw_pool_df.sort_values(by=['priority', 'source_dataset']).reset_index(drop=True)

    master_df = raw_pool_df.drop_duplicates(subset=['fingerprint'], keep='first').copy()
    master_df = master_df.drop(columns=['priority']).reset_index(drop=True)
    after_dedup = len(master_df)
    print(f"Deduplication complete: {before_dedup} -> {after_dedup} rows ({before_dedup - after_dedup} duplicates removed).")

    # 5. Assign Canonical IDs
    ids = []
    prefix_counts = {}
    for _, row in master_df.iterrows():
        src = row["source_dataset"]
        prefix_counts[src] = prefix_counts.get(src, 0) + 1
        ids.append(f"SENTRA_{src}_{prefix_counts[src]:04d}")

    master_df.insert(0, "id", ids)

    # Reorder columns
    master_cols = ["id", "raw_text", "label_sentiment", "platform", "user", "source_dataset", "source_file", "fingerprint"]
    master_df = master_df[master_cols]

    # Save Master Cleaned Dataset
    master_csv = os.path.join(PROCESSED_DIR, "sentra_dataset_master_cleaned.csv")
    master_df.to_csv(master_csv, index=False, encoding="utf-8")
    print(f"\n[SUCCESS] Canonical Master Dataset created at:\n  -> {master_csv} ({len(master_df)} rows)")

    # Print Class Distribution
    dist = master_df['label_sentiment'].value_counts()
    print("\nFinal Class Distribution in Master Cleaned Dataset:")
    for label, count in dist.items():
        print(f"  - {label:<10}: {count:>5} ({count/len(master_df)*100:.2f}%)")

    # Save Data Processing Manifest
    manifest_data = {
        "pipeline_name": "Sentra AI Data Cleaning Pipeline",
        "timestamp": datetime.now().isoformat(),
        "input_sources": sources,
        "source_statistics": source_stats,
        "pre_dedup_records": before_dedup,
        "canonical_records": after_dedup,
        "duplicates_removed": before_dedup - after_dedup,
        "conflicting_fingerprints_quarantined": len(conflict_fingerprints),
        "class_distribution": dist.to_dict(),
        "output_file": master_csv,
        "output_sha256": hashlib.sha256(open(master_csv, "rb").read()).hexdigest()
    }

    manifest_json = os.path.join(MANIFESTS_DIR, "data_processing_manifest.json")
    with open(manifest_json, "w", encoding="utf-8") as f:
        json.dump(manifest_data, f, indent=2)
    print(f"Data processing manifest saved to {manifest_json}")

    return master_df

if __name__ == "__main__":
    run_cleaning_pipeline()
