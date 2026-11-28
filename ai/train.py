"""
Training Script untuk Sentiment Analysis dengan SVM
Mendukung multiple datasets dan label formats
"""
import os
import sys
import pandas as pd
import numpy as np

if hasattr(sys.stdout, 'reconfigure'):
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass
from sklearn.model_selection import train_test_split, GridSearchCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
from sklearn.preprocessing import LabelEncoder
from sklearn.pipeline import FeatureUnion
from sklearn.metrics import (
    classification_report, confusion_matrix, accuracy_score, f1_score
)
import joblib

from config import (
    BASE_DIR, DATASETS, MODEL_PATH, VECTORIZER_PATH, LABEL_ENCODER_PATH,
    RANDOM_STATE, TEST_SIZE, NGRAM_RANGE, MAX_FEATURES, LABEL_MAP, LABELS,
    INCLUDE_SYNTHETIC, TARGET_RATIO, MIN_SAMPLES_PER_CLASS,
    CHAR_NGRAM_RANGE, CHAR_MAX_FEATURES
)
from preprocessing import preprocess_text


def load_and_combine_datasets() -> pd.DataFrame:
    """
    Load dan gabungkan semua dataset.

    Kolom teks/label diambil dari config.DATASETS (eksak per file), bukan
    ditebak via keyword. Versi lama menebak dengan exact match, sehingga
    file dengan kolom "Text Tweet" / "Instagram Comment Text" gagal
    terdeteksi dan 4 dataset dilewati tanpa error yang terlihat.
    """
    all_data = []
    provenance = []

    for name, spec in DATASETS.items():
        path = spec["path"]
        text_col = spec["text"]
        label_col = spec["label"]

        # Dataset sintetis (netizen) di-skip kecuali diaktifkan eksplisit.
        if spec.get("experimental") and not INCLUDE_SYNTHETIC:
            provenance.append({
                "dataset": name,
                "status": "SKIPPED (synthetic data, INCLUDE_SYNTHETIC=False)",
                "rows_raw": 0, "rows_kept": 0,
                "text_col": text_col, "label_col": label_col,
            })
            print(f"  [SKIP] {name}: data sintetis, "
                  f"diaktifkan lewat INCLUDE_SYNTHETIC=True")
            continue

        if not os.path.exists(path):
            provenance.append({
                "dataset": name, "status": "MISSING FILE",
                "rows_raw": 0, "rows_kept": 0, "text_col": text_col,
                "label_col": label_col,
            })
            print(f"  [MISSING] {name}: {path}")
            continue

        try:
            df = pd.read_csv(path, encoding='utf-8', on_bad_lines='skip')
        except Exception as e:
            provenance.append({
                "dataset": name, "status": f"READ ERROR: {e}",
                "rows_raw": 0, "rows_kept": 0, "text_col": text_col,
                "label_col": label_col,
            })
            print(f"  [ERROR] {name}: {e}")
            continue

        rows_raw = len(df)

        # Verifikasi kolom yang dikonfigurasi benar-benar ada.
        missing = [c for c in (text_col, label_col) if c not in df.columns]
        if missing:
            provenance.append({
                "dataset": name,
                "status": f"COLUMN MISSING: {', '.join(missing)}",
                "rows_raw": rows_raw, "rows_kept": 0,
                "text_col": text_col, "label_col": label_col,
            })
            print(f"  [COL MISS] {name}: kolom tidak ditemukan -> {missing}")
            print(f"             kolom yang tersedia: {list(df.columns)}")
            continue

        subset = df[[text_col, label_col]].copy()
        subset.columns = ['text', 'label']
        # Buang baris dengan teks atau label kosong SEBELUM digabung.
        before = len(subset)
        subset['text'] = subset['text'].astype(str).str.strip()
        subset = subset[
            (subset['text'] != '') &
            (subset['text'].str.lower() != 'nan') &
            subset['label'].notna() &
            (subset['label'].astype(str).str.strip() != '')
        ]
        rows_kept = len(subset)

        if rows_kept == 0:
            provenance.append({
                "dataset": name, "status": "ALL ROWS EMPTY",
                "rows_raw": rows_raw, "rows_kept": 0,
                "text_col": text_col, "label_col": label_col,
            })
            print(f"  [EMPTY] {name}: semua baris kosong setelah filter")
            continue

        subset['source'] = name
        all_data.append(subset)
        provenance.append({
            "dataset": name, "status": "OK",
            "rows_raw": rows_raw, "rows_kept": rows_kept,
            "text_col": text_col, "label_col": label_col,
        })
        print(f"  [OK] {name}: {rows_kept}/{rows_raw} baris "
              f"({before - rows_kept} kosong dibuang) "
              f"[{text_col} | {label_col}]")

    if not all_data:
        raise ValueError(
            "Tidak ada dataset yang berhasil dimuat. "
            "Periksa DATASETS di config.py."
        )

    combined = pd.concat(all_data, ignore_index=True)

    # Simpan provenance untuk laporan proposal.
    prov_df = pd.DataFrame(provenance)
    prov_path = os.path.join(BASE_DIR, 'dataset_provenance.csv')
    prov_df.to_csv(prov_path, index=False, encoding='utf-8')

    print("\n" + "=" * 62)
    print("RINGKASAN PEMUATAAN DATASET")
    print("=" * 62)
    print(prov_df.to_string(index=False))
    print("=" * 62)
    ok = prov_df[prov_df['status'] == 'OK']
    print(f"Dataset terpakai : {len(ok)}/{len(prov_df)}")
    print(f"Baris sebelum filter: {prov_df['rows_raw'].sum()}")
    print(f"Baris sesudah filter: {prov_df['rows_kept'].sum()}")
    print(f"Total digabung   : {len(combined)}")
    print(f"Tabel provenance : {prov_path}")

    failed = prov_df[prov_df['status'] != 'OK']
    if len(failed):
        print("\nPERINGATAN - dataset TIDAK masuk training:")
        for _, r in failed.iterrows():
            print(f"  - {r['dataset']}: {r['status']}")

    print("\nDistribusi label per sumber:")
    for src, grp in combined.groupby('source'):
        vc = grp['label'].value_counts().to_dict()
        print(f"  {src:22} {vc}")

    print(f"\nTotal combined: {len(combined)} samples")

    return combined


