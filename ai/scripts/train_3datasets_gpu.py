"""
SENTRA AI - Local GPU Training Pipeline (3 Datasets: IGAR + Tokopedia 2025 + SmSA)
===================================================================================
Melatih 2 model sentimen pada dataset gabungan bersih (436,105 baris unik):
1. Baseline SVM  : TF-IDF FeatureUnion (Word 1-3 + Char 3-5) + LinearSVC
2. IndoBERT      : Fine-tuning indobenchmark/indobert-base-p1 di NVIDIA GPU (CUDA bf16/fp16)

Output:
- ai/models/svm_model.joblib
- ai/models/tfidf_vectorizer.joblib
- ai/models/label_encoder.joblib
- ai/models/indobert/ (model.safetensors, config.json, training_metadata.json)
- ai/models/indobert_tokenizer/
- ai/data/processed/training_3datasets_summary.json
"""

import os
import sys
import json
import time
import shutil
from datetime import datetime
from typing import Dict, List

import numpy as np
import pandas as pd
import joblib
import torch
import torch.nn as nn
from torch.utils.data import Dataset

from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion
from sklearn.svm import LinearSVC
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import accuracy_score, f1_score, classification_report, confusion_matrix

from transformers import (
    AutoTokenizer,
    AutoModelForSequenceClassification,
    DataCollatorWithPadding,
    TrainingArguments,
    Trainer,
)

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.dirname(SCRIPT_DIR)
DATA_PATH = os.path.join(BASE_DIR, "data", "processed", "sentra_3datasets_cleaned_full.csv")
MODELS_DIR = os.path.join(BASE_DIR, "models")
INDOBERT_DIR = os.path.join(MODELS_DIR, "indobert")
TOKENIZER_DIR = os.path.join(MODELS_DIR, "indobert_tokenizer")
CHECKPOINT_DIR = os.path.join(MODELS_DIR, "indobert_checkpoints")
SUMMARY_PATH = os.path.join(BASE_DIR, "data", "processed", "training_3datasets_summary.json")

MODEL_NAME = "indobenchmark/indobert-base-p1"
LABEL2ID = {"Negative": 0, "Neutral": 1, "Positive": 2}
ID2LABEL = {0: "Negative", 1: "Neutral", 2: "Positive"}
SEED = 42
MAX_LENGTH = 96
NUM_EPOCHS = 2
TRAIN_BATCH_SIZE = 32
GRAD_ACCUM_STEPS = 2  # Effective batch size = 64
EVAL_BATCH_SIZE = 128
LEARNING_RATE = 3e-5


class PreTokenizedDataset(Dataset):
    """Lightweight PyTorch Dataset holding pre-tokenized sequences for fast dynamic padding."""

    def __init__(self, input_ids: List[List[int]], attention_mask: List[List[int]], labels: List[int]):
        self.input_ids = input_ids
        self.attention_mask = attention_mask
        self.labels = labels

    def __len__(self) -> int:
        return len(self.labels)

    def __getitem__(self, idx: int) -> Dict:
        return {
            "input_ids": self.input_ids[idx],
            "attention_mask": self.attention_mask[idx],
            "labels": self.labels[idx],
        }


