# DSP Image Compression Tool

Görüntü sıkıştırma algoritmalarını (JPEG / DCT ve JPEG2000 / DWT) adım adım gösteren web tabanlı bir DSP projesi.

## Özellikler

- **JPEG (DCT):** 8x8 bloklara ayırma, 2B DCT, kuantalama ve ters dönüşüm
- **JPEG2000 (DWT):** Çok seviyeli dalgacık dönüşümü, farklı dalgacık filtreleri, kayıplı / kayıpsız mod
- **Huffman kodlama**
- **PSNR** ile kalite ölçümü
- Blok bazlı işlem görselleştirmesi

## Proje Yapısı

```
├── index.html        # Ana arayüz
├── docs.html         # "Nasıl çalışır" sayfası
├── script.js         # Frontend mantığı
├── style.css         # Stiller
├── start.bat         # Windows için tek tıkla başlatma
├── assets/           # Görseller
└── backend/
    ├── main.py           # FastAPI sunucusu (/compress, /process_block)
    ├── dsp_engine.py     # DCT / DWT / PSNR hesaplamaları
    ├── huffman.py        # Huffman kodlama
    └── requirements.txt
```

## Kurulum ve Çalıştırma

Gereksinim: Python 3.11+

**Windows:** `start.bat` dosyasına çift tıklayın.

**Manuel:**

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Ardından `index.html` dosyasını tarayıcıda açın. Backend `http://127.0.0.1:8000` adresinde çalışır.