from preprocessing import preprocess_text, is_neutral_inquiry


def standardize_labels(df: pd.DataFrame) -> pd.DataFrame:
    """Standardize labels ke format Positive/Negative/Neutral dan terapkan Inquiry Filter."""
    def map_label(row):
        text = str(row['text'])
        label = row['label']
        
        # PENDEKATAN A: Rule-based Inquiry Filter
        # Jika teks adalah pertanyaan informatif murni tanpa kata kekecewaan, kunci ke Neutral
        if is_neutral_inquiry(text):
            return "Neutral"

        if pd.isna(label):
            return None
        
        # Convert to string and lowercase
        label_str = str(label).lower().strip()
        
        # Check direct mapping
        if label_str in LABEL_MAP:
            return LABEL_MAP[label_str]
        
        # Try integer mapping
        try:
            label_int = int(float(label_str))
            if label_int in LABEL_MAP:
                return LABEL_MAP[label_int]
        except:
            pass
        
        # Keyword matching
        if any(neg in label_str for neg in ['neg', 'bad', 'buruk', 'jelek']):
            return "Negative"
        elif any(pos in label_str for pos in ['pos', 'good', 'bagus', 'baik']):
            return "Positive"
        elif any(neu in label_str for neu in ['neu', 'netral']):
            return "Neutral"
        
        return None
    
    df['label_std'] = df.apply(map_label, axis=1)
    
    # Remove rows with unmapped labels
    before = len(df)
    df = df.dropna(subset=['label_std'])
    after = len(df)
    
    if before != after:
        print(f"  ⚠️ Removed {before - after} rows with unmapped labels")
    
    return df


