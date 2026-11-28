"""
SENTRA AI - Training-Ready Dataset Builder and Leakage-Free Splitter
Builds sentra_training_ready.csv from master cleaned dataset, validates
preprocessing viability, and creates stratified, leakage-free Train/Val/Test splits.
"""
import os
import sys
import json
import hashlib
import pandas as pd
import numpy as np
from sklearn.model_selection import StratifiedShuffleSplit

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE_DIR)

from preprocessing import preprocess_text

DATA_DIR = os.path.join(BASE_DIR, "data")
PROCESSED_DIR = os.path.join(DATA_DIR, "processed")
MANIFESTS_DIR = os.path.join(DATA_DIR, "manifests")

RANDOM_SEED = 42

def build_training_ready_data():
    print("=" * 70)
    print("SENTRA AI - TRAINING-READY DATASET BUILDER & SPLITTER")
    print("=" * 70)

    master_path = os.path.join(PROCESSED_DIR, "sentra_dataset_master_cleaned.csv")
    if not os.path.exists(master_path):
        raise FileNotFoundError(f"Master cleaned dataset not found: {master_path}")

    df_master = pd.read_csv(master_path)
    print(f"Loaded master cleaned dataset: {len(df_master)} rows")

    # 1. Validate that preprocessing produces valid tokens
    print("Validating preprocessing viability across all samples...")
    processed_texts = []
    valid_indices = []

    for idx, row in df_master.iterrows():
        raw_text = str(row['raw_text'])
        # Run standard Sentra preprocessor (use_stemming=False matches train.py line 320)
        proc = preprocess_text(raw_text, emoji_mode="sentiment", use_stemming=False)
        if len(proc.strip()) > 0:
            processed_texts.append(proc)
            valid_indices.append(idx)
        else:
            print(f"[EXCLUDE] Text produced empty tokens after preprocessing: {raw_text[:40]}")
        if len(valid_indices) % 500 == 0:
            print(f"  Processed {len(valid_indices)}/{len(df_master)} samples...")

    df_ready = df_master.loc[valid_indices].copy()
    df_ready['processed_text'] = processed_texts
    print(f"Viable training-ready records: {len(df_ready)} / {len(df_master)}")

    # 2. Check for duplicate processed_text (tokens collision)
    token_duplicates = df_ready.duplicated(subset=['processed_text'], keep='first')
    if token_duplicates.sum() > 0:
        print(f"[DEDUP] Removing {token_duplicates.sum()} records with duplicate processed tokens...")
        df_ready = df_ready[~token_duplicates].copy().reset_index(drop=True)

    print(f"Final distinct training-ready samples: {len(df_ready)}")

    # Save sentra_training_ready.csv
    ready_cols = ["id", "raw_text", "label_sentiment", "platform", "user", "source_dataset", "processed_text"]
    training_ready_path = os.path.join(PROCESSED_DIR, "sentra_training_ready.csv")
    df_ready[ready_cols].to_csv(training_ready_path, index=False, encoding="utf-8")
    print(f"[SAVED] Training-ready dataset: {training_ready_path} ({len(df_ready)} rows)")

    # 3. Stratified Leakage-Free Splitting (80% Train, 10% Validation, 10% Test)
    print("\nCreating Stratified 80 / 10 / 10 Train/Validation/Test splits...")
    
    # First split: 80% Train, 20% Temp (Val + Test)
    sss1 = StratifiedShuffleSplit(n_splits=1, test_size=0.20, random_state=RANDOM_SEED)
    train_idx, temp_idx = next(sss1.split(df_ready, df_ready['label_sentiment']))

    train_df = df_ready.iloc[train_idx].copy().reset_index(drop=True)
    temp_df = df_ready.iloc[temp_idx].copy().reset_index(drop=True)

    # Second split: 50% Val, 50% Test of the remaining 20% -> 10% Val, 10% Test
    sss2 = StratifiedShuffleSplit(n_splits=1, test_size=0.50, random_state=RANDOM_SEED)
    val_idx, test_idx = next(sss2.split(temp_df, temp_df['label_sentiment']))

    val_df = temp_df.iloc[val_idx].copy().reset_index(drop=True)
    test_df = temp_df.iloc[test_idx].copy().reset_index(drop=True)

    print(f"  - Train Partition     : {len(train_df):>5} rows ({len(train_df)/len(df_ready)*100:.1f}%)")
    print(f"  - Validation Partition: {len(val_df):>5} rows ({len(val_df)/len(df_ready)*100:.1f}%)")
    print(f"  - Test Partition      : {len(test_df):>5} rows ({len(test_df)/len(df_ready)*100:.1f}%)")

    # 4. Strict Leakage Verification
    train_fps = set(train_df['fingerprint'])
    val_fps = set(val_df['fingerprint'])
    test_fps = set(test_df['fingerprint'])

    leak_train_val = train_fps.intersection(val_fps)
    leak_train_test = train_fps.intersection(test_fps)
    leak_val_test = val_fps.intersection(test_fps)

    if leak_train_val or leak_train_test or leak_val_test:
        raise ValueError(f"CRITICAL LEAKAGE DETECTED! Overlaps: Train-Val={len(leak_train_val)}, Train-Test={len(leak_train_test)}, Val-Test={len(leak_val_test)}")
    else:
        print("[VERIFIED] Zero text overlap between Train, Validation, and Test sets!")

    # 5. Export Split CSVs
    train_path = os.path.join(PROCESSED_DIR, "train.csv")
    val_path = os.path.join(PROCESSED_DIR, "val.csv")
    test_path = os.path.join(PROCESSED_DIR, "test.csv")

    train_df[ready_cols].to_csv(train_path, index=False, encoding="utf-8")
    val_df[ready_cols].to_csv(val_path, index=False, encoding="utf-8")
    test_df[ready_cols].to_csv(test_path, index=False, encoding="utf-8")

    print(f"[SAVED] Train CSV : {train_path}")
    print(f"[SAVED] Val CSV   : {val_path}")
    print(f"[SAVED] Test CSV  : {test_path}")

    # 6. Save Split Manifest
    split_manifest = {
        "random_seed": RANDOM_SEED,
        "split_ratio": {"train": 0.80, "val": 0.10, "test": 0.10},
        "counts": {
            "total_ready": len(df_ready),
            "train": len(train_df),
            "val": len(val_df),
            "test": len(test_df)
        },
        "class_distributions": {
            "train": train_df['label_sentiment'].value_counts().to_dict(),
            "val": val_df['label_sentiment'].value_counts().to_dict(),
            "test": test_df['label_sentiment'].value_counts().to_dict()
        },
        "file_hashes": {
            "sentra_training_ready_sha256": hashlib.sha256(open(training_ready_path, "rb").read()).hexdigest(),
            "train_sha256": hashlib.sha256(open(train_path, "rb").read()).hexdigest(),
            "val_sha256": hashlib.sha256(open(val_path, "rb").read()).hexdigest(),
            "test_sha256": hashlib.sha256(open(test_path, "rb").read()).hexdigest()
        },
        "zero_leakage_verified": True
    }

    manifest_path = os.path.join(MANIFESTS_DIR, "split_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(split_manifest, f, indent=2)
    print(f"[SAVED] Split manifest saved to: {manifest_path}")

    return df_ready, train_df, val_df, test_df

if __name__ == "__main__":
    build_training_ready_data()
