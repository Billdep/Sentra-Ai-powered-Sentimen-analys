"""
SENTRA AI - Auto-Labeled Data Merger
Merges high-confidence pseudo-labeled comments from scraped datasets into
the canonical master cleaned dataset (sentra_dataset_master_cleaned.csv),
ensuring zero duplicates and strict schema compliance.
"""
import os
import sys
import json
import shutil
import hashlib
import pandas as pd
from datetime import datetime

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")
PROCESSED_DIR = os.path.join(DATA_DIR, "processed")
MANIFESTS_DIR = os.path.join(DATA_DIR, "manifests")

def merge_auto_labeled_data(confidence_tier="High"):
    print("=" * 70)
    print("SENTRA AI - MERGING AUTO-LABELED DATA INTO MASTER DATASET")
    print("=" * 70)

    master_path = os.path.join(PROCESSED_DIR, "sentra_dataset_master_cleaned.csv")
    auto_path = os.path.join(PROCESSED_DIR, "scraped_comments_auto_labeled.csv")

    if not os.path.exists(master_path):
        raise FileNotFoundError(f"Master cleaned dataset not found: {master_path}")
    if not os.path.exists(auto_path):
        raise FileNotFoundError(f"Auto-labeled dataset not found: {auto_path}")

    # 1. Backup master dataset if backup does not exist
    backup_path = os.path.join(PROCESSED_DIR, "sentra_dataset_master_cleaned_pre_merge.csv")
    if not os.path.exists(backup_path):
        shutil.copy2(master_path, backup_path)
        print(f"[BACKUP] Created backup of master dataset at:\n  -> {backup_path}")

    # 2. Load datasets
    df_master = pd.read_csv(master_path)
    df_auto = pd.read_csv(auto_path)
    print(f"Current master dataset size: {len(df_master)} records")
    print(f"Total auto-labeled records available: {len(df_auto)} records")

    # 3. Filter for target confidence tier
    df_selected = df_auto[df_auto['confidence_tier'] == confidence_tier].copy().reset_index(drop=True)
    print(f"Filtered for '{confidence_tier}' confidence: {len(df_selected)} records")

    # Class distribution of selected records
    sel_dist = df_selected['predicted_label'].value_counts()
    print("Selected subset distribution:")
    for lbl, cnt in sel_dist.items():
        print(f"  - {lbl:<10}: {cnt:>4} ({cnt/len(df_selected)*100:.1f}%)")

    # 4. Check for duplicate fingerprints against master
    existing_fingerprints = set(df_master['fingerprint'].dropna())
    df_to_add = df_selected[~df_selected['fingerprint'].isin(existing_fingerprints)].copy().reset_index(drop=True)
    duplicates_with_master = len(df_selected) - len(df_to_add)
    if duplicates_with_master > 0:
        print(f"[DEDUP] Excluded {duplicates_with_master} records that already match existing master fingerprints.")

    print(f"Net new records to append: {len(df_to_add)}")

    # 5. Format to match canonical master schema
    # Schema: ["id", "raw_text", "label_sentiment", "platform", "user", "source_dataset", "source_file", "fingerprint"]
    formatted_records = []
    for idx, row in df_to_add.iterrows():
        plat = str(row['platform']).lower()
        formatted_records.append({
            "id": f"SENTRA_AUTOHIGH_{idx+1:04d}",
            "raw_text": row['raw_text'],
            "label_sentiment": row['predicted_label'],
            "platform": plat,
            "user": f"anon_{plat}",
            "source_dataset": "AUTO_PSEUDO_LABEL_HIGH",
            "source_file": row['source_file'],
            "fingerprint": row['fingerprint']
        })

    df_formatted = pd.DataFrame(formatted_records)

    # 6. Merge with Master
    df_combined = pd.concat([df_master, df_formatted], ignore_index=True)
    
    # Strict deduplication check
    before_final_dedup = len(df_combined)
    df_combined = df_combined.drop_duplicates(subset=['fingerprint'], keep='first').reset_index(drop=True)
    after_final_dedup = len(df_combined)
    if before_final_dedup != after_final_dedup:
        print(f"[DEDUP] Removed {before_final_dedup - after_final_dedup} internal duplicate records.")

    print(f"\nNew Combined Master Dataset: {len(df_combined)} rows (added {len(df_combined) - len(df_master)} net new rows).")

    # 7. Distribution Breakdown
    final_dist = df_combined['label_sentiment'].value_counts()
    print("\nUpdated Master Dataset Class Distribution:")
    for lbl, cnt in final_dist.items():
        print(f"  - {lbl:<10}: {cnt:>5} ({cnt/len(df_combined)*100:.2f}%)")

    # 8. Save updated master dataset
    master_cols = ["id", "raw_text", "label_sentiment", "platform", "user", "source_dataset", "source_file", "fingerprint"]
    df_combined = df_combined[master_cols]
    df_combined.to_csv(master_path, index=False, encoding="utf-8")
    print(f"\n[SUCCESS] Saved updated master dataset to:\n  -> {master_path}")

    # 9. Save Merge Manifest
    merge_manifest = {
        "timestamp": datetime.now().isoformat(),
        "previous_count": len(df_master),
        "added_count": len(df_combined) - len(df_master),
        "total_new_count": len(df_combined),
        "confidence_tier_used": confidence_tier,
        "class_distribution_added": sel_dist.to_dict(),
        "new_class_distribution": final_dist.to_dict(),
        "master_sha256": hashlib.sha256(open(master_path, "rb").read()).hexdigest()
    }
    manifest_path = os.path.join(MANIFESTS_DIR, "merge_manifest.json")
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(merge_manifest, f, indent=2)
    print(f"[SAVED] Merge manifest saved to: {manifest_path}")

    return df_combined

if __name__ == "__main__":
    merge_auto_labeled_data()