def deduplicate(df: pd.DataFrame) -> pd.DataFrame:
    """
    Buang baris duplikat berdasarkan teks yang sudah diproses.

    WAJIB dilakukan sebelum train/test split. Dataset 'netizen' hanya
    punya 146 teks berbeda dalam 2194 baris (tiap teks diulang ~15x).
    Tanpa dedup, teks yang sama masuk train DAN test, dan akurasi
    melonjak palsu (96.5%) karena model cuma menghafal.
    """
    before = len(df)

    # Label conflicts: kalau satu teks punya >1 label, ambil yang paling sering.
    conflict = df.groupby('processed_text')['label_std'].nunique()
    n_conflict = int((conflict > 1).sum())
    if n_conflict:
        print(f"  [WARNING] {n_conflict} teks punya label konflik, "
              f"label paling sering dipakai")
        df = df.sort_values(
            'label_std',
            key=lambda s: s.map(df.groupby('processed_text')['label_std']
                                .value_counts().to_dict()).fillna(0),
            ascending=False
        )

    df = df.drop_duplicates(subset=['processed_text'], keep='first')
    after = len(df)

    print(f"  [DEDUP] {before} -> {after} baris "
          f"({before - after} duplikat dibuang)")

    if after < 200:
        print("  [WARNING] Sisa data sangat sedikit, "
              "hasil evaluasi tidak reliable.")

    return df


def drop_underrepresented_classes(df: pd.DataFrame) -> pd.DataFrame:
    """
    Buang kelas dengan terlalu sedikit baris unik.

    Kelas dengan < MIN_SAMPLES_PER_CLASS baris tidak bisa dievaluasi
    secara bermakna (F1-nya berbasis 1-2 contoh) dan justru merusak
    stratify split. DIBUANG, bukan di-oversample, karena mengulang
    36 baris jadi 2.000 hanya akan menghasilkan model yang menghafal,
    bukan menambah informasi.
    """
    vc = df['label_std'].value_counts()
    keep = vc[vc >= MIN_SAMPLES_PER_CLASS]
    drop = vc[vc < MIN_SAMPLES_PER_CLASS]

    if len(drop) == 0:
        print(f"  [CLASSES] semua kelas >= {MIN_SAMPLES_PER_CLASS} baris, "
              f"tidak ada yang dibuang")
        return df

    print(f"  [CLASSES] minimum {MIN_SAMPLES_PER_CLASS} baris per kelas")
    for lab, n in drop.items():
        print(f"    - {lab}: {n} baris, DIBUANG (data tidak cukup)")
    for lab, n in keep.items():
        print(f"    - {lab}: {n} baris, dipakai")

    df = df[df['label_std'].isin(keep.index)].copy()
    return df


def oversample_minority(
    X: pd.Series, y: pd.Series, target_ratio: float = TARGET_RATIO
) -> tuple:
    """
    Oversampling kelas minoritas di TRAIN SET saja.

    Diterapkan setelah split supaya data test tetap bersih.
    Hanya mengubah frekuensi training, bukan menambah informasi
    baru - TF-IDF + LinearSVC sudah punya class_weight='balanced',
    jadi oversampling hanya dipakai bila rasio masih tidak seimbang.
    """
    if target_ratio <= 1.0:
        return X, y

    vc = y.value_counts()
    max_n = vc.max()
    print(f"\n  [OVERSAMPLE] rasio target {target_ratio}:1")
    print(f"    sebelum: {vc.to_dict()}")

    frames_X, frames_y = [X], [y]
    for lab, n in vc.items():
        if n >= max_n:
            continue
        target = min(int(max_n / target_ratio), max_n * 3)
        need = target - n
        if need <= 0:
            continue
        idx = y[y == lab].index
        extra = X.loc[y.index[y == lab]].sample(
            n=need, replace=True, random_state=RANDOM_STATE
        )
        frames_X.append(extra)
        frames_y.append(pd.Series([lab] * need, index=extra.index))
        print(f"    {lab}: +{need} (duplikasi, total {target})")

    X_out = pd.concat(frames_X)
    y_out = pd.concat(frames_y)
    print(f"    sesudah: {y_out.value_counts().to_dict()}")
    return X_out, y_out


