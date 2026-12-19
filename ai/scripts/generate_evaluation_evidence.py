"""
SENTRA AI - Generate Visual Evaluation Evidence (Colab-style PNGs & Report)
===========================================================================
Menghasilkan bukti visual lengkap (resolusi tinggi 300 DPI) untuk laporan & dokumentasi
dari model terlatih (SVM & IndoBERT 436K):
1. colab_style_model_comparison_436k.png  : Confusion Matrix SVM + Confusion Matrix IndoBERT + Bar Chart Perbandingan
2. training_loss_and_epochs_436k.png      : Kurva Training Loss & Tabel Ringkasan Epoch 1 vs Epoch 2
3. dataset_and_source_breakdown_436k.png  : Distribusi Sumber Dataset & Akurasi per Sumber (IGAR / Tokopedia / SmSA)
4. evaluation_evidence_report.txt         : Log teks Classification Report lengkap (gaya terminal Colab)
"""

import os
import sys
import json
import shutil
import numpy as np
import pandas as pd
import joblib
import torch
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    f1_score,
    classification_report,
    confusion_matrix,
)
from transformers import AutoTokenizer, AutoModelForSequenceClassification

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
BASE_DIR = os.path.dirname(SCRIPT_DIR)
DATA_PATH = os.path.join(BASE_DIR, "data", "processed", "sentra_3datasets_cleaned_full.csv")
SUMMARY_PATH = os.path.join(BASE_DIR, "data", "processed", "training_3datasets_summary.json")
MODELS_DIR = os.path.join(BASE_DIR, "models")
INDOBERT_DIR = os.path.join(MODELS_DIR, "indobert")
TOKENIZER_DIR = os.path.join(MODELS_DIR, "indobert_tokenizer")
REPORTS_DIR = os.path.join(BASE_DIR, "data", "processed", "reports")
ARTIFACT_DIR = r"C:\Users\Arthur Saka\.gemini\antigravity\brain\ff6417f2-b045-4f55-b4df-b66fcb6c67ee"

LABELS = ["Negative", "Neutral", "Positive"]
LABEL2ID = {"Negative": 0, "Neutral": 1, "Positive": 2}
SEED = 42
MAX_LENGTH = 96

# Historical epoch & step logs recorded directly from RTX 4070 training run
STEP_LOSS_POINTS = [
    (0.0917, 1.342), (0.1834, 1.098), (0.2752, 1.075), (0.3669, 1.054),
    (0.4586, 1.050), (0.5503, 1.028), (0.6420, 1.018), (0.7337, 0.9958),
    (0.8255, 0.9865), (0.9172, 0.9917), (1.0090, 0.9724), (1.1010, 0.9095),
    (1.1920, 0.9099), (1.2840, 0.9255), (1.3760, 0.9067), (1.4670, 0.8976),
    (1.5590, 0.8888), (1.6510, 0.9003), (1.7430, 0.8857), (1.8340, 0.8921),
    (1.9260, 0.8758),
]

EPOCH_METRICS = [
    {
        "epoch": 1,
        "train_loss": 0.9917,
        "val_loss": 0.4943,
        "accuracy": 0.8628,
        "macro_f1": 0.6896,
        "weighted_f1": 0.8580,
    },
    {
        "epoch": 2,
        "train_loss": 0.8758,
        "val_loss": 0.4867,
        "accuracy": 0.8591,
        "macro_f1": 0.7013,
        "weighted_f1": 0.8605,
    },
]


def eval_svm(test_df: pd.DataFrame):
    svm_model = joblib.load(os.path.join(MODELS_DIR, "svm_model.joblib"))
    vectorizer = joblib.load(os.path.join(MODELS_DIR, "tfidf_vectorizer.joblib"))
    le = joblib.load(os.path.join(MODELS_DIR, "label_encoder.joblib"))

    X_test = vectorizer.transform(test_df["text_svm"].astype(str))
    y_true = le.transform(test_df["label"])
    y_pred = svm_model.predict(X_test)
    return y_true, y_pred


def eval_indobert(test_df: pd.DataFrame):
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    tokenizer = AutoTokenizer.from_pretrained(TOKENIZER_DIR)
    model = AutoModelForSequenceClassification.from_pretrained(INDOBERT_DIR)
    model.to(device)
    model.eval()

    texts = test_df["text"].astype(str).tolist()
    preds = []
    batch_size = 256
    use_bf16 = torch.cuda.is_available() and torch.cuda.is_bf16_supported()

    with torch.no_grad():
        for i in range(0, len(texts), batch_size):
            enc = tokenizer(
                texts[i : i + batch_size],
                truncation=True,
                max_length=MAX_LENGTH,
                padding=True,
                return_tensors="pt",
            )
            enc = {k: v.to(device) for k, v in enc.items()}
            if use_bf16:
                with torch.amp.autocast("cuda", dtype=torch.bfloat16):
                    logits = model(**enc).logits
            else:
                logits = model(**enc).logits
            preds.extend(torch.argmax(logits, dim=-1).cpu().numpy().tolist())

    y_true = test_df["label"].map(LABEL2ID).values
    return y_true, np.array(preds)


