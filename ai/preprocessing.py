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
INDONESIAN_STOPWORDS = set([
    'yang', 'di', 'dan', 'ini', 'itu', 'dengan', 'untuk', 'pada', 'adalah',
    'dari', 'dalam', 'akan', 'ke', 'ya', 'juga', 'sudah', 'saya', 'aku',
    'kamu', 'dia', 'mereka', 'kita', 'ada', 'tidak', 'bisa', 'lebih',
    'atau', 'tapi', 'jadi', 'kalau', 'karena', 'seperti', 'hanya', 'saja',
    'apa', 'lagi', 'masih', 'nya', 'yg', 'gak', 'ga', 'gue', 'gw', 'lu',
    'lo', 'udah', 'udh', 'aja', 'aj', 'bgt', 'banget', 'dong', 'deh',
    'sih', 'nih', 'tuh', 'kan', 'kok', 'lah', 'pun', 'jg', 'tp', 'krn',
    'utk', 'dgn', 'dr', 'sm', 'sama', 'ke', 'pd', 'org', 'org', 'yaa',
    'yaaa', 'wkwk', 'wkwkwk', 'haha', 'hehe', 'hihi', 'kwkw', 'awkwk'
])

try:
    ENGLISH_STOPWORDS = set(stopwords.words('english'))
except:
    nltk.download('stopwords', quiet=True)
    ENGLISH_STOPWORDS = set(stopwords.words('english'))

ALL_STOPWORDS = INDONESIAN_STOPWORDS.union(ENGLISH_STOPWORDS)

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
        result = text
        for char in text:
            if char in POSITIVE_EMOJIS:
                result = result.replace(char, ' EMOJI_POS ')
            elif char in NEGATIVE_EMOJIS:
                result = result.replace(char, ' EMOJI_NEG ')
            elif emoji.is_emoji(char):
                result = result.replace(char, '')  # Hapus emoji netral/ambigu
        return result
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
    
    words = text.split()
    stemmed = [stemmer.stem(w) for w in words]
    return ' '.join(stemmed)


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
    
    # 3. Remove stopwords
    if remove_stops:
        text = remove_stopwords(text)
    
    # 4. Stemming
    if use_stemming:
        text = stem_text(text)
    
    return text


# Contoh penggunaan
if __name__ == "__main__":
    samples = [
        "Produknya bagus banget! Recommended 👍",
        "Parah sih ini, kualitasnya jelek bgt 😤",
        "Nggak bagus, warnanya beda sama di foto",
        "Worth it banget sih ini, auto repurchase! 🔥💯",
        "@seller_official tolong cek DM ya, orderan saya belum sampai #complaint"
    ]
    
    print("=== Contoh Preprocessing ===\n")
    for sample in samples:
        processed = preprocess_text(sample)
        print(f"Original: {sample}")
        print(f"Processed: {processed}")
        print("-" * 50)