def prepare_data(df: pd.DataFrame) -> tuple:
    """Preprocess, dedup, filter kelas, oversample, lalu split."""
    print("\n🔄 Preprocessing texts...")

    # Clean and preprocess
    df['processed_text'] = df['text'].apply(
        lambda x: preprocess_text(str(x), emoji_mode="sentiment", use_stemming=False)
    )

    # Remove empty texts
    df = df[df['processed_text'].str.len() > 2]

    # DEDUP sebelum split - mencegah data leakage
    df = deduplicate(df)

    # Buang kelas yang tidak punya data cukup
    df = drop_underrepresented_classes(df)

    # Encode labels
    label_encoder = LabelEncoder()
    active_labels = sorted(df['label_std'].unique())
    label_encoder.classes_ = np.array(active_labels)
    df['label_encoded'] = df['label_std'].apply(active_labels.index)

    print(f"\n📊 Label distribution:")
    print(df['label_std'].value_counts())
    print(f"  Rasio max/min: "
          f"{df['label_std'].value_counts().max() / df['label_std'].value_counts().min():.2f}")

    # Split data with stratification
    X_train, X_test, y_train, y_test = train_test_split(
        df['processed_text'],
        df['label_encoded'],
        test_size=TEST_SIZE,
        random_state=RANDOM_STATE,
        stratify=df['label_encoded']
    )

    # Oversampling SETELAH split - test set tetap bersih
    X_train, y_train = oversample_minority(X_train, y_train)

    print(f"\n✅ Train size: {len(X_train)}, Test size: {len(X_test)}")

    return X_train, X_test, y_train, y_test, label_encoder



def create_tfidf_vectorizer() -> FeatureUnion:
    """Buat gabungan Word n-gram + Char n-gram TF-IDF Vectorizer.
    
    Word n-gram menangkap makna kata dan frasa ("tidak bagus", "sangat enak").
    Char n-gram menangkap pola sub-kata sehingga typo, singkatan, dan variasi
    ejaan warganet ("jeleeek", "bgs", "mantul") tetap bisa dikenali.
    """
    word_tfidf = TfidfVectorizer(
        analyzer='word',
        ngram_range=NGRAM_RANGE,
        max_features=MAX_FEATURES,
        min_df=2,
        max_df=0.95,
        sublinear_tf=True,
        strip_accents='unicode',
        lowercase=True
    )
    char_tfidf = TfidfVectorizer(
        analyzer='char_wb',
        ngram_range=CHAR_NGRAM_RANGE,
        max_features=CHAR_MAX_FEATURES,
        min_df=2,
        max_df=0.95,
        sublinear_tf=True,
        strip_accents='unicode',
        lowercase=True
    )
    vectorizer = FeatureUnion([
        ('word', word_tfidf),
        ('char', char_tfidf),
    ])
    return vectorizer


def train_svm(X_train_tfidf, y_train) -> LinearSVC:
    """Train SVM model dengan class balancing dan GridSearch untuk C optimal."""
    print("\n🤖 Training SVM model dengan GridSearchCV...")
    print("   Mencari C optimal dari [0.1, 0.5, 1.0, 2.0, 5.0]...")
    
    svc = LinearSVC(
        class_weight='balanced',
        random_state=RANDOM_STATE,
        max_iter=20000,
        dual=False,
    )
    
    param_grid = {'C': [0.1, 0.5, 1.0, 2.0, 5.0]}
    
    grid = GridSearchCV(
        svc,
        param_grid,
        cv=5,
        scoring='f1_macro',
        n_jobs=-1,
        verbose=1,
    )
    grid.fit(X_train_tfidf, y_train)
    
    print(f"\n   Best C: {grid.best_params_['C']}")
    print(f"   Best CV Macro-F1: {grid.best_score_:.4f}")
    for params, mean_score, std_score in zip(
        grid.cv_results_['params'],
        grid.cv_results_['mean_test_score'],
        grid.cv_results_['std_test_score'],
    ):
        print(f"     C={params['C']:<5} -> F1={mean_score:.4f} (+/-{std_score:.4f})")
    
    print("✅ Training completed!")
    return grid.best_estimator_


