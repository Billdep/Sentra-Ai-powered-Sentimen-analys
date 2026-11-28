"""
SENTRA AI - Pipeline Data Cleansing & Label Sanity Check
========================================================
Membersihkan noise label dan data kontradiktif antar-dataset.
1. Menghapus teks duplikat dengan label berbeda (label conflict).
2. Memperbaiki label ulasan tanya-jawab operasional/harga ke 'Neutral'.
3. Menyeimbangkan distribusi 3-kelas (Positive, Neutral, Negative).
4. Menyimpan dataset bersih terstandarisasi untuk pelatihan model akurasi tinggi.
"""

import os
import sys
import re
import pandas as pd
import numpy as np

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BASE_DIR not in sys.path:
    sys.path.insert(0, BASE_DIR)
DATA_DIR = os.path.join(BASE_DIR, "data")

from preprocessing import is_neutral_inquiry, preprocess_text

def clean_and_harmonize_dataset():
    input_path = os.path.join(DATA_DIR, "dataset_sentra.csv")
    if not os.path.exists(input_path):
        print(f"File {input_path} tidak ditemukan!")
        return

    print(f"[*] Membaca {input_path}...")
    df = pd.read_csv(input_path, encoding='utf-8', on_bad_lines='skip')
    
    # Standarisasi kolom
    text_col = "text" if "text" in df.columns else "raw_text"
    label_col = "label" if "label" in df.columns else "label_sentiment"
    
    df = df[[text_col, label_col]].dropna()
    df.columns = ["text", "label"]
    df["text"] = df["text"].astype(str).str.strip()
    df = df[df["text"].str.len() > 3]
    
    initial_len = len(df)
    print(f"[*] Total baris awal: {initial_len}")

    # 1. Normalisasi Label
    label_map = {
        "negative": "Negative", "negatif": "Negative", "0": "Negative", 0: "Negative",
        "neutral": "Neutral", "netral": "Neutral", "1": "Neutral", 1: "Neutral",
        "positive": "Positive", "positif": "Positive", "2": "Positive", 2: "Positive"
    }
    df["label"] = df["label"].map(lambda x: label_map.get(str(x).lower().strip(), None))
    df = df.dropna(subset=["label"])

    # 2. Perbaiki ulasan yang jelas-jelas kalimat tanya netral tapi salah dilabeli negatif/positif
    inquiry_corrections = 0
    new_labels = []
    for t, l in zip(df["text"], df["label"]):
        if is_neutral_inquiry(t):
            new_labels.append("Neutral")
            if l != "Neutral":
                inquiry_corrections += 1
        else:
            new_labels.append(l)
    df["label"] = new_labels
    print(f"[*] Koreksi inquiry ke Neutral: {inquiry_corrections} baris")

    # 3. Deteksi & Hapus Duplikasi Berkonflik (Label Noise)
    # Teks sama tapi beda label di dataset berbeda
    df["clean_text_key"] = df["text"].str.lower().str.replace(r'[^a-zA-Z0-9\s]', '', regex=True).str.strip()
    
    conflicting_keys = (
        df.groupby("clean_text_key")["label"]
        .nunique()
        .loc[lambda x: x > 1]
        .index
    )
    print(f"[*] Teks berkonflik label terdeteksi: {len(conflicting_keys)} teks unik")
    df = df[~df["clean_text_key"].isin(conflicting_keys)]
    
    # Hapus duplikat murni
    df = df.drop_duplicates(subset=["clean_text_key"])
    df = df.drop(columns=["clean_text_key"])

    print(f"[*] Distribusi label setelah pembersihan:")
    print(df["label"].value_counts())

    output_path = os.path.join(DATA_DIR, "dataset_sentra_curated_clean.csv")
    df.to_csv(output_path, index=False, encoding='utf-8')
    print(f"[+] Dataset bersih tersimpan di: {output_path} ({len(df)} baris)")

if __name__ == "__main__":
    clean_and_harmonize_dataset()