def plot_colab_comparison(y_true, y_pred_svm, y_pred_bert, out_path: str):
    sns.set_theme(style="white")
    fig, axes = plt.subplots(1, 3, figsize=(18, 5.2), dpi=300)

    cm_svm = confusion_matrix(y_true, y_pred_svm)
    acc_svm = accuracy_score(y_true, y_pred_svm)
    mf1_svm = f1_score(y_true, y_pred_svm, average="macro")
    wf1_svm = f1_score(y_true, y_pred_svm, average="weighted")

    cm_bert = confusion_matrix(y_true, y_pred_bert)
    acc_bert = accuracy_score(y_true, y_pred_bert)
    mf1_bert = f1_score(y_true, y_pred_bert, average="macro")
    wf1_bert = f1_score(y_true, y_pred_bert, average="weighted")

    # 1. Confusion Matrix — SVM
    sns.heatmap(
        cm_svm,
        annot=True,
        fmt="d",
        cmap="Blues",
        xticklabels=LABELS,
        yticklabels=LABELS,
        ax=axes[0],
        annot_kws={"size": 11, "weight": "bold"},
    )
    axes[0].set_title(
        f"Confusion Matrix — SVM\nAcc={acc_svm:.3f} | Macro-F1={mf1_svm:.3f}",
        fontsize=12,
        fontweight="bold",
        pad=10,
    )
    axes[0].set_xlabel("Predicted", fontsize=11)
    axes[0].set_ylabel("Actual", fontsize=11)

    # 2. Confusion Matrix — IndoBERT (436K)
    sns.heatmap(
        cm_bert,
        annot=True,
        fmt="d",
        cmap="Greens",
        xticklabels=LABELS,
        yticklabels=LABELS,
        ax=axes[1],
        annot_kws={"size": 11, "weight": "bold"},
    )
    axes[1].set_title(
        f"Confusion Matrix — IndoBERT (436K)\nAcc={acc_bert:.3f} | Macro-F1={mf1_bert:.3f}",
        fontsize=12,
        fontweight="bold",
        pad=10,
    )
    axes[1].set_xlabel("Predicted", fontsize=11)
    axes[1].set_ylabel("Actual", fontsize=11)

    # 3. Grouped Bar Chart Comparison
    metrics = ["Accuracy", "Macro-F1", "Weighted-F1"]
    svm_vals = [acc_svm, mf1_svm, wf1_svm]
    bert_vals = [acc_bert, mf1_bert, wf1_bert]

    x = np.arange(len(metrics))
    width = 0.35
    bars1 = axes[2].bar(x - width / 2, svm_vals, width, label="SVM", color="#4e85e8")
    bars2 = axes[2].bar(x + width / 2, bert_vals, width, label="IndoBERT", color="#279e68")

    axes[2].set_title(
        "Perbandingan Performa Model (43.6K Test Set)",
        fontsize=12,
        fontweight="bold",
        pad=10,
    )
    axes[2].set_xticks(x)
    axes[2].set_xticklabels(metrics, fontsize=10)
    axes[2].set_xlabel("Metric", fontsize=11)
    axes[2].set_ylabel("Score", fontsize=11)
    axes[2].set_ylim(0, 1.18)
    axes[2].grid(axis="y", linestyle="-", alpha=0.35)
    axes[2].legend(title="Model", loc="upper center", ncol=2, frameon=True)

    for b in list(bars1) + list(bars2):
        h = b.get_height()
        axes[2].text(
            b.get_x() + b.get_width() / 2,
            h + 0.015,
            f"{h:.3f}",
            ha="center",
            va="bottom",
            fontsize=9.5,
            fontweight="bold",
        )

    plt.tight_layout()
    plt.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def plot_training_history(out_path: str):
    sns.set_theme(style="whitegrid")
    fig, axes = plt.subplots(1, 2, figsize=(15, 4.8), dpi=300)

    # Left: Training Loss curve + Val Loss points
    epochs_x = [p[0] for p in STEP_LOSS_POINTS]
    losses_y = [p[1] for p in STEP_LOSS_POINTS]
    axes[0].plot(epochs_x, losses_y, marker="o", linewidth=2.2, color="#B10100", label="Training Loss (Weighted CE)")
    axes[0].plot(
        [m["epoch"] for m in EPOCH_METRICS],
        [m["val_loss"] for m in EPOCH_METRICS],
        marker="s",
        markersize=8,
        linewidth=2.2,
        color="#279e68",
        label="Validation Loss (Unweighted CE)",
    )
    axes[0].set_title("Kurva Loss Pelatihan IndoBERT 436K (RTX 4070)", fontsize=12, fontweight="bold")
    axes[0].set_xlabel("Epoch", fontsize=11)
    axes[0].set_ylabel("Loss", fontsize=11)
    axes[0].set_xticks([0, 0.5, 1.0, 1.5, 2.0])
    axes[0].legend(frameon=True)

    # Right: Validation Epoch Metrics Table + Summary
    axes[1].axis("off")
    axes[1].set_title("Log Evaluasi per Epoch (Validation Set: 43.610 Ulasan)", fontsize=12, fontweight="bold", pad=12)
    col_labels = ["Epoch", "Train Loss", "Val Loss", "Accuracy", "Macro-F1", "Weighted-F1"]
    table_data = [
        [
            f"{m['epoch']}",
            f"{m['train_loss']:.4f}",
            f"{m['val_loss']:.4f}",
            f"{m['accuracy']:.4f}",
            f"{m['macro_f1']:.4f}",
            f"{m['weighted_f1']:.4f}",
        ]
        for m in EPOCH_METRICS
    ]
    tbl = axes[1].table(
        cellText=table_data,
        colLabels=col_labels,
        loc="center",
        cellLoc="center",
        bbox=[0.02, 0.42, 0.96, 0.42],
    )
    tbl.auto_set_font_size(False)
    tbl.set_fontsize(10.5)
    for (row, col), cell in tbl.get_celld().items():
        if row == 0:
            cell.set_facecolor("#1e293b")
            cell.set_text_props(color="white", weight="bold")
        else:
            cell.set_facecolor("#f8fafc" if row % 2 == 1 else "#eef2ff")
        cell.set_edgecolor("#cbd5e1")

    notes = (
        "GPU: NVIDIA GeForce RTX 4070 Laptop GPU (8 GB VRAM, bf16)\n"
        "Model: indobenchmark/indobert-base-p1 | Total Steps: 10,904 | Batch: 64 | LR: 3e-5\n"
        "Durasi Training: 30.5 menit (IndoBERT) + 5.0 menit (Baseline SVM)"
    )
    axes[1].text(
        0.5,
        0.22,
        notes,
        ha="center",
        va="center",
        fontsize=9.5,
        bbox=dict(boxstyle="round,pad=0.6", facecolor="#f1f5f9", edgecolor="#cbd5e1"),
    )

    plt.tight_layout()
    plt.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def plot_source_breakdown(df_full: pd.DataFrame, test_df: pd.DataFrame, y_true, y_pred_svm, y_pred_bert, out_path: str):
    sns.set_theme(style="whitegrid")
    fig, axes = plt.subplots(1, 2, figsize=(15, 5.0), dpi=300)

    # Map sub-sources smsa_* -> SmSA IndoNLU
    def map_src(s: str) -> str:
        if s.startswith("smsa"):
            return "SmSA IndoNLU"
        if s == "tokopedia":
            return "Tokopedia 2025"
        return "IGAR"

    df_src = df_full["source"].map(map_src).value_counts()
    colors = ["#B10100", "#279e68", "#4e85e8"]
    bars_l = axes[0].bar(df_src.index, df_src.values, color=colors[: len(df_src)])
    axes[0].set_title("Komposisi Dataset Bersih Gabungan (436.105 Ulasan)", fontsize=12, fontweight="bold")
    axes[0].set_ylabel("Jumlah Baris Bersih Unik", fontsize=11)
    for b in bars_l:
        h = b.get_height()
        axes[0].text(
            b.get_x() + b.get_width() / 2,
            h + max(df_src.values) * 0.015,
            f"{int(h):,}",
            ha="center",
            va="bottom",
            fontsize=10,
            fontweight="bold",
        )
    axes[0].set_ylim(0, max(df_src.values) * 1.15)

    # Per-source test accuracy comparison
    test_sources = test_df["source"].map(map_src).values
    src_names = ["IGAR", "Tokopedia 2025", "SmSA IndoNLU"]
    svm_accs, bert_accs, counts = [], [], []
    for sn in src_names:
        mask = test_sources == sn
        counts.append(int(mask.sum()))
        svm_accs.append(accuracy_score(y_true[mask], y_pred_svm[mask]))
        bert_accs.append(accuracy_score(y_true[mask], y_pred_bert[mask]))

    x = np.arange(len(src_names))
    w = 0.35
    b1 = axes[1].bar(x - w / 2, svm_accs, w, label="SVM", color="#4e85e8")
    b2 = axes[1].bar(x + w / 2, bert_accs, w, label="IndoBERT", color="#279e68")
    axes[1].set_title("Akurasi Uji per Sumber Dataset (Test Set = 43.611)", fontsize=12, fontweight="bold")
    axes[1].set_xticks(x)
    axes[1].set_xticklabels([f"{n}\n(n={c:,})" for n, c in zip(src_names, counts)], fontsize=10)
    axes[1].set_ylabel("Accuracy", fontsize=11)
    axes[1].set_ylim(0, 1.08)
    axes[1].legend(frameon=True)
    for b in list(b1) + list(b2):
        h = b.get_height()
        axes[1].text(
            b.get_x() + b.get_width() / 2,
            h + 0.015,
            f"{h:.3f}",
            ha="center",
            va="bottom",
            fontsize=9.5,
            fontweight="bold",
        )

    plt.tight_layout()
    plt.savefig(out_path, dpi=300, bbox_inches="tight")
    plt.close(fig)


