# DSP Image Compression Tool

A web-based DSP project that demonstrates image compression algorithms (JPEG / DCT and JPEG2000 / DWT) step by step.

## Features

- **JPEG (DCT):** 8x8 block splitting, 2D DCT, quantization and inverse transform
- **JPEG2000 (DWT):** Multi-level wavelet transform, selectable wavelet filters, lossy / lossless mode
- **Huffman coding**
- Quality measurement with **PSNR**
- Block-level processing visualization

## Project Structure

```
├── index.html        # Main interface
├── docs.html         # "How it works" page
├── script.js         # Frontend logic
├── style.css         # Styles
├── start.bat         # One-click launcher for Windows
├── assets/           # Images
└── backend/
    ├── main.py           # FastAPI server (/compress, /process_block)
    ├── dsp_engine.py     # DCT / DWT / PSNR computations
    ├── huffman.py        # Huffman coding
    └── requirements.txt
```

## Setup and Running

Requirement: Python 3.11+

**Windows:** Double-click `start.bat`.

**Manual:**

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn main:app --reload
```

Then open `index.html` in your browser. The backend runs at `http://127.0.0.1:8000`.