class WeightedTrainer(Trainer):
    """Trainer with square-root dampened class weights to handle class imbalance."""

    def __init__(self, class_weights: torch.Tensor, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.class_weights = class_weights

    def compute_loss(self, model, inputs, return_outputs=False, **kwargs):
        labels = inputs.pop("labels")
        outputs = model(**inputs)
        logits = outputs.logits
        loss_fct = nn.CrossEntropyLoss(weight=self.class_weights.to(logits.device))
        loss = loss_fct(logits.view(-1, model.config.num_labels), labels.view(-1))
        return (loss, outputs) if return_outputs else loss


def compute_metrics(eval_pred):
    logits, labels = eval_pred
    preds = np.argmax(logits, axis=-1)
    return {
        "accuracy": float(accuracy_score(labels, preds)),
        "macro_f1": float(f1_score(labels, preds, average="macro", zero_division=0)),
        "weighted_f1": float(f1_score(labels, preds, average="weighted", zero_division=0)),
    }


def batch_tokenize(tokenizer, texts: List[str], batch_size: int = 8192):
    all_ids: List[List[int]] = []
    all_masks: List[List[int]] = []
    for i in range(0, len(texts), batch_size):
        enc = tokenizer(
            texts[i : i + batch_size],
            truncation=True,
            max_length=MAX_LENGTH,
            padding=False,
        )
        all_ids.extend(enc["input_ids"])
        all_masks.extend(enc["attention_mask"])
    return all_ids, all_masks


def train_svm(train_df: pd.DataFrame, test_df: pd.DataFrame) -> Dict:
    print("\n" + "=" * 72)
    print("STAGE 1/2: TRAINING BASELINE SVM (TF-IDF FeatureUnion + LinearSVC)")
    print("=" * 72)
    t0 = time.perf_counter()

    le = LabelEncoder()
    le.fit(["Negative", "Neutral", "Positive"])
    y_train = le.transform(train_df["label"])
    y_test = le.transform(test_df["label"])

    vectorizer = FeatureUnion(
        [
            (
                "word",
                TfidfVectorizer(
                    ngram_range=(1, 3),
                    max_features=60000,
                    sublinear_tf=True,
                    min_df=2,
                ),
            ),
            (
                "char",
                TfidfVectorizer(
                    analyzer="char_wb",
                    ngram_range=(3, 5),
                    max_features=40000,
                    sublinear_tf=True,
                    min_df=3,
                ),
            ),
        ]
    )

    print("Fitting TF-IDF vectorizer on train split...")
    X_train = vectorizer.fit_transform(train_df["text_svm"])
    X_test = vectorizer.transform(test_df["text_svm"])

    print("Fitting LinearSVC (C=1.0, class_weight='balanced')...")
    model = LinearSVC(C=1.0, class_weight="balanced", random_state=SEED)
    model.fit(X_train, y_train)

    y_pred = model.predict(X_test)
    acc = float(accuracy_score(y_test, y_pred))
    macro_f1 = float(f1_score(y_test, y_pred, average="macro", zero_division=0))
    weighted_f1 = float(f1_score(y_test, y_pred, average="weighted", zero_division=0))
    report = classification_report(y_test, y_pred, target_names=list(le.classes_), zero_division=0)
    elapsed = time.perf_counter() - t0

    print(f"SVM selesai dalam {elapsed:.1f}s")
    print(f"  Test Accuracy   : {acc:.4f}")
    print(f"  Test Macro-F1   : {macro_f1:.4f}")
    print(f"  Test Weighted-F1: {weighted_f1:.4f}")
    print(f"\n{report}")

    os.makedirs(MODELS_DIR, exist_ok=True)
    joblib.dump(model, os.path.join(MODELS_DIR, "svm_model.joblib"))
    joblib.dump(vectorizer, os.path.join(MODELS_DIR, "tfidf_vectorizer.joblib"))
    joblib.dump(le, os.path.join(MODELS_DIR, "label_encoder.joblib"))
    print("Model SVM, TF-IDF vectorizer, dan LabelEncoder tersimpan di ai/models/.")

    return {
        "train_time_sec": round(elapsed, 2),
        "test_accuracy": acc,
        "test_macro_f1": macro_f1,
        "test_weighted_f1": weighted_f1,
        "classification_report": report,
    }


def train_indobert(train_df: pd.DataFrame, val_df: pd.DataFrame, test_df: pd.DataFrame) -> Dict:
    print("\n" + "=" * 72)
    print("STAGE 2/2: FINE-TUNING INDOBERT (indobenchmark/indobert-base-p1)")
    print("=" * 72)

    if not torch.cuda.is_available():
        raise RuntimeError("CUDA GPU tidak terdeteksi! Pastikan PyTorch CUDA terpasang.")

    gpu_name = torch.cuda.get_device_name(0)
    vram_gb = torch.cuda.get_device_properties(0).total_memory / (1024**3)
    use_bf16 = torch.cuda.is_bf16_supported()
    print(f"GPU Device : {gpu_name} ({vram_gb:.2f} GB VRAM)")
    print(f"Precision  : {'bf16' if use_bf16 else 'fp16'}")

    torch.backends.cuda.matmul.allow_tf32 = True
    torch.backends.cudnn.allow_tf32 = True

    t0 = time.perf_counter()
    print(f"Loading tokenizer & pretrained model: {MODEL_NAME}...")
    tokenizer = AutoTokenizer.from_pretrained(MODEL_NAME)
    model = AutoModelForSequenceClassification.from_pretrained(
        MODEL_NAME,
        num_labels=3,
        id2label=ID2LABEL,
        label2id=LABEL2ID,
    )

    print("Tokenizing train / val / test splits...")
    tr_ids, tr_masks = batch_tokenize(tokenizer, train_df["text"].tolist())
    va_ids, va_masks = batch_tokenize(tokenizer, val_df["text"].tolist())
    te_ids, te_masks = batch_tokenize(tokenizer, test_df["text"].tolist())

    train_ds = PreTokenizedDataset(tr_ids, tr_masks, train_df["label_id"].tolist())
    val_ds = PreTokenizedDataset(va_ids, va_masks, val_df["label_id"].tolist())
    test_ds = PreTokenizedDataset(te_ids, te_masks, test_df["label_id"].tolist())

    # Square-root dampened class weights
    counts = np.bincount(train_df["label_id"].values, minlength=3).astype(np.float64)
    inv_freq = len(train_df) / (3.0 * np.maximum(counts, 1.0))
    sqrt_weights = np.sqrt(inv_freq)
    sqrt_weights = sqrt_weights / sqrt_weights.mean()
    class_weights = torch.tensor(sqrt_weights, dtype=torch.float32)
    print(f"Class counts (Neg/Neu/Pos): {counts.astype(int).tolist()}")
    print(f"Class weights (sqrt)      : {[round(float(w), 4) for w in sqrt_weights]}")

    steps_per_epoch = max(1, len(train_ds) // (TRAIN_BATCH_SIZE * GRAD_ACCUM_STEPS))
    total_steps = steps_per_epoch * NUM_EPOCHS
    warmup_steps = max(1, int(0.1 * total_steps))
    print(f"Steps/epoch: {steps_per_epoch} | Total steps: {total_steps} | Warmup: {warmup_steps}")

    os.makedirs(CHECKPOINT_DIR, exist_ok=True)
    training_args = TrainingArguments(
        output_dir=CHECKPOINT_DIR,
        num_train_epochs=NUM_EPOCHS,
        per_device_train_batch_size=TRAIN_BATCH_SIZE,
        per_device_eval_batch_size=EVAL_BATCH_SIZE,
        gradient_accumulation_steps=GRAD_ACCUM_STEPS,
        learning_rate=LEARNING_RATE,
        warmup_steps=warmup_steps,
        weight_decay=0.01,
        eval_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="weighted_f1",
        greater_is_better=True,
        save_total_limit=1,
        logging_steps=500,
        bf16=use_bf16,
        fp16=not use_bf16,
        dataloader_num_workers=0,
        dataloader_pin_memory=True,
        report_to="none",
        seed=SEED,
    )

    collator = DataCollatorWithPadding(tokenizer=tokenizer, pad_to_multiple_of=8)
    trainer = WeightedTrainer(
        class_weights=class_weights,
        model=model,
        args=training_args,
        train_dataset=train_ds,
        eval_dataset=val_ds,
        data_collator=collator,
        processing_class=tokenizer,
        compute_metrics=compute_metrics,
    )

    print("\nMemulai fine-tuning IndoBERT di GPU...")
    trainer.train()

    print("\nEvaluasi IndoBERT pada Test Set...")
    test_out = trainer.predict(test_ds)
    test_preds = np.argmax(test_out.predictions, axis=-1)
    test_labels = test_df["label_id"].tolist()

    acc = float(accuracy_score(test_labels, test_preds))
    macro_f1 = float(f1_score(test_labels, test_preds, average="macro", zero_division=0))
    weighted_f1 = float(f1_score(test_labels, test_preds, average="weighted", zero_division=0))
    report = classification_report(
        test_labels,
        test_preds,
        target_names=[ID2LABEL[i] for i in range(3)],
        zero_division=0,
    )
    cm = confusion_matrix(test_labels, test_preds).tolist()
    elapsed = time.perf_counter() - t0

    print(f"\nIndoBERT selesai dalam {elapsed/60:.1f} menit!")
    print(f"  Test Accuracy   : {acc:.4f}")
    print(f"  Test Macro-F1   : {macro_f1:.4f}")
    print(f"  Test Weighted-F1: {weighted_f1:.4f}")
    print(f"\n{report}")

    os.makedirs(INDOBERT_DIR, exist_ok=True)
    os.makedirs(TOKENIZER_DIR, exist_ok=True)
    model.save_pretrained(INDOBERT_DIR)
    tokenizer.save_pretrained(TOKENIZER_DIR)

    meta = {
        "model_name": MODEL_NAME,
        "dataset": "IGAR + Tokopedia 2025 + SmSA IndoNLU (436,105 unique cleaned rows)",
        "timestamp": datetime.now().isoformat(),
        "gpu_device": gpu_name,
        "num_labels": 3,
        "label2id": LABEL2ID,
        "id2label": {str(k): v for k, v in ID2LABEL.items()},
        "train_size": len(train_df),
        "val_size": len(val_df),
        "test_size": len(test_df),
        "test_accuracy": acc,
        "test_macro_f1": macro_f1,
        "test_weighted_f1": weighted_f1,
        "class_weights_sqrt": [round(float(w), 4) for w in sqrt_weights],
        "max_length": MAX_LENGTH,
        "batch_size": TRAIN_BATCH_SIZE * GRAD_ACCUM_STEPS,
        "per_device_batch_size": TRAIN_BATCH_SIZE,
        "gradient_accumulation_steps": GRAD_ACCUM_STEPS,
        "learning_rate": LEARNING_RATE,
        "num_epochs": NUM_EPOCHS,
        "train_time_minutes": round(elapsed / 60.0, 2),
        "confusion_matrix": cm,
        "classification_report": report,
    }
    with open(os.path.join(INDOBERT_DIR, "training_metadata.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=2, ensure_ascii=False)

    # Bersihkan checkpoint sementara untuk menghemat ruang disk
    shutil.rmtree(CHECKPOINT_DIR, ignore_errors=True)
    print(f"Model IndoBERT & metadata tersimpan di {INDOBERT_DIR}")
    return meta


def main():
    if not os.path.exists(DATA_PATH):
        raise FileNotFoundError(f"Dataset gabungan tidak ditemukan di: {DATA_PATH}")

    print(f"Memuat dataset: {DATA_PATH}")
    df = pd.read_csv(DATA_PATH, encoding="utf-8")
    df = df.dropna(subset=["text", "text_svm", "label"]).reset_index(drop=True)
    df["text"] = df["text"].astype(str)
    df["text_svm"] = df["text_svm"].astype(str)
    df["label_id"] = df["label"].map(LABEL2ID)
    df = df.dropna(subset=["label_id"]).copy()
    df["label_id"] = df["label_id"].astype(int)

    train_df, temp_df = train_test_split(
        df, test_size=0.2, random_state=SEED, stratify=df["label_id"]
    )
    val_df, test_df = train_test_split(
        temp_df, test_size=0.5, random_state=SEED, stratify=temp_df["label_id"]
    )
    print(f"Split 80/10/10 -> Train: {len(train_df):,} | Val: {len(val_df):,} | Test: {len(test_df):,}")

    svm_metrics = train_svm(train_df, test_df)
    bert_metrics = train_indobert(train_df, val_df, test_df)

    summary = {
        "timestamp": datetime.now().isoformat(),
        "dataset_path": DATA_PATH,
        "total_rows": len(df),
        "split": {"train": len(train_df), "val": len(val_df), "test": len(test_df)},
        "svm": svm_metrics,
        "indobert": bert_metrics,
    }
    with open(SUMMARY_PATH, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)
    print(f"\nRingkasan training tersimpan di: {SUMMARY_PATH}")


if __name__ == "__main__":
    main()
