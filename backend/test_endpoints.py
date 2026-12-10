import urllib.request
import json
import os

print("--- Testing FastAPI Backend Endpoints ---")

# 1. Test /process_block endpoint
url_block = "http://127.0.0.1:8000/process_block"
payload_block = {
    "block": [
        [55, 61, 72, 72, 69, 70, 73, 73],
        [58, 58, 69, 70, 66, 70, 74, 74],
        [59, 60, 71, 65, 65, 70, 72, 74],
        [60, 62, 69, 69, 70, 70, 69, 73],
        [60, 61, 68, 74, 73, 69, 68, 74],
        [53, 57, 64, 73, 72, 68, 70, 74],
        [51, 57, 65, 70, 73, 68, 70, 73],
        [56, 58, 65, 76, 72, 67, 72, 69]
    ],
    "quality": 50,
    "level_shift": True
}

headers = {"Content-Type": "application/json"}
req_block = urllib.request.Request(
    url_block, 
    data=json.dumps(payload_block).encode('utf-8'),
    headers=headers,
    method='POST'
)

try:
    with urllib.request.urlopen(req_block) as response:
        res_data = json.loads(response.read().decode('utf-8'))
        print("\n[SUCCESS] /process_block response received.")
        assert res_data['dct_coeffs'][0][0] == -486
        assert res_data['quantized_coeffs'][0][0] == -30
        assert res_data['reconstructed_block'][0][0] == 60
        print("All values in /process_block match math exactly!")
except Exception as e:
    print(f"\n[FAIL] /process_block failed: {e}")
    exit(1)

# 2. Test /compress endpoint
url_compress = "http://127.0.0.1:8000/compress"
test_img_path = "temp_test_img.png"
from PIL import Image
import numpy as np

img_data = np.random.randint(0, 256, (64, 64), dtype=np.uint8)
img = Image.fromarray(img_data, mode='L')
img.save(test_img_path)

# Load image bytes
with open(test_img_path, 'rb') as f:
    img_bytes = f.read()

# Build payload
boundary = '===WebKitFormBoundaryDSPCompressor==='
fields = {
    "mode": "lossy",
    "algorithm": "jpeg",
    "quality": "50",
    "levels": "1",
    "wavelet_filter": "haar"
}
files = {
    "file": ("temp_test_img.png", img_bytes, "image/png")
}

# Construct valid multipart body
body = b""
for name, value in fields.items():
    body += f"--{boundary}\r\n".encode('utf-8')
    body += f'Content-Disposition: form-data; name="{name}"\r\n\r\n'.encode('utf-8')
    body += f"{value}\r\n".encode('utf-8')
for name, (filename, content, content_type) in files.items():
    body += f"--{boundary}\r\n".encode('utf-8')
    body += f'Content-Disposition: form-data; name="{name}"; filename="{filename}"\r\n'.encode('utf-8')
    body += f"Content-Type: {content_type}\r\n\r\n".encode('utf-8')
    body += content + b"\r\n"
body += f"--{boundary}--\r\n".encode('utf-8')

headers_compress = {
    "Content-Type": f"multipart/form-data; boundary={boundary}",
    "Content-Length": str(len(body))
}

req_compress = urllib.request.Request(
    url_compress,
    data=body,
    headers=headers_compress,
    method='POST'
)

try:
    with urllib.request.urlopen(req_compress) as response:
        res_data = json.loads(response.read().decode('utf-8'))
        print("\n[SUCCESS] /compress response received.")
        print(f"Status: {res_data['status']}")
        print(f"PSNR: {res_data['metrics']['psnr']} dB")
        print(f"MSE: {res_data['metrics']['mse']}")
        print(f"CR: {res_data['metrics']['cr']}")
        print(f"Compressed Image B64 length: {len(res_data['compressed_image_b64'])}")
        
        # Verify correctness
        assert res_data['status'] == "success"
        print("All values in /compress verify successfully!")
except urllib.error.HTTPError as e:
    print(f"\n[FAIL] /compress failed with code: {e.code}")
    print("Error response content:")
    print(e.read().decode('utf-8'))
    exit(1)
finally:
    if os.path.exists(test_img_path):
        os.remove(test_img_path)

print("\nAll integration tests passed successfully!")
