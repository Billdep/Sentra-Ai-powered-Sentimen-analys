"""
SENTRA AI - Automated Dataset Validation Script
Validates schemas, missing values, class labels, distribution balance,
and guarantees zero data leakage across Train, Validation, and Test splits.
"""
import os
import sys
import re
import json
import pandas as pd
import numpy as np

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")
PROCESSED_DIR = os.path.join(DATA_DIR, "processed")

EXPECTED_LABELS = {"Positive", "Negative", "Neutral"}
REQUIRED_COLUMNS = ["id", "raw_text", "label_sentiment", "platform", "user", "processed_text"]

def normalize_text_fingerprint(text):
    if pd.isna(text):
        return ""
    t = str(text).lower()
    t = re.sub(r'@[a-z0-9_]+', ' ', t)
    t = re.sub(r'#[a-z0-9_]+', ' ', t)
    t = re.sub(r'[^a-z0-9\s]', ' ', t)
    return ' '.join(t.split())

def validate_pipeline_datasets():
    print("=" * 70)
    print("SENTRA AI - AUTOMATED DATASET VALIDATION SUITE")
    print("=" * 70)

    errors = []
    warnings = []

    files_to_check = {
        "master": os.path.join(PROCESSED_DIR, "sentra_dataset_master_cleaned.csv"),
        "ready": os.path.join(PROCESSED_DIR, "sentra_training_ready.csv"),
        "train": os.path.join(PROCESSED_DIR, "train.csv"),
        "val": os.path.join(PROCESSED_DIR, "val.csv"),
        "test": os.path.join(PROCESSED_DIR, "test.csv")
    }

    # 1. Check file existence
    dfs = {}
    for key, path in files_to_check.items():
        if not os.path.exists(path):
            errors.append(f"Missing required dataset: {path}")
            print(f"[FAIL] Missing {key}: {path}")
        else:
            try:
                df = pd.read_csv(path)
                dfs[key] = df
                print(f"[PASS] Found {key:<7}: {len(df):>5} rows at {os.path.basename(path)}")
            except Exception as e:
                errors.append(f"Error reading {path}: {e}")
                print(f"[FAIL] Unreadable {key}: {e}")

    if len(dfs) < len(files_to_check):
        print(f"\n[CRITICAL] {len(errors)} files missing. Cannot proceed with schema checks.")
        return False

    # 2. Check schemas and nulls
    for key in ["ready", "train", "val", "test"]:
        df = dfs[key]
        # Check required columns
        missing_cols = [c for c in REQUIRED_COLUMNS if c not in df.columns]
        if missing_cols:
            errors.append(f"[{key}] Missing required columns: {missing_cols}")
            print(f"[FAIL] [{key}] Missing columns: {missing_cols}")
        else:
            print(f"[PASS] [{key}] Schema contains all required columns: {REQUIRED_COLUMNS}")

        # Check nulls
        null_counts = df[REQUIRED_COLUMNS].isna().sum()
        has_nulls = null_counts[null_counts > 0]
        if len(has_nulls) > 0:
            errors.append(f"[{key}] Contains nulls in critical columns: {has_nulls.to_dict()}")
            print(f"[FAIL] [{key}] Found nulls: {has_nulls.to_dict()}")
        else:
            print(f"[PASS] [{key}] Zero nulls in all required columns.")

        # Check label domain
        labels_found = set(df['label_sentiment'].unique())
        invalid_labels = labels_found - EXPECTED_LABELS
        if invalid_labels:
            errors.append(f"[{key}] Contains invalid labels: {invalid_labels}")
            print(f"[FAIL] [{key}] Invalid labels found: {invalid_labels}")
        else:
            print(f"[PASS] [{key}] Valid label domain: {labels_found}")

    # 3. Check split distribution proportions
    n_train = len(dfs["train"])
    n_val = len(dfs["val"])
    n_test = len(dfs["test"])
    total_split = n_train + n_val + n_test

    train_pct = n_train / total_split * 100
    val_pct = n_val / total_split * 100
    test_pct = n_test / total_split * 100

    print(f"\nSplit Proportions: Train={train_pct:.1f}%, Val={val_pct:.1f}%, Test={test_pct:.1f}%")
    if not (78.0 <= train_pct <= 82.0 and 9.0 <= val_pct <= 11.0 and 9.0 <= test_pct <= 11.0):
        errors.append(f"Split proportions outside expected 80/10/10 target: {train_pct:.1f}/{val_pct:.1f}/{test_pct:.1f}")
        print("[FAIL] Split proportion check failed.")
    else:
        print("[PASS] Split proportions within acceptable tolerance (80/10/10).")

    # 4. Check class stratification consistency
    print("\nClass Distributions across splits:")
    for key in ["train", "val", "test"]:
        df = dfs[key]
        dist = df['label_sentiment'].value_counts(normalize=True).to_dict()
        dist_str = ", ".join([f"{k}: {v*100:.1f}%" for k, v in dist.items()])
        print(f"  [{key:<5}] {dist_str}")

    # Check that proportions don't deviate by > 3% across splits
    train_dist = dfs["train"]['label_sentiment'].value_counts(normalize=True)
    for key in ["val", "test"]:
        curr_dist = dfs[key]['label_sentiment'].value_counts(normalize=True)
        for lbl in EXPECTED_LABELS:
            diff = abs(train_dist.get(lbl, 0) - curr_dist.get(lbl, 0)) * 100
            if diff > 3.0:
                warnings.append(f"Class '{lbl}' distribution in [{key}] deviates by {diff:.2f}% from train set.")

    # 5. Check Leakage between splits
    print("\nChecking for data leakage between partitions...")
    train_texts = set(dfs["train"]['raw_text'].apply(normalize_text_fingerprint))
    val_texts = set(dfs["val"]['raw_text'].apply(normalize_text_fingerprint))
    test_texts = set(dfs["test"]['raw_text'].apply(normalize_text_fingerprint))

    overlap_tr_val = train_texts.intersection(val_texts)
    overlap_tr_te = train_texts.intersection(test_texts)
    overlap_val_te = val_texts.intersection(test_texts)

    if overlap_tr_val:
        errors.append(f"Data leakage detected between Train and Val: {len(overlap_tr_val)} overlapping samples!")
        print(f"[FAIL] Train-Val overlap: {len(overlap_tr_val)} samples!")
    if overlap_tr_te:
        errors.append(f"Data leakage detected between Train and Test: {len(overlap_tr_te)} overlapping samples!")
        print(f"[FAIL] Train-Test overlap: {len(overlap_tr_te)} samples!")
    if overlap_val_te:
        errors.append(f"Data leakage detected between Val and Test: {len(overlap_val_te)} overlapping samples!")
        print(f"[FAIL] Val-Test overlap: {len(overlap_val_te)} samples!")

    if not (overlap_tr_val or overlap_tr_te or overlap_val_te):
        print("[PASS] LEAKAGE AUDIT: Exactly ZERO text overlap between Train, Val, and Test splits.")

    print("\n" + "=" * 70)
    print("VALIDATION SUMMARY")
    print("=" * 70)
    if warnings:
        print(f"Warnings ({len(warnings)}):")
        for w in warnings:
            print(f"  - {w}")

    if errors:
        print(f"FAILED with {len(errors)} error(s):")
        for e in errors:
            print(f"  - {e}")
        return False
    else:
        print("ALL DATASET CHECKS PASSED SUCCESSFULLY (100% HEALTHY & VALID).")
        return True

if __name__ == "__main__":
    success = validate_pipeline_datasets()
    sys.exit(0 if success else 1)
