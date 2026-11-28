import os
import random
import pandas as pd

# Pastikan path ke ai/data/
AI_DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
os.makedirs(AI_DATA_DIR, exist_ok=True)
output_path = os.path.join(AI_DATA_DIR, "customer_inquiry_neutral.csv")

# Template pola pertanyaan konsumen UMKM / social media inquiry
inquiry_patterns = [
    # Harga
    "kak berapa harga {item}?",
    "halo min, untuk harga {item} satuannya brp ya?",
    "spill harga {item} dong kak?",
    "min bisikin harga {item} nya dong",
    "berapaan ya kak untuk {item} ini?",
    "harga paket {item} berapa min?",
    "kalo beli {item} per porsi harganya berapa kak?",
    "brp harganya ka?",
    "ini harganya berapaan min?",
    "kak price list untuk {item} bisa dikirim lewat dm?",
    "kak untuk {item} kena harga berapa?",
    
    # Lokasi & Buka Jam Berapa
    "kak toko offline nya dimana ya?",
    "lokasinya di sebelah mana min?",
    "buka jam berapa ya tokonya kak?",
    "ini alamat lengkap cafenya dimana kak?",
    "buka cabang di jakarta gak min?",
    "ada outlet di daerah bandung atau surabaya gak ya?",
    "toko bukanya dari jam berapa sampai jam berapa kak?",
    "bisa dine in langsung di tempat gak ya min?",
    "kalo mau mampir sekarang masih buka gak kak?",
    "hari minggu buka jam berapa kak?",
    
    # Ketersediaan Stok & Varian
    "apakah {item} masih ready stok?",
    "kak {item} rasa coklat masih ada gak ya?",
    "stok {item} ukuran L masih tersedia gak min?",
    "yg mana aja varian yang paling best seller kak?",
    "menu {item} ready hari ini gak kak?",
    "min kalo mau order {item} untuk besok siang bisa?",
    "ada varian non pedas gak untuk menu ini kak?",
    "apakah menu {item} ini halal min?",
    "kak untuk {item} bisa request tanpa gula?",
    "pilihan varian rasa untuk {item} apa saja ya?",
    
    # Pengiriman & Ongkir
    "bisa kirim ke luar kota gak ya kak?",
    "ongkir ke semarang berapa ya min?",
    "apakah bisa cod bayar di tempat kak?",
    "kalo order hari ini estimasi sampai kapan ya?",
    "pengiriman pakai ekspedisi apa ya min?",
    "ada promo free ongkir gak kak?",
    "bisa kirim lewat grab express atau gosend sameday gak?",
    
    # Pemesanan, Booking & Kontak
    "cara pemesanannya gimana ya kak?",
    "bisa reservasi tempat untuk 10 orang buat besok malam min?",
    "mau order via whatsapp nomornya berapa ya min?",
    "min cara pesan online nya lewat link bio atau shopee?",
    "apakah ada minimal order untuk {item} kak?",
    "kalo mau jadi reseller atau franchise hubungi kemana ya kak?",
    "kak mau tanya cara checkout di katalognya gimana ya?",
    "bisa booking untuk acara ulang tahun gak min?",
]

items = [
    "kopi susu gula aren", "croissant almond", "ayam geprek sambal matah", "seblak komplit",
    "brownies fudgy", "dimsum mentai", "hampers lebaran", "kaos polos oversize",
    "tote bag canvas", "dress batik", "hijab pashmina ceruty", "skincare toner",
    "paket catering makan siang", "snack box rapat", "nasi bakar cumi", "es teh solo",
    "roti sobek coklat keju", "cookies jar red velvet", "paket hemat berdua", "mie pedas level 3"
]

samples = []
# Buat ~400 sampel kombinasi realistis
for pattern in inquiry_patterns:
    for _ in range(9):
        item = random.choice(items)
        if "{item}" in pattern:
            text = pattern.format(item=item)
        else:
            text = pattern
        # Tambahkan variasi kapitalisasi / tanda baca
        if random.random() < 0.2:
            text = text.replace("?", " ???").lower()
        samples.append(text)

# Hapus duplikat
samples = list(dict.fromkeys(samples))
df = pd.DataFrame({
    "raw_text": samples,
    "label_sentiment": ["Neutral"] * len(samples)
})

df.to_csv(output_path, index=False, encoding="utf-8")
print(f"Berhasil membuat {len(df)} sampel Customer Inquiry Neutral di {output_path}")
