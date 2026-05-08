"""
Training Script untuk Sentiment Analysis dengan SVM
Mendukung multiple datasets dan label formats
"""
import os
import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score
import joblib

from config import (
    DATASETS, MODEL_PATH, VECTORIZER_PATH, LABEL_ENCODER_PATH,
    RANDOM_STATE, TEST_SIZE, NGRAM_RANGE, MAX_FEATURES, LABEL_MAP, LABELS
)
from preprocessing import preprocess_text


def load_and_combine_datasets() -> pd.DataFrame:
    """Load dan gabungkan semua dataset yang tersedia."""
    all_data = []
    
    for name, path in DATASETS.items():
        if not os.path.exists(path):
            print(f"  ⚠️ Dataset '{name}' tidak ditemukan: {path}")
            continue
            
        try:
            df = pd.read_csv(path, encoding='utf-8', on_bad_lines='skip')
            
            # Identify text and label columns
            text_col = None
            label_col = None
            
            # Common text column names
            for col in ['raw_text', 'text', 'review_text', 'tweet', 'comment', 'content', 'Text']:
                if col in df.columns:
                    text_col = col
                    break
            
            # Common label column names  
            for col in ['label_sentiment', 'sentiment', 'label', 'Label', 'Sentiment']:
                if col in df.columns:
                    label_col = col
                    break
            
            if text_col and label_col:
                subset = df[[text_col, label_col]].copy()
                subset.columns = ['text', 'label']
                subset['source'] = name
                all_data.append(subset)
                print(f"  ✅ Loaded '{name}': {len(subset)} samples")
            else:
                print(f"  ⚠️ Could not identify columns in '{name}': {df.columns.tolist()}")
                
        except Exception as e:
            print(f"  ❌ Error loading '{name}': {e}")
    
    if not all_data:
        raise ValueError("No datasets loaded!")
    
    combined = pd.concat(all_data, ignore_index=True)
    print(f"\n📊 Total combined: {len(combined)} samples")
    
    return combined


def standardize_labels(df: pd.DataFrame) -> pd.DataFrame:
    """Standardize labels ke format Positive/Negative/Neutral."""
    def map_label(label):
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
    
    df['label_std'] = df['label'].apply(map_label)
    
    # Remove rows with unmapped labels
    before = len(df)
    df = df.dropna(subset=['label_std'])
    after = len(df)
    
    if before != after:
        print(f"  ⚠️ Removed {before - after} rows with unmapped labels")
    
    return df


def prepare_data(df: pd.DataFrame) -> tuple:
    """Preprocess data dan split train/test."""
    print("\n🔄 Preprocessing texts...")
    
    # Clean and preprocess
    df['processed_text'] = df['text'].apply(
        lambda x: preprocess_text(str(x), emoji_mode="sentiment", use_stemming=False)
    )
    
    # Remove empty texts
    df = df[df['processed_text'].str.len() > 2]
    
    # Encode labels
    label_encoder = LabelEncoder()
    label_encoder.classes_ = np.array(LABELS)
    df['label_encoded'] = df['label_std'].apply(lambda x: LABELS.index(x))
    
    print(f"\n📊 Label distribution:")
    print(df['label_std'].value_counts())
    
    # Split data with stratification
    X_train, X_test, y_train, y_test = train_test_split(
        df['processed_text'],
        df['label_encoded'],
        test_size=TEST_SIZE,
        random_state=RANDOM_STATE,
        stratify=df['label_encoded']
    )
    
    print(f"\n✅ Train size: {len(X_train)}, Test size: {len(X_test)}")
    
    return X_train, X_test, y_train, y_test, label_encoder


def create_tfidf_vectorizer() -> TfidfVectorizer:
    """Buat TF-IDF Vectorizer dengan konfigurasi optimal."""
    vectorizer = TfidfVectorizer(
        ngram_range=NGRAM_RANGE,
        max_features=MAX_FEATURES,
        min_df=2,
        max_df=0.95,
        sublinear_tf=True,
        strip_accents='unicode',
        lowercase=True
    )
    return vectorizer


def train_svm(X_train_tfidf, y_train) -> LinearSVC:
    """Train SVM model dengan class balancing."""
    print("\n🤖 Training SVM model...")
    
    model = LinearSVC(
        class_weight='balanced',
        random_state=RANDOM_STATE,
        max_iter=10000,
        C=1.0,
        dual=True
    )
    
    model.fit(X_train_tfidf, y_train)
    print("✅ Training completed!")
    
    return model


def evaluate_model(model, X_test_tfidf, y_test, label_encoder) -> dict:
    """Evaluasi model."""
    print("\n" + "="*50)
    print("📈 MODEL EVALUATION")
    print("="*50)
    
    y_pred = model.predict(X_test_tfidf)
    
    accuracy = accuracy_score(y_test, y_pred)
    print(f"\n🎯 Accuracy: {accuracy:.4f}")
    
    print("\n📋 Classification Report:")
    print(classification_report(y_test, y_pred, target_names=LABELS))
    
    print("\n🔢 Confusion Matrix:")
    cm = confusion_matrix(y_test, y_pred)
    print(cm)
    
    return {
        'accuracy': accuracy,
        'confusion_matrix': cm.tolist()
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
    print(f"  Vocabulary size: {len(vectorizer.vocabulary_)}")
    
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
