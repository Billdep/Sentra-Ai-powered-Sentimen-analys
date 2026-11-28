"""
SENTRA AI - Data Pipeline & Model Integrity Test Suite
Unit tests for data cleaning, text normalization, duplicate fingerprinting,
leakage detection, and split validity.
"""
import os
import sys
import unittest
import pandas as pd

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, BASE_DIR)
sys.path.insert(0, os.path.join(BASE_DIR, "scripts"))

from clean_datasets import clean_social_text, make_normalized_fingerprint, LABEL_STANDARDIZATION
from preprocessing import convert_emojis, clean_text, preprocess_text

class TestSentraDataPipeline(unittest.TestCase):

    def test_clean_social_text_preserves_emojis(self):
        text = "Pelayanan mantap bangett! Recommended 👍🔥"
        cleaned = clean_social_text(text)
        self.assertIn("👍", cleaned)
        self.assertIn("🔥", cleaned)
        self.assertIn("Pelayanan", cleaned)

    def test_clean_social_text_strips_placeholder_tags(self):
        text = "<USERNAME> barang saya kapan dikirim? <URL> tolong respon <PROVIDER_NAME>"
        cleaned = clean_social_text(text)
        self.assertNotIn("<USERNAME>", cleaned)
        self.assertNotIn("<URL>", cleaned)
        self.assertNotIn("<PROVIDER_NAME>", cleaned)
        self.assertIn("barang saya kapan dikirim", cleaned)

    def test_clean_social_text_removes_retweet_prefix(self):
        text = "RT : @jokowi selamat pagi indonesia"
        cleaned = clean_social_text(text)
        self.assertFalse(cleaned.lower().startswith("rt"))

    def test_normalized_fingerprint_ignores_mentions_and_case(self):
        text1 = "Barang sudah sampai kak @toko_bagus #Recomended!"
        text2 = "barang SUDAH sampai KAK @seller_lain #bintanglima"
        fp1 = make_normalized_fingerprint(text1)
        fp2 = make_normalized_fingerprint(text2)
        # Both share the core semantic tokens 'barang sudah sampai kak'
        self.assertEqual(fp1, fp2)

    def test_label_standardization_mappings(self):
        self.assertEqual(LABEL_STANDARDIZATION["positif"], "Positive")
        self.assertEqual(LABEL_STANDARDIZATION["negatif"], "Negative")
        self.assertEqual(LABEL_STANDARDIZATION["netral"], "Neutral")
        self.assertEqual(LABEL_STANDARDIZATION["2"], "Positive")
        self.assertEqual(LABEL_STANDARDIZATION["0"], "Negative")
        self.assertEqual(LABEL_STANDARDIZATION["1"], "Neutral")

    def test_emoji_converter_maps_sentiment_tokens(self):
        text = "Keren 👍 jelek 👎"
        converted = convert_emojis(text, mode="sentiment")
        self.assertIn("EMOJI_POS", converted)
        self.assertIn("EMOJI_NEG", converted)

    def test_processed_splits_exist_and_leakage_free(self):
        train_p = os.path.join(BASE_DIR, "data", "processed", "train.csv")
        val_p = os.path.join(BASE_DIR, "data", "processed", "val.csv")
        test_p = os.path.join(BASE_DIR, "data", "processed", "test.csv")

        self.assertTrue(os.path.exists(train_p), "train.csv must exist")
        self.assertTrue(os.path.exists(val_p), "val.csv must exist")
        self.assertTrue(os.path.exists(test_p), "test.csv must exist")

        df_train = pd.read_csv(train_p)
        df_val = pd.read_csv(val_p)
        df_test = pd.read_csv(test_p)

        # Check column consistency
        for col in ["id", "raw_text", "label_sentiment", "processed_text"]:
            self.assertIn(col, df_train.columns)
            self.assertIn(col, df_val.columns)
            self.assertIn(col, df_test.columns)

        # Check zero overlap
        s_train = set(df_train['raw_text'].apply(make_normalized_fingerprint))
        s_val = set(df_val['raw_text'].apply(make_normalized_fingerprint))
        s_test = set(df_test['raw_text'].apply(make_normalized_fingerprint))

        self.assertEqual(len(s_train.intersection(s_val)), 0, "No leak between Train and Val")
        self.assertEqual(len(s_train.intersection(s_test)), 0, "No leak between Train and Test")
        self.assertEqual(len(s_val.intersection(s_test)), 0, "No leak between Val and Test")

    def test_label_validity_in_splits(self):
        train_p = os.path.join(BASE_DIR, "data", "processed", "train.csv")
        df_train = pd.read_csv(train_p)
        valid_labels = {"Positive", "Negative", "Neutral"}
        for lbl in df_train['label_sentiment'].unique():
            self.assertIn(lbl, valid_labels)

if __name__ == "__main__":
    unittest.main()
