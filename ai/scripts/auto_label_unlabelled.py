"""
SENTRA AI - Automated Pseudo-Labeling Pipeline for Unlabelled Scraped Comments
Reads raw scraped comments from Instagram and YouTube dumps, extracts cleaned text,
deduplicates, and automatically predicts 3-class sentiment labels with confidence scoring.
"""
import os
import sys
import re
import json
import joblib
import pandas as pd
import numpy as np
from datetime import datetime

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data")
PROCESSED_DIR = os.path.join(DATA_DIR, "processed")
MODELS_DIR = os.path.join(BASE_DIR, "models")
REPORTS_DIR = os.path.join(DATA_DIR, "reports")

sys.path.insert(0, BASE_DIR)
sys.path.insert(0, os.path.join(BASE_DIR, "scripts"))

from clean_datasets import clean_social_text, make_normalized_fingerprint
from preprocessing import preprocess_text

def run_auto_labeling():
    print("=" * 70)
    print("SENTRA AI - AUTOMATED SENTIMENT LABELING (PSEUDO-LABELING)")
    print("=" * 70)

    # 1. Load trained models
    model_path = os.path.join(MODELS_DIR, "svm_model.joblib")
    vec_path = os.path.join(MODELS_DIR, "tfidf_vectorizer.joblib")
    le_path = os.path.join(MODELS_DIR, "label_encoder.joblib")

    if not (os.path.exists(model_path) and os.path.exists(vec_path) and os.path.exists(le_path)):
        raise FileNotFoundError("Trained model artifacts not found in ai/models/. Run evaluate_model.py first.")

    print("Loading active production sentiment model...")
    model = joblib.load(model_path)
    vectorizer = joblib.load(vec_path)
    label_encoder = joblib.load(le_path)
    print(f"Loaded model successfully. Active classes: {list(label_encoder.classes_)}")

    # Load existing master fingerprints to avoid duplicating what is already in master
    master_path = os.path.join(PROCESSED_DIR, "sentra_dataset_master_cleaned.csv")
    existing_fingerprints = set()
    if os.path.exists(master_path):
        df_master = pd.read_csv(master_path)
        existing_fingerprints = set(df_master['fingerprint'].dropna())
        print(f"Loaded {len(existing_fingerprints)} existing master fingerprints to avoid cross-contamination.")

    # 2. Files to auto-label
    unlabelled_configs = [
        {"file": "IG_Arief Muhammad (378).csv", "platform": "instagram", "text_col": "_ap3a", "tag": "IG_ARIEF"},
        {"file": "IG_KAI Indonesia (232).csv", "platform": "instagram", "text_col": "_ap3a", "tag": "IG_KAI"},
        {"file": "IG_Tulus (336).csv", "platform": "instagram", "text_col": "_ap3a", "tag": "IG_TULUS"},
        {"file": "IG_Turah (280).csv", "platform": "instagram", "text_col": "_ap3a", "tag": "IG_TURAH"},
        {"file": "youtube_ KOMPAS (77).csv", "platform": "youtube", "text_col": "yt-core-attributed-string", "tag": "YT_KOMPAS"},
        {"file": "youtube_ MAY I SEE (160).csv", "platform": "youtube", "text_col": "yt-core-attributed-string", "tag": "YT_MAYISEE"},
        {"file": "youtube_Kementrian Hukum RI.csv", "platform": "youtube", "text_col": "yt-core-attributed-string", "tag": "YT_KEMENKUM"},
        {"file": "youtube_Malaka Project.csv", "platform": "youtube", "text_col": "yt-core-attributed-string", "tag": "YT_MALAKA"},
        {"file": "youtube_Official Inews.csv", "platform": "youtube", "text_col": "yt-core-attributed-string", "tag": "YT_INEWS"},
    ]

    extracted_records = []
    stats_per_file = {}

    for cfg in unlabelled_configs:
        fname = cfg["file"]
        fpath = os.path.join(DATA_DIR, fname)
        if not os.path.exists(fpath):
            print(f"[MISSING] {fname}")
            continue

        try:
            df = pd.read_csv(fpath, on_bad_lines='skip')
            tcol = cfg["text_col"]
            if tcol not in df.columns:
                print(f"[COL_MISSING] Column {tcol} not in {fname}")
                continue

            raw_count = len(df)
            valid_file_count = 0

            for idx, r in df.iterrows():
                raw_val = r[tcol]
                if pd.isna(raw_val):
                    continue

                cleaned_txt = clean_social_text(raw_val)
                # Filter out pure timestamps (e.g. 02:15), single characters, or junk
                if len(cleaned_txt) < 3 or re.match(r'^\d{1,2}:\d{2}$', cleaned_txt.strip()):
                    continue

                fp = make_normalized_fingerprint(cleaned_txt)
                if len(fp) < 2:
                    continue

                extracted_records.append({
                    "raw_text": cleaned_txt,
                    "platform": cfg["platform"],
                    "source_file": fname,
                    "source_tag": cfg["tag"],
                    "fingerprint": fp
                })
                valid_file_count += 1

            stats_per_file[fname] = {"raw_rows": raw_count, "extracted_valid": valid_file_count}
            print(f"[EXTRACTED] {fname:<35}: {valid_file_count:>4}/{raw_count} comments valid.")

        except Exception as e:
            print(f"[ERROR] Failed to read {fname}: {e}")

    df_extracted = pd.DataFrame(extracted_records)
    print(f"\nTotal extracted raw comments: {len(df_extracted)}")

    # 3. Deduplicate
    # Deduplicate against itself
    before_self_dedup = len(df_extracted)
    df_extracted = df_extracted.drop_duplicates(subset=['fingerprint'], keep='first').reset_index(drop=True)
    print(f"Self-deduplication: {before_self_dedup} -> {len(df_extracted)} rows ({before_self_dedup - len(df_extracted)} duplicates removed).")

    # Filter out comments that already exist in the master dataset
    is_new = ~df_extracted['fingerprint'].isin(existing_fingerprints)
    df_new = df_extracted[is_new].copy().reset_index(drop=True)
    print(f"Filtered out {len(df_extracted) - len(df_new)} comments already present in master dataset.")
    print(f"Total genuinely NEW unlabelled comments to annotate: {len(df_new)}")

    # 4. Feature Preprocessing and Batch Inference
    print("\nPreprocessing comments and predicting sentiments with model...")
    processed_texts = [
        preprocess_text(t, emoji_mode="sentiment", use_stemming=False)
        for t in df_new['raw_text']
    ]
    df_new['processed_text'] = processed_texts

    # Filter any empty after preprocess
    non_empty_mask = df_new['processed_text'].str.len() > 0
    df_new = df_new[non_empty_mask].copy().reset_index(drop=True)

    # TF-IDF Transform
    X_tfidf = vectorizer.transform(df_new['processed_text'])

    # Predict class indices & decision scores
    preds_idx = model.predict(X_tfidf)
    predicted_labels = label_encoder.inverse_transform(preds_idx)
    decision_scores = model.decision_function(X_tfidf)

    # Decision function output handling
    confidences = []
    confidence_tiers = []
    
    for i, score_arr in enumerate(decision_scores):
        if isinstance(score_arr, np.ndarray):
            top_score = float(np.max(score_arr))
        else:
            top_score = float(abs(score_arr))
        
        confidences.append(round(top_score, 4))
        if top_score >= 0.50:
            confidence_tiers.append("High")
        elif top_score >= 0.15:
            confidence_tiers.append("Medium")
        else:
            confidence_tiers.append("Low")

    df_new['predicted_label'] = predicted_labels
    df_new['confidence_score'] = confidences
    df_new['confidence_tier'] = confidence_tiers

    # Generate sequential unique IDs
    ids = [f"AUTO_SCRAPE_{i:04d}" for i in range(1, len(df_new) + 1)]
    df_new.insert(0, "id", ids)

    # Reorder columns
    cols_order = [
        "id", "raw_text", "predicted_label", "confidence_score", "confidence_tier",
        "platform", "source_file", "source_tag", "processed_text", "fingerprint"
    ]
    df_new = df_new[cols_order]

    # 5. Save output file
    output_path = os.path.join(PROCESSED_DIR, "scraped_comments_auto_labeled.csv")
    df_new.to_csv(output_path, index=False, encoding="utf-8")
    print(f"\n[SUCCESS] Auto-labeled comments saved to:\n  -> {output_path} ({len(df_new)} rows)")

    # 6. Summary metrics
    label_dist = df_new['predicted_label'].value_counts()
    tier_dist = df_new['confidence_tier'].value_counts()
    plat_dist = df_new['platform'].value_counts()

    print("\n" + "=" * 70)
    print("AUTO-LABELING SUMMARY RESULTS")
    print("=" * 70)
    print(f"Total Comments Labeled : {len(df_new)}")
    
    print("\nLabel Distribution:")
    for lbl, count in label_dist.items():
        print(f"  - {lbl:<10}: {count:>5} ({count/len(df_new)*100:.1f}%)")

    print("\nConfidence Tiers:")
    for tier, count in tier_dist.items():
        print(f"  - {tier:<10}: {count:>5} ({count/len(df_new)*100:.1f}%)")

    print("\nPlatform Breakdown:")
    for plat, count in plat_dist.items():
        print(f"  - {plat:<10}: {count:>5} ({count/len(df_new)*100:.1f}%)")

    # Sample predictions display
    print("\nSample Labeled Predictions:")
    for i in range(min(5, len(df_new))):
        r = df_new.iloc[i]
        print(f"  [{r['platform'].upper()}] \"{r['raw_text'][:55]}...\" -> {r['predicted_label']} (Conf: {r['confidence_score']:.2f}, Tier: {r['confidence_tier']})")

    # Export report summary
    auto_report_path = os.path.join(REPORTS_DIR, "auto_labeling_summary.json")
    summary_data = {
        "timestamp": datetime.now().isoformat(),
        "total_labeled": len(df_new),
        "source_files": stats_per_file,
        "label_distribution": label_dist.to_dict(),
        "confidence_tiers": tier_dist.to_dict(),
        "platform_breakdown": plat_dist.to_dict(),
        "output_file": output_path
    }
    with open(auto_report_path, "w", encoding="utf-8") as f:
        json.dump(summary_data, f, indent=2)

    print(f"Auto-labeling summary manifest saved to: {auto_report_path}")
    return df_new

if __name__ == "__main__":
    run_auto_labeling()
