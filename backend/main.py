from fastapi import FastAPI, File, UploadFile, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import base64
import io
from PIL import Image
import dsp_engine

app = FastAPI(title="DSP Compression API")

# Allow CORS for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.post("/compress")
async def compress_image(
    file: UploadFile = File(...),
    mode: str = Form(...),
    algorithm: str = Form(...),
    quality: int = Form(...),
    levels: int = Form(...),
    wavelet_filter: str = Form(...)
):
    try:
        # 1. Read image
        contents = await file.read()
        img = Image.open(io.BytesIO(contents))
        
        # 2. Process image via DSP engine
        out_img, psnr, mse, cr = dsp_engine.process_image(
            img, mode, algorithm, quality, levels, wavelet_filter
        )
        
        # 3. Convert processed image to base64
        buffered = io.BytesIO()
        out_img.save(buffered, format="PNG")
        img_str = base64.b64encode(buffered.getvalue()).decode("utf-8")
        
        return JSONResponse(content={
            "status": "success",
            "metrics": {
                "psnr": psnr,
                "mse": mse,
                "cr": cr
            },
            "compressed_image_b64": img_str
        })
        
    except Exception as e:
        return JSONResponse(status_code=500, content={"status": "error", "message": str(e)})

from pydantic import BaseModel
from typing import List
import numpy as np

class BlockRequest(BaseModel):
    block: List[List[float]]
    quality: int
    level_shift: bool

@app.post("/process_block")
async def process_block(request: BlockRequest):
    try:
        block = np.array(request.block, dtype=np.float32)
        
        # 1. Level Shift
        if request.level_shift:
            shifted_block = block - 128.0
        else:
            shifted_block = block.copy()
            
        # 2. Forward DCT
        dct_coeffs = dsp_engine.custom_2d_dct(shifted_block)
        
        # 3. Quantization Matrix
        quality = request.quality
        scale = 5000 / quality if quality < 50 else 200 - 2 * quality
        q_matrix = np.floor((dsp_engine.Q_LUM * scale + 50) / 100)
        q_matrix[q_matrix == 0] = 1
        
        # 4. Quantization
        quantized = np.round(dct_coeffs / q_matrix)
        
        # 5. Dequantization
        dequantized = quantized * q_matrix
        
        # 6. IDCT
        reconstructed_shifted = dsp_engine.custom_2d_idct(dequantized)
        
        # 7. Reverse Level Shift
        if request.level_shift:
            reconstructed = reconstructed_shifted + 128.0
        else:
            reconstructed = reconstructed_shifted.copy()
            
        reconstructed = np.clip(np.round(reconstructed), 0, 255)
        
        # 8. Error
        error = np.abs(block - reconstructed)
        
        return JSONResponse(content={
            "status": "success",
            "original_block": block.astype(int).tolist(),
            "shifted_block": np.round(shifted_block).astype(int).tolist(),
            "dct_coeffs": np.round(dct_coeffs).astype(int).tolist(),
            "quantized_coeffs": quantized.astype(int).tolist(),
            "dequantized_coeffs": np.round(dequantized).astype(int).tolist(),
            "reconstructed_block": reconstructed.astype(int).tolist(),
            "error_block": np.round(error).astype(int).tolist(),
            "q_matrix": q_matrix.astype(int).tolist()
        })
    except Exception as e:
        return JSONResponse(status_code=500, content={"status": "error", "message": str(e)})

from fastapi.staticfiles import StaticFiles
import os

# Mount the parent directory to serve HTML/JS/CSS static files at root
parent_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
app.mount("/", StaticFiles(directory=parent_dir, html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000)