def evaluate_model(model, X_test_tfidf, y_test, label_encoder) -> dict:
    """Evaluasi model."""
    print("\n" + "="*50)
    print("📈 MODEL EVALUATION")
    print("="*50)

    y_pred = model.predict(X_test_tfidf)

    # Pakai HANYA label yang benar-benar ada di data. label_encoder.classes_
    # berisi label aktif, bukan konstanta LABELS yang bisa 3 elemen.
    active = [str(c) for c in label_encoder.classes_]
    print(f"  Label aktif: {active}")

    accuracy = accuracy_score(y_test, y_pred)
    print(f"\n🎯 Accuracy: {accuracy:.4f}")

    print("\n📋 Classification Report:")
    report = classification_report(
        y_test, y_pred, target_names=active, zero_division=0
    )
    print(report)

    # Macro F1 = metrik utama. Akurasi menipu saat kelas tidak seimbang.
    macro_f1 = f1_score(y_test, y_pred, average='macro', zero_division=0)
    print(f"📌 Macro F1 (metrik utama): {macro_f1:.4f}")

    print("\n🔢 Confusion Matrix:")
    cm = confusion_matrix(y_test, y_pred, labels=range(len(active)))
    print(f"    (baris = aktual, kolom = prediksi, urutan: {active})")
    print(cm)

    return {
        'accuracy': accuracy,
        'macro_f1': float(macro_f1),
        'labels': active,
        'confusion_matrix': cm.tolist(),
        'classification_report': report,
    }


def save_models(model, vectorizer, label_encoder):
    """Simpan model, vectorizer, dan label encoder."""
    os.makedirs(os.path.dirname(MODEL_PATH), exist_ok=True)
    
    joblib.dump(model, MODEL_PATH)
    joblib.dump(vectorizer, VECTORIZER_PATH)
    joblib.dump(label_encoder, LABEL_ENCODER_PATH)
    
    print(f"\n💾 Models saved:")
    print(f"  - Model: {MODEL_PATH}")
    print(f"  - Vectorizer: {VECTORIZER_PATH}")
    print(f"  - Label Encoder: {LABEL_ENCODER_PATH}")


def main():
    """Main training pipeline."""
    print("="*50)
    print("🚀 SENTIMENT ANALYSIS - SVM TRAINING")
    print("="*50)
    
    # 1. Load all datasets
    print("\n📂 Loading datasets...")
    df = load_and_combine_datasets()
    
    # 2. Standardize labels
    print("\n🏷️ Standardizing labels...")
    df = standardize_labels(df)
    
    # 3. Prepare data
    X_train, X_test, y_train, y_test, label_encoder = prepare_data(df)
    
    # 4. Create and fit TF-IDF vectorizer
    print("\n📊 Creating TF-IDF features...")
    vectorizer = create_tfidf_vectorizer()
    X_train_tfidf = vectorizer.fit_transform(X_train)
    X_test_tfidf = vectorizer.transform(X_test)
    
    print(f"  TF-IDF shape: {X_train_tfidf.shape}")
    print(f"  Total features (word + char n-gram): {X_train_tfidf.shape[1]}")
    
    # 5. Train model
    model = train_svm(X_train_tfidf, y_train)
    
    # 6. Evaluate
    metrics = evaluate_model(model, X_test_tfidf, y_test, label_encoder)
    
    # 7. Save models
    save_models(model, vectorizer, label_encoder)
    
    print("\n" + "="*50)
    print("✅ TRAINING COMPLETE!")
    print("="*50)
    
    return model, vectorizer, label_encoder, metrics


if __name__ == "__main__":
    main()