def main():
    os.makedirs(REPORTS_DIR, exist_ok=True)
    print("Memuat dataset dan membagi test set identik (seed=42)...")
    df = pd.read_csv(DATA_PATH, encoding="utf-8")
    df = df.dropna(subset=["text", "text_svm", "label"]).reset_index(drop=True)
    df["label_id"] = df["label"].map(LABEL2ID)
    df = df.dropna(subset=["label_id"]).copy()
    df["label_id"] = df["label_id"].astype(int)

    _, temp_df = train_test_split(df, test_size=0.2, random_state=SEED, stratify=df["label_id"])
    _, test_df = train_test_split(temp_df, test_size=0.5, random_state=SEED, stratify=temp_df["label_id"])

    print("Evaluasi SVM pada 43,611 data uji...")
    y_true_svm, y_pred_svm = eval_svm(test_df)
    print("Evaluasi IndoBERT pada 43,611 data uji (GPU)...")
    y_true_bert, y_pred_bert = eval_indobert(test_df)
    assert np.array_equal(y_true_svm, y_true_bert)

    # Generate 3 PNGs
    p1 = os.path.join(REPORTS_DIR, "colab_style_model_comparison_436k.png")
    p2 = os.path.join(REPORTS_DIR, "training_loss_and_epochs_436k.png")
    p3 = os.path.join(REPORTS_DIR, "dataset_and_source_breakdown_436k.png")

    plot_colab_comparison(y_true_bert, y_pred_svm, y_pred_bert, p1)
    plot_training_history(p2)
    plot_source_breakdown(df, test_df, y_true_bert, y_pred_svm, y_pred_bert, p3)

    # Copy PNGs to artifact dir for embedding
    for src_path in (p1, p2, p3):
        shutil.copy2(src_path, os.path.join(ARTIFACT_DIR, os.path.basename(src_path)))

    # Write detailed text report
    svm_rep = classification_report(y_true_svm, y_pred_svm, target_names=LABELS, digits=4)
    bert_rep = classification_report(y_true_bert, y_pred_bert, target_names=LABELS, digits=4)

    acc_svm = accuracy_score(y_true_svm, y_pred_svm)
    mf1_svm = f1_score(y_true_svm, y_pred_svm, average="macro")
    wf1_svm = f1_score(y_true_svm, y_pred_svm, average="weighted")

    acc_bert = accuracy_score(y_true_bert, y_pred_bert)
    mf1_bert = f1_score(y_true_bert, y_pred_bert, average="macro")
    wf1_bert = f1_score(y_true_bert, y_pred_bert, average="weighted")

    txt_report = (
        f"[SVM 436K] Test Accuracy    : {acc_svm:.4f}\n"
        f"[SVM 436K] Test Macro-F1    : {mf1_svm:.4f}\n"
        f"[SVM 436K] Test Weighted-F1 : {wf1_svm:.4f}\n\n"
        f"Classification Report (SVM):\n{svm_rep}\n"
        f"{'-' * 65}\n"
        f"[IndoBERT 436K] Test Accuracy    : {acc_bert:.4f}\n"
        f"[IndoBERT 436K] Test Macro-F1    : {mf1_bert:.4f}\n"
        f"[IndoBERT 436K] Test Weighted-F1 : {wf1_bert:.4f}\n\n"
        f"Classification Report (IndoBERT):\n{bert_rep}\n"
    )
    txt_path = os.path.join(REPORTS_DIR, "evaluation_evidence_report.txt")
    with open(txt_path, "w", encoding="utf-8") as f:
        f.write(txt_report)

    print("\n" + txt_report)
    print("Semua gambar bukti & laporan tersimpan di:", REPORTS_DIR)


if __name__ == "__main__":
    main()
