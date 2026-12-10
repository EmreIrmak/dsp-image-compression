import numpy as np
from scipy.fft import dctn, idctn
import pywt
import math
import huffman
from PIL import Image

# Standard JPEG Luminance Quantization Matrix
Q_LUM = np.array([
    [16, 11, 10, 16,  24,  40,  51,  61],
    [12, 12, 14, 19,  26,  58,  60,  55],
    [14, 13, 16, 24,  40,  57,  69,  56],
    [14, 17, 22, 29,  51,  87,  80,  62],
    [18, 22, 37, 56,  68, 109, 103,  77],
    [24, 35, 55, 64,  81, 104, 113,  92],
    [49, 64, 78, 87, 103, 121, 120, 101],
    [72, 92, 95, 98, 112, 100, 103,  99]
])

# Custom DCT Matrix T (8x8) as defined on page 227 of the PDF
N_DCT = 8
T_DCT = np.zeros((N_DCT, N_DCT), dtype=np.float32)
for u in range(N_DCT):
    for x in range(N_DCT):
        c_u = 1.0 / math.sqrt(2.0) if u == 0 else 1.0
        T_DCT[u, x] = 0.5 * c_u * math.cos((2.0 * x + 1.0) * u * math.pi / 16.0)

def custom_2d_dct(block):
    """
    Applies the custom 2D DCT to an 8x8 block.
    Formula: F = T_DCT * block * T_DCT^T
    """
    return T_DCT @ block @ T_DCT.T

def custom_2d_idct(block):
    """
    Applies the custom 2D IDCT to an 8x8 block.
    Formula: f = T_DCT^T * block * T_DCT
    """
    return T_DCT.T @ block @ T_DCT

def calculate_psnr(original, compressed):
    mse = np.mean((original - compressed) ** 2)
    if mse == 0:
        return 100.0, 0.0
    max_pixel = 255.0
    psnr = 20 * math.log10(max_pixel / math.sqrt(mse))
    return round(float(psnr), 2), round(float(mse), 2)

def block_process(matrix, block_size, func):
    h, w = matrix.shape
    # Pad if necessary
    pad_h = (block_size - h % block_size) % block_size
    pad_w = (block_size - w % block_size) % block_size
    
    if pad_h > 0 or pad_w > 0:
        matrix = np.pad(matrix, ((0, pad_h), (0, pad_w)), mode='edge')
    
    new_h, new_w = matrix.shape
    result = np.zeros_like(matrix, dtype=np.float32)
    
    for i in range(0, new_h, block_size):
        for j in range(0, new_w, block_size):
            block = matrix[i:i+block_size, j:j+block_size]
            result[i:i+block_size, j:j+block_size] = func(block)
            
    # Crop back to original
    return result[:h, :w]

def process_jpeg_dct(image_array, quality):
    # Scale Q-matrix
    scale = 5000 / quality if quality < 50 else 200 - 2 * quality
    q_matrix = np.floor((Q_LUM * scale + 50) / 100)
    q_matrix[q_matrix == 0] = 1 # Prevent divide by zero
    
    # 1. Custom DCT
    dct_coeffs = block_process(image_array, 8, custom_2d_dct)
    
    # 2. Quantization
    def quantize(block):
        return np.round(block / q_matrix)
    
    quantized = block_process(dct_coeffs, 8, quantize)
    
    # Huffman Encoding / Decoding (FR-9, FR-11)
    reconstructed_quantized, bits_length = huffman.run_huffman_pipeline(quantized)
    
    total_elements = image_array.size
    original_bits = total_elements * 8 # assuming 8-bit image
    cr = max(1.0, original_bits / (bits_length + 1)) # Add 1 to avoid division by zero
    
    # 3. Dequantization
    def dequantize(block):
        return block * q_matrix
    
    dequantized = block_process(reconstructed_quantized, 8, dequantize)
    
    # 4. Custom IDCT
    reconstructed = block_process(dequantized, 8, custom_2d_idct)
    
    # Clip and round
    reconstructed = np.clip(np.round(reconstructed), 0, 255)
    return reconstructed, round(cr, 1)

