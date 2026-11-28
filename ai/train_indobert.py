"""
SENTRA AI - Fine-Tuning IndoBERT untuk Sentiment Analysis
==========================================================
Skrip ini melakukan fine-tuning model IndoBERT (indobenchmark/indobert-base-p1)
pada dataset sentimen Sentra untuk mencapai akurasi >= 92%.

IndoBERT adalah model Transformer berbasis BERT yang di-pretrain khusus pada
korpus bahasa Indonesia (Indo4B), sehingga memahami konteks kalimat, negasi,
sarkasme, dan nuansa bahasa gaul/medsos Indonesia jauh lebih baik daripada TF-IDF.

Cara menjalankan:
    pip install transformers torch datasets scikit-learn
    python train_indobert.py

Output:
    ai/models/indobert/       <- folder model fine-tuned
    ai/models/indobert_tokenizer/  <- folder tokenizer
"""

import os
import sys
import json
import numpy as np
import pandas as pd
from datetime import datetime

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

# Pastikan library yang dibutuhkan tersedia
try:
    import torch
    from torch.utils.data import Dataset, DataLoader
    from transformers import (
        AutoTokenizer,
        AutoModelForSequenceClassification,
        TrainingArguments,
        Trainer,
        EarlyStoppingCallback,
    )
    from sklearn.model_selection import train_test_split
    from sklearn.metrics import (
        accuracy_score, f1_score, classification_report, confusion_matrix
    )
except ImportError as e:
    print(f"[ERROR] Library tidak tersedia: {e}")
    print("Jalankan: pip install transformers torch datasets scikit-learn")
    sys.exit(1)


# ==============================================================================
# Configuration
# ==============================================================================
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
MODELS_DIR = os.path.join(BASE_DIR, "models")
INDOBERT_MODEL_DIR = os.path.join(MODELS_DIR, "indobert")
INDOBERT_TOKENIZER_DIR = os.path.join(MODELS_DIR, "indobert_tokenizer")

os.makedirs(INDOBERT_MODEL_DIR, exist_ok=True)
os.makedirs(INDOBERT_TOKENIZER_DIR, exist_ok=True)

# Model pretrained
MODEL_NAME = "indobenchmark/indobert-base-p1"

# Label mapping
LABEL2ID = {"Negative": 0, "Neutral": 1, "Positive": 2}
ID2LABEL = {v: k for k, v in LABEL2ID.items()}
NUM_LABELS = len(LABEL2ID)

# Training hyperparameters
MAX_LENGTH = 96
BATCH_SIZE = 16
GRADIENT_ACCUMULATION_STEPS = 2
LEARNING_RATE = 2e-5
NUM_EPOCHS = 4
WARMUP_RATIO = 0.1
WEIGHT_DECAY = 0.01
RANDOM_STATE = 42

# Import dari pipeline yang sudah ada
from config import DATASETS, LABEL_MAP, INCLUDE_SYNTHETIC
from preprocessing import is_neutral_inquiry


# ==============================================================================
# Dataset Class
# ==============================================================================
class SentimentDataset(Dataset):
    """PyTorch Dataset untuk sentiment analysis."""
    def __init__(self, texts, labels, tokenizer, max_length=MAX_LENGTH):
        self.texts = texts
        self.labels = labels
        self.tokenizer = tokenizer
        self.max_length = max_length

    def __len__(self):
        return len(self.texts)

    def __getitem__(self, idx):
        text = str(self.texts[idx])
        label = self.labels[idx]

        encoding = self.tokenizer(
            text,
            max_length=self.max_length,
            padding='max_length',
            truncation=True,
            return_tensors='pt',
        )

        return {
            'input_ids': encoding['input_ids'].squeeze(0),
            'attention_mask': encoding['attention_mask'].squeeze(0),
            'labels': torch.tensor(label, dtype=torch.long),
        }


