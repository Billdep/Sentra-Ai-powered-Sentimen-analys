"""
Modul Preprocessing untuk Sentiment Analysis
Menangani teks Bahasa Indonesia, campuran Indo-English, slang, dan komentar pendek.
"""
import re
import string
from typing import Optional

# NLTK untuk stopwords
import nltk
try:
    from nltk.corpus import stopwords
except LookupError:
    nltk.download('stopwords', quiet=True)
    from nltk.corpus import stopwords

# Sastrawi untuk stemming Bahasa Indonesia
try:
    from Sastrawi.Stemmer.StemmerFactory import StemmerFactory
    SASTRAWI_AVAILABLE = True
except ImportError:
    SASTRAWI_AVAILABLE = False

# Emoji handling
import emoji

# Inisialisasi stemmer Indonesia (singleton pattern untuk efisiensi)
_stemmer = None

def get_stemmer():
    """Lazy initialization untuk Sastrawi stemmer."""
    global _stemmer
    if _stemmer is None:
        if not SASTRAWI_AVAILABLE:
            return None
        try:
            factory = StemmerFactory()
            # Try different method names for compatibility
            if hasattr(factory, 'createStemmer'):
                _stemmer = factory.createStemmer()
            elif hasattr(factory, 'create_stemmer'):
                _stemmer = factory.create_stemmer()
            else:
                # Fallback: return None, skip stemming
                return None
        except Exception:
            return None
    return _stemmer

# Stopwords gabungan Indonesia + English
# PENTING: Kata negasi (tidak, gak, ga, bukan, kurang, jangan, belum, nggak)
# dan intensifier sentiment (banget, bgt, sangat, sekali, parah) SENGAJA
# TIDAK dimasukkan ke stopwords karena mengubah makna sentimen.
# Contoh: "tidak bagus" tanpa "tidak" menjadi "bagus" -> salah prediksi.
INDONESIAN_STOPWORDS = set([
    'yang', 'di', 'dan', 'ini', 'itu', 'dengan', 'untuk', 'pada', 'adalah',
    'dari', 'dalam', 'akan', 'ke', 'ya', 'juga', 'sudah', 'saya', 'aku',
    'kamu', 'dia', 'mereka', 'kita', 'ada', 'bisa', 'lebih',
    'atau', 'jadi', 'kalau', 'karena', 'seperti', 'hanya', 'saja',
    'lagi', 'masih', 'nya', 'gue', 'gw', 'lu',
    'lo', 'udah', 'udh', 'aja', 'aj', 'dong', 'deh',
    'sih', 'nih', 'tuh', 'kan', 'kok', 'lah', 'pun', 'jg', 'tp', 'krn',
    'utk', 'dgn', 'dr', 'sm', 'sama', 'ke', 'pd', 'org',
    'wkwk', 'wkwkwk', 'haha', 'hehe', 'hihi', 'kwkw', 'awkwk'
])

try:
    ENGLISH_STOPWORDS = set(stopwords.words('english'))
except Exception:
    try:
        nltk.download('stopwords', quiet=True)
        ENGLISH_STOPWORDS = set(stopwords.words('english'))
    except Exception:
        ENGLISH_STOPWORDS = {
            'the', 'a', 'an', 'and', 'or', 'is', 'are', 'was', 'were', 'be', 'been',
            'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by', 'from', 'this', 'that',
            'it', 'its', 'i', 'me', 'my', 'you', 'your', 'we', 'our', 'they', 'their',
            'he', 'she', 'him', 'her', 'so', 'if', 'as', 'just', 'about', 'into',
        }

# Hapus kata negasi dari English stopwords juga (not, no, nor, don't, etc.)
ENGLISH_NEGATION_WORDS = {
    'not', 'no', 'nor', 'neither', 'never', 'nobody', 'nothing',
    "don't", "doesn't", "didn't", "won't", "wouldn't", "shouldn't",
    "couldn't", "isn't", "aren't", "wasn't", "weren't", "haven't",
    "hasn't", "hadn't", "can't", "cannot", "mustn't",
    'dont', 'doesnt', 'didnt', 'wont', 'wouldnt', 'shouldnt',
    'couldnt', 'isnt', 'arent', 'wasnt', 'werent', 'havent',
    'hasnt', 'hadnt', 'cant', 'mustnt',
    'but', 'however', 'although', 'though', 'very', 'really', 'too',
}
ENGLISH_STOPWORDS = ENGLISH_STOPWORDS - ENGLISH_NEGATION_WORDS