def process_jpeg2000_dwt(image_array, quality, levels, wavelet_filter, is_lossy):
    # Mapping custom strings to pywt names
    wavelet_map = {
        'haar': 'haar',
        'daubechies': 'db4', # Example db
        '4band': 'sym4', # Approximate, pywt doesn't have native 4-band, use sym4
        'legall': 'bior2.2' # Biorthogonal 5/3 is bior2.2 in pywt
    }
    
    wavelet_name = wavelet_map.get(wavelet_filter, 'haar')
    
    # 1. DWT
    coeffs = pywt.wavedec2(image_array, wavelet_name, level=levels)
    
    cr = 1.0
    original_bits = image_array.size * 8
    
    if is_lossy:
        # Simple scalar quantization for DWT
        # Higher quality -> lower step size
        step = max(1, 100 - quality)
        
        quantized_coeffs = []
        total_bits = 0
        
        # Keep LL unchanged or lightly quantized
        ll = np.round(coeffs[0] / (step/2)) if step > 2 else coeffs[0]
        # Huffman LL
        rec_ll, bits = huffman.run_huffman_pipeline(ll)
        total_bits += bits
        quantized_coeffs.append(rec_ll)
        
        for details in coeffs[1:]:
            q_details = []
            for detail in details:
                q = np.round(detail / step)
                # Huffman detail
                rec_q, bits = huffman.run_huffman_pipeline(q)
                total_bits += bits
                q_details.append(rec_q)
            quantized_coeffs.append(tuple(q_details))
            
        cr = max(1.0, original_bits / (total_bits + 1))
        
        # Dequantize
        dequantized_coeffs = [quantized_coeffs[0] * (step/2) if step > 2 else quantized_coeffs[0]]
        for details in quantized_coeffs[1:]:
            dq_details = tuple(d * step for d in details)
            dequantized_coeffs.append(dq_details)
            
        coeffs = dequantized_coeffs
    else:
        # Lossless -> Huffman encode directly
        total_bits = 0
        rec_coeffs = []
        
        rec_ll, bits = huffman.run_huffman_pipeline(np.round(coeffs[0]))
        total_bits += bits
        rec_coeffs.append(rec_ll)
        
        for details in coeffs[1:]:
            rec_details = []
            for detail in details:
                rec_d, bits = huffman.run_huffman_pipeline(np.round(detail))
                total_bits += bits
                rec_details.append(rec_d)
            rec_coeffs.append(tuple(rec_details))
            
        cr = max(1.0, original_bits / (total_bits + 1))
        coeffs = rec_coeffs
        
    # 2. IDWT
    reconstructed = pywt.waverec2(coeffs, wavelet_name)
    
    # Ensure same shape
    h, w = image_array.shape
    reconstructed = reconstructed[:h, :w]
    
    # Clip and round
    reconstructed = np.clip(np.round(reconstructed), 0, 255)
    return reconstructed, round(cr, 1)

def process_image(image: Image.Image, mode: str, algorithm: str, quality: int, levels: int, wavelet_filter: str):
    if image.mode != 'L':
        image = image.convert('RGB')
        
    img_array = np.array(image, dtype=np.float32)
    original_array = np.copy(img_array)
    is_lossy = (mode == 'lossy')
    
    if len(img_array.shape) == 2:
        # Grayscale image (1 channel)
        if algorithm == 'jpeg':
            reconstructed, cr = process_jpeg_dct(img_array, quality)
        else: # jpeg2000
            reconstructed, cr = process_jpeg2000_dwt(img_array, quality, levels, wavelet_filter, is_lossy)
            
        psnr, mse = calculate_psnr(original_array, reconstructed)
        out_img = Image.fromarray(reconstructed.astype(np.uint8), mode='L')
        avg_cr = cr
    else:
        # RGB image (3 channels)
        reconstructed_channels = []
        total_cr = 0
        
        for i in range(3):
            channel_array = img_array[:, :, i]
            if algorithm == 'jpeg':
                rec_ch, cr = process_jpeg_dct(channel_array, quality)
            else:
                rec_ch, cr = process_jpeg2000_dwt(channel_array, quality, levels, wavelet_filter, is_lossy)
            reconstructed_channels.append(rec_ch)
            total_cr += cr
            
        reconstructed = np.stack(reconstructed_channels, axis=2)
        psnr, mse = calculate_psnr(original_array, reconstructed)
        out_img = Image.fromarray(reconstructed.astype(np.uint8), mode='RGB')
        avg_cr = round(total_cr / 3, 1)
        
    return out_img, psnr, mse, f"{avg_cr}:1"