# ==============================================================================
# Data Loading (reuse konfigurasi dari config.py)
# ==============================================================================
def load_all_data() -> pd.DataFrame:
    """Load dan gabungkan semua dataset dari config.py DATASETS."""
    print("\n" + "=" * 60)
    print("LOADING DATASETS")
    print("=" * 60)

    all_data = []
    for name, spec in DATASETS.items():
        path = spec["path"]
        text_col = spec["text"]
        label_col = spec["label"]

        if spec.get("experimental") and not INCLUDE_SYNTHETIC:
            print(f"  [SKIP] {name}: synthetic data")
            continue

        if not os.path.exists(path):
            print(f"  [MISSING] {name}: {path}")
            continue

        try:
            df = pd.read_csv(path, encoding='utf-8', on_bad_lines='skip')
        except Exception as e:
            print(f"  [ERROR] {name}: {e}")
            continue

        missing = [c for c in (text_col, label_col) if c not in df.columns]
        if missing:
            print(f"  [COL MISS] {name}: {missing}")
            continue

        subset = df[[text_col, label_col]].copy()
        subset.columns = ['text', 'label']
        subset['text'] = subset['text'].astype(str).str.strip()
        subset = subset[
            (subset['text'] != '') &
            (subset['text'].str.lower() != 'nan') &
            subset['label'].notna() &
            (subset['label'].astype(str).str.strip() != '')
        ]

        if len(subset) == 0:
            continue

        subset['source'] = name
        all_data.append(subset)
        print(f"  [OK] {name}: {len(subset)} baris")

    combined = pd.concat(all_data, ignore_index=True)
    print(f"\nTotal combined: {len(combined)} samples")
    return combined


def standardize_labels(df: pd.DataFrame) -> pd.DataFrame:
    """Standardisasi label + Inquiry Filter."""
    def map_label(row):
        text = str(row['text'])
        label = row['label']

        # Pendekatan A: Rule-based inquiry filter
        if is_neutral_inquiry(text):
            return "Neutral"

        if pd.isna(label):
            return None

        label_str = str(label).lower().strip()

        if label_str in LABEL_MAP:
            return LABEL_MAP[label_str]

        try:
            label_int = int(float(label_str))
            if label_int in LABEL_MAP:
                return LABEL_MAP[label_int]
        except (ValueError, TypeError):
            pass

        if any(neg in label_str for neg in ['neg', 'bad', 'buruk', 'jelek']):
            return "Negative"
        elif any(pos in label_str for pos in ['pos', 'good', 'bagus', 'baik']):
            return "Positive"
        elif any(neu in label_str for neu in ['neu', 'netral']):
            return "Neutral"

        return None

    df['label_std'] = df.apply(map_label, axis=1)
    before = len(df)
    df = df.dropna(subset=['label_std'])
    after = len(df)
    if before != after:
        print(f"  Removed {before - after} rows with unmapped labels")
    return df


# ==============================================================================
# Metrics
# ==============================================================================
def compute_metrics(eval_pred):
    """Compute metrics untuk Trainer."""
    logits, labels = eval_pred
    predictions = np.argmax(logits, axis=-1)
    acc = accuracy_score(labels, predictions)
    f1 = f1_score(labels, predictions, average='macro', zero_division=0)
    return {'accuracy': acc, 'f1_macro': f1}