ALL_STOPWORDS = INDONESIAN_STOPWORDS.union(ENGLISH_STOPWORDS)

# ==============================================================================
# KAMUS SLANG INDONESIA - Normalisasi kata tidak baku ke kata baku
# ==============================================================================
SLANG_DICT = {
    # Negasi & konjungsi
    'gak': 'tidak', 'ga': 'tidak', 'gk': 'tidak', 'g': 'tidak',
    'nggak': 'tidak', 'ngga': 'tidak', 'kagak': 'tidak', 'tdk': 'tidak',
    'gx': 'tidak', 'kaga': 'tidak', 'ndak': 'tidak', 'enggak': 'tidak',
    'engga': 'tidak', 'ogah': 'tidak mau',
    'blm': 'belum', 'blom': 'belum',
    'tp': 'tapi', 'tpi': 'tapi',
    'krn': 'karena', 'karna': 'karena', 'soalnya': 'karena',
    'utk': 'untuk', 'bwt': 'buat', 'bt': 'buat',
    'dgn': 'dengan', 'dg': 'dengan',
    'yg': 'yang', 'yng': 'yang',
    'jg': 'juga', 'jga': 'juga',
    'sm': 'sama', 'ama': 'sama',
    # Intensifier (PENTING untuk sentimen)
    'bgt': 'sangat', 'banget': 'sangat', 'bngt': 'sangat',
    'bener': 'benar', 'bnr': 'benar',
    'bner': 'benar', 'emg': 'memang', 'emang': 'memang',
    # Sentimen positif
    'bgus': 'bagus', 'bgs': 'bagus', 'baguuus': 'bagus',
    'mantap': 'bagus', 'mantul': 'bagus', 'mantab': 'bagus',
    'mantuuul': 'bagus', 'keren': 'bagus', 'cakep': 'bagus',
    'oke': 'baik', 'ok': 'baik', 'okey': 'baik', 'okee': 'baik',
    'rekomen': 'rekomendasi', 'recommended': 'rekomendasi',
    'recomended': 'rekomendasi', 'recommend': 'rekomendasi',
    'worth': 'sepadan', 'worthit': 'sepadan',
    'puas': 'puas', 'puass': 'puas',
    'ramah': 'ramah', 'ramaah': 'ramah',
    'seneng': 'senang', 'senang': 'senang', 'suka': 'suka',
    'maknyus': 'enak', 'maknyoss': 'enak', 'nyaman': 'nyaman',
    # Sentimen negatif
    'jlk': 'jelek', 'jlek': 'jelek', 'jeleeek': 'jelek',
    'ancur': 'hancur', 'ancuuur': 'hancur',
    'zonk': 'mengecewakan', 'zonkk': 'mengecewakan',
    'payah': 'buruk', 'payaah': 'buruk',
    'nyesel': 'menyesal', 'nyeseeel': 'menyesal',
    'kapok': 'jera', 'kapokk': 'jera',
    'prnh': 'pernah', 'gajelas': 'tidak jelas',
    'ketipu': 'tertipu', 'nipu': 'menipu',
    'scam': 'penipuan', 'hoax': 'bohong',
    # Kata ganti / umum
    'sy': 'saya', 'ak': 'saya', 'gw': 'saya', 'gue': 'saya',
    'lu': 'kamu', 'lo': 'kamu',
    'org': 'orang', 'orng': 'orang',
    'pd': 'pada', 'dr': 'dari',
    'byk': 'banyak', 'bnyk': 'banyak',
    'sdh': 'sudah', 'udh': 'sudah', 'udah': 'sudah',
    'hrs': 'harus', 'hrus': 'harus',
    'dpt': 'dapat', 'bs': 'bisa',
    'skrg': 'sekarang', 'skr': 'sekarang',
    'lg': 'lagi', 'msh': 'masih',
    'trs': 'terus', 'trus': 'terus',
    'gmn': 'bagaimana', 'gimana': 'bagaimana',
    'knp': 'kenapa', 'knpa': 'kenapa',
    'dmn': 'dimana', 'dmna': 'dimana',
    'brp': 'berapa',
    'bkn': 'bukan', 'bknn': 'bukan',
    'aj': 'saja', 'aja': 'saja',
}

def normalize_slang(text: str) -> str:
    """Normalisasi kata slang/tidak baku ke kata baku Indonesia."""
    words = text.split()
    normalized = [SLANG_DICT.get(w, w) for w in words]
    return ' '.join(normalized)

