import csv
from pathlib import Path

DATA_DIR = Path(__file__).resolve().parents[2] / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
output_path = DATA_DIR / "question_dataset.csv"

templates = [
    "Berapa harga {}?",
    "Dimana saya bisa beli {}?",
    "Buka jam berapa toko {}?",
    "Apakah {} tersedia?",
    "Bagaimana cara menghubungi {}?",
    "Kapan promo {} dimulai?",
    "Siapa yang dapat membantu saya dengan {}?",
    "Apa syarat untuk mendapatkan {}?",
    "Kenapa {} tidak muncul di aplikasi?",
    "Apakah ada diskon untuk {}?",
]
products = ["produk A", "produk B", "layanan X", "layanan Y"]

rows = []
for i in range(200):
    tmpl = templates[i % len(templates)]
    prod = products[i % len(products)]
    text = tmpl.format(prod)
    rows.append([text, "Neutral"])

with open(output_path, "w", newline='', encoding='utf-8') as f:
    writer = csv.writer(f)
    writer.writerow(["raw_text", "label_sentiment"])
    writer.writerows(rows)
print(f"Generated {len(rows)} question samples at {output_path}")