# ==============================================================================
# Main Training Pipeline
# ==============================================================================
def main():
    print("=" * 60)
    print("SENTRA AI - IndoBERT FINE-TUNING")
    print("=" * 60)

    device = torch.device('cuda' if torch.cuda.is_available() else 'cpu')
    print(f"Device: {device}")
    if device.type == 'cuda':
        print(f"GPU: {torch.cuda.get_device_name(0)}")

    # 1. Load data
    df = load_all_data()
    df = standardize_labels(df)

    # Deduplicate
    before = len(df)
    df = df.drop_duplicates(subset=['text'], keep='first')
    after = len(df)
    print(f"Dedup: {before} -> {after} ({before - after} duplikat)")

    # Encode labels
    df['label_id'] = df['label_std'].map(LABEL2ID)
    df = df.dropna(subset=['label_id'])
    df['label_id'] = df['label_id'].astype(int)

    print(f"\nDistribusi label:")
    for label, count in df['label_std'].value_counts().items():
        print(f"  {label}: {count}")

    # 2. Split: 80% train, 10% val, 10% test
    train_df, temp_df = train_test_split(
        df, test_size=0.2, random_state=RANDOM_STATE, stratify=df['label_id']
    )
    val_df, test_df = train_test_split(
        temp_df, test_size=0.5, random_state=RANDOM_STATE, stratify=temp_df['label_id']
    )

    print(f"\nSplit: Train={len(train_df)}, Val={len(val_df)}, Test={len(test_df)}")

    # 3. Load tokenizer dan model
    print(f"\nLoading pretrained model: {MODEL_NAME}...")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME,
        num_labels=NUM_LABELS,
        id2label=ID2LABEL,
        label2id=LABEL2ID,
    )

    # 4. Create datasets
    train_dataset = SentimentDataset(
        train_df['text'].tolist(), train_df['label_id'].tolist(), tokenizer
    )
    val_dataset = SentimentDataset(
        val_df['text'].tolist(), val_df['label_id'].tolist(), tokenizer
    )
    test_dataset = SentimentDataset(
        test_df['text'].tolist(), test_df['label_id'].tolist(), tokenizer
    )

    # 5. Training arguments
    output_dir = os.path.join(MODELS_DIR, "indobert_checkpoints")
    training_args = TrainingArguments(
        output_dir=output_dir,
        num_train_epochs=NUM_EPOCHS,
        per_device_train_batch_size=BATCH_SIZE,
        per_device_eval_batch_size=BATCH_SIZE * 2,
        gradient_accumulation_steps=GRADIENT_ACCUMULATION_STEPS,
        learning_rate=LEARNING_RATE,
        warmup_ratio=WARMUP_RATIO,
        weight_decay=WEIGHT_DECAY,
        eval_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="f1_macro",
        greater_is_better=True,
        save_total_limit=1,
        logging_steps=100,
        fp16=torch.cuda.is_available(),
        report_to="none",
        seed=RANDOM_STATE,
    )

    # 6. Trainer
    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_dataset,
        eval_dataset=val_dataset,
        compute_metrics=compute_metrics,
        callbacks=[EarlyStoppingCallback(early_stopping_patience=2)],
    )

    # 7. Train
    print("\n" + "=" * 60)
    print("TRAINING DIMULAI...")
    print("=" * 60)
    trainer.train()

    # 8. Evaluate on test set
    print("\n" + "=" * 60)
    print("EVALUASI PADA TEST SET")
    print("=" * 60)
    test_results = trainer.predict(test_dataset)
    test_preds = np.argmax(test_results.predictions, axis=-1)
    test_labels = test_df['label_id'].tolist()

    accuracy = accuracy_score(test_labels, test_preds)
    macro_f1 = f1_score(test_labels, test_preds, average='macro', zero_division=0)

    print(f"\n  Accuracy: {accuracy:.4f}")
    print(f"  Macro F1: {macro_f1:.4f}")

    label_names = [ID2LABEL[i] for i in range(NUM_LABELS)]
    report = classification_report(test_labels, test_preds, target_names=label_names, zero_division=0)
    print(f"\n{report}")

    cm = confusion_matrix(test_labels, test_preds)
    print(f"Confusion Matrix (urutan: {label_names}):")
    print(cm)

    # 9. Save model dan tokenizer
    print(f"\nMenyimpan model ke {INDOBERT_MODEL_DIR}...")
    model.save_pretrained(INDOBERT_MODEL_DIR)
    tokenizer.save_pretrained(INDOBERT_TOKENIZER_DIR)

    # Save metadata
    meta = {
        "model_name": MODEL_NAME,
        "timestamp": datetime.now().isoformat(),
        "num_labels": NUM_LABELS,
        "label2id": LABEL2ID,
        "id2label": ID2LABEL,
        "train_size": len(train_df),
        "val_size": len(val_df),
        "test_size": len(test_df),
        "test_accuracy": float(accuracy),
        "test_macro_f1": float(macro_f1),
        "max_length": MAX_LENGTH,
        "batch_size": BATCH_SIZE,
        "learning_rate": LEARNING_RATE,
        "num_epochs": NUM_EPOCHS,
        "classification_report": report,
    }
    meta_path = os.path.join(INDOBERT_MODEL_DIR, "training_metadata.json")
    with open(meta_path, 'w', encoding='utf-8') as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)
    print(f"Metadata disimpan ke {meta_path}")

    print("\n" + "=" * 60)
    print("FINE-TUNING INDOBERT SELESAI!")
    print(f"  Accuracy : {accuracy:.4f}")
    print(f"  Macro F1 : {macro_f1:.4f}")
    print("=" * 60)

    return model, tokenizer, meta


if __name__ == "__main__":
    main()