def normalize_elongation(text: str) -> str:
    """Normalisasi huruf berulang: 'jeleeeeek' -> 'jeleek', 'baguuuus' -> 'baguus'.
    Mereduksi 3+ pengulangan karakter menjadi 2, mempertahankan pola dasar."""
    return re.sub(r'(.)\1{2,}', r'\1\1', text)

# Emoji sentiment mapping
# Trade-off: Mapping emoji ke token sentiment membantu menangkap ekspresi emosi
# tapi bisa menambah noise jika emoji ambigu. Pilihan: map ke token atau hapus.
POSITIVE_EMOJIS = {
    '😀', '😃', '😄', '😁', '😆', '😊', '🙂', '😍', '🥰', '😘', '❤️', '💕',
    '👍', '👏', '🔥', '💯', '✨', '🎉', '😎', '🤩', '💪', '👌', '💖', '💗',
    '🥳', '😇', '🤗', '💝', '💓', '💞', '💘', '♥️', '🌟', '⭐', '🏆'
}

NEGATIVE_EMOJIS = {
    '😢', '😭', '😤', '😠', '😡', '🤬', '💔', '👎', '😞', '😔', '😟', '😕',
    '🙁', '☹️', '😣', '😖', '😫', '😩', '🥺', '😰', '😨', '😱', '🤮', '🤢',
    '💩', '😒', '🙄', '😑', '😐', '😶', '🤡', '💀', '☠️'
}


def convert_emojis(text: str, mode: str = "sentiment") -> str:
    """
    Konversi emoji ke token atau hapus.
    
    Args:
        text: Teks input
        mode: 
            - "sentiment": Konversi ke token EMOJI_POS/EMOJI_NEG
            - "remove": Hapus semua emoji
            - "keep": Biarkan emoji apa adanya
    
    Trade-offs:
        - "sentiment": Membantu model menangkap ekspresi emosi, tapi bisa noisy
        - "remove": Bersih, tapi kehilangan informasi emosional
        - "keep": Mempertahankan info, tapi TF-IDF mungkin tidak handle dengan baik
    """
    if mode == "remove":
        return emoji.replace_emoji(text, replace='')
    elif mode == "sentiment":
        def replace_fn(chars, data_dict):
            if chars in POSITIVE_EMOJIS:
                return ' EMOJI_POS '
            elif chars in NEGATIVE_EMOJIS:
                return ' EMOJI_NEG '
            return ''
        return emoji.replace_emoji(text, replace=replace_fn)
    return text


def clean_text(text: str) -> str:
    """
    Membersihkan teks dari noise.
    
    Steps:
    1. Lowercase
    2. Hapus URLs
    3. Hapus mentions (@user)
    4. Hapus hashtags
    5. Hapus angka
    6. Hapus punctuation berlebihan
    7. Normalisasi whitespace
    """
    if not text or not isinstance(text, str):
        return ""
    
    # Lowercase
    text = text.lower()
    
    # Hapus URLs
    text = re.sub(r'https?://\S+|www\.\S+', '', text)
    
    # Hapus mentions
    text = re.sub(r'@\w+', '', text)
    
    # Hapus hashtags (tapi simpan kata setelah #)
    text = re.sub(r'#(\w+)', r'\1', text)
    
    # Hapus angka
    text = re.sub(r'\d+', '', text)
    
    # Hapus punctuation berlebihan (simpan satu)
    text = re.sub(r'[!]+', ' ! ', text)
    text = re.sub(r'[?]+', ' ? ', text)
    text = re.sub(r'[.]+', ' . ', text)
    
    # Hapus punctuation lainnya
    text = re.sub(r'[^\w\s!?.]', ' ', text)
    
    # Normalisasi whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    
    return text


def remove_stopwords(text: str, custom_stopwords: Optional[set] = None) -> str:
    """Hapus stopwords dari teks."""
    stopwords_set = custom_stopwords if custom_stopwords else ALL_STOPWORDS
    words = text.split()
    filtered = [w for w in words if w not in stopwords_set and len(w) > 1]
    return ' '.join(filtered)


def stem_text(text: str, use_stemming: bool = True) -> str:
    """
    Apply stemming untuk Bahasa Indonesia.
    
    Note: Stemming bisa membantu mengurangi variasi kata, tapi kadang
    menghilangkan nuansa (misal: "bagus" dan "membaguskan" jadi sama).
    Untuk komentar pendek, kadang lebih baik tanpa stemming.
    """
    if not use_stemming:
        return text
    
    stemmer = get_stemmer()
    if stemmer is None:
        return text  # Skip stemming if not available
    
    return stemmer.stem(text)


def preprocess_text(
    text: str,
    emoji_mode: str = "sentiment",
    use_stemming: bool = True,
    remove_stops: bool = True
) -> str:
    """
    Pipeline preprocessing lengkap.
    
    Args:
        text: Teks mentah
        emoji_mode: "sentiment", "remove", atau "keep"
        use_stemming: Apakah apply stemming
        remove_stops: Apakah hapus stopwords
    
    Returns:
        Teks yang sudah dipreprocess
    """
    # 1. Handle emoji
    text = convert_emojis(text, mode=emoji_mode)
    
    # 2. Clean text
    text = clean_text(text)
    
    # 3. Normalize elongation (jeleeeeek -> jeleek)
    text = normalize_elongation(text)
    
    # 4. Normalize slang (gak -> tidak, bgt -> sangat, etc.)
    text = normalize_slang(text)
    
    # 5. Remove stopwords
    if remove_stops:
        text = remove_stopwords(text)
    
    # 6. Stemming
    if use_stemming:
        text = stem_text(text)
    
    return text


# ==============================================================================
# PENDEKATAN A: ATURAN PENYARING PERTANYAAN NETRAL (RULE-BASED INQUIRY FILTER)
# ==============================================================================
INQUIRY_KEYWORDS = [
    "berapa", "brp", "yg mana", "yang mana", "dimana", "di mana",
    "buka jam berapa", "jam berapa", "kapan", "apakah", "apa saja",
    "gimana", "bagaimana", "bisa kirim", "ready", "stok", "ongkir",
    "spill", "alamat", "price list", "pricelist", "hubungi kemana", "kontak"
]

NEGATIVE_CRISIS_KEYWORDS = [
    "jelek", "kecewa", "parah", "rugi", "rusak", "benci", "kapok",
    "bohong", "penipu", "cacat", "bodong", "basi", "bau", "kotor",
    "anjing", "babi", "bangsat", "tai", "tolol", "goblok", "scam"
]

def is_neutral_inquiry(text: str) -> bool:
    """
    Pendekatan A: Filter kalimat tanya informatif murni di preprocessing / backend.
    
    Jika sebuah komentar mengandung pola tanya informatif (ada tanda tanya '?',
    atau memuat kata tanya operasional: "berapa", "brp", "yg mana", "dimana", dll)
    dan TIDAK memuat kata umpatan/kekecewaan/krisis ("jelek", "kecewa", "parah", dll),
    sistem otomatis menguncinya sebagai Neutral.
    
    Mencegah pertanyaan harga/operasional konsumen masuk ke Active Crisis Feed.
    """
    if not text or not isinstance(text, str):
        return False
        
    t = text.lower()
    
    # 1. Cek apakah ada kata kekecewaan/krisis negatif -> jika ada, JANGAN kunci ke netral
    if any(neg in t for neg in NEGATIVE_CRISIS_KEYWORDS):
        return False
        
    # 2. Cek apakah ada indikasi pertanyaan (tanda tanya atau pola kata tanya)
    has_q_mark = "?" in t
    has_inquiry_word = any(q in t for q in INQUIRY_KEYWORDS)
    
    # Validasi kuat: harus ada tanda tanya ATAU kata tanya yang jelas
    if has_q_mark and has_inquiry_word:
        return True
    if has_q_mark and any(w in t for w in ["min", "kak", "gan", "kakak", "admin", "harga", "buka"]):
        return True
    if any(t.startswith(prefix) for prefix in ["berapa ", "brp ", "dimana ", "buka jam berapa ", "apakah ", "kapan "]):
        return True
        
    return False


# Contoh penggunaan
if __name__ == "__main__":
    samples = [
        "Produknya bagus banget! Recommended 👍",
        "Parah sih ini, kualitasnya jelek bgt 😤",
        "Nggak bagus, warnanya beda sama di foto",
        "Worth it banget sih ini, auto repurchase! 🔥💯",
        "@seller_official tolong cek DM ya, orderan saya belum sampai #complaint",
        "halo kak berapa harga paket bundling nya?",
        "buka jam berapa ya tokonya min?",
        "kak kualitasnya jelek banget kenapa bisa rusak?",
    ]
    
    print("=== Contoh Preprocessing & Inquiry Filter ===\n")
    for sample in samples:
        is_inquiry = is_neutral_inquiry(sample)
        processed = preprocess_text(sample)
        print(f"Original : {sample}")
        print(f"Inquiry? : {is_inquiry} {'-> [LOCKED NEUTRAL]' if is_inquiry else ''}")
        print(f"Processed: {processed}")
        print("-" * 50)


