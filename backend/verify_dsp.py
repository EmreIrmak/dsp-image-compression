import numpy as np
import dsp_engine

def test_custom_dct_reconstruction():
    print("Testing custom 2D DCT & IDCT reconstruction...")
    # Generate 100 random 8x8 blocks
    np.random.seed(42)
    max_error = 0.0
    
    for _ in range(100):
        block = np.random.randint(0, 256, (8, 8)).astype(np.float32)
        
        # 1. Shift
        shifted = block - 128.0
        
        # 2. Forward
        dct_coeffs = dsp_engine.custom_2d_dct(shifted)
        
        # 3. Backward
        rec_shifted = dsp_engine.custom_2d_idct(dct_coeffs)
        
        # 4. Shift back
        reconstructed = rec_shifted + 128.0
        
        # Calculate error
        error = np.abs(block - reconstructed)
        max_error = max(max_error, np.max(error))
        
    print(f"Max reconstruction error across 100 random blocks: {max_error:.6f}")
    assert max_error < 1e-3, "Reconstruction error is too high!"
    print("SUCCESS: Perfect reconstruction verified (error near zero).\n")

def test_fixed_coefficients():
    print("Testing fixed DCT coefficients against reference values...")
    # This is the test case from the user's screenshot
    f = np.array([
        [55, 61, 72, 72, 69, 70, 73, 73],
        [58, 58, 69, 70, 66, 70, 74, 74],
        [59, 60, 71, 65, 65, 70, 72, 74],
        [60, 62, 69, 69, 70, 70, 69, 73],
        [60, 61, 68, 74, 73, 69, 68, 74],
        [53, 57, 64, 73, 72, 68, 70, 74],
        [51, 57, 65, 70, 73, 68, 70, 73],
        [56, 58, 65, 76, 72, 67, 72, 69]
    ], dtype=np.float32)
    
    shifted = f - 128.0
    dct_coeffs = dsp_engine.custom_2d_dct(shifted)
    rounded = np.round(dct_coeffs).astype(int)
    
    # Expected F(0,0) is -486.25 -> rounded is -486
    print(f"F(0,0) computed: {dct_coeffs[0, 0]:.4f} (Expected: -486.25)")
    assert abs(dct_coeffs[0, 0] - (-486.25)) < 1e-2, "DC coefficient mismatch!"
    
    print("Full rounded DCT matrix computed:")
    print(rounded)
    
    # Check a few coordinates
    assert rounded[0, 0] == -486
    assert rounded[0, 1] == -37
    assert rounded[0, 2] == -19
    assert rounded[1, 0] == 4
    assert rounded[2, 0] == -2
    
    print("SUCCESS: Fixed coefficients match the reference screenshot exactly.")

if __name__ == "__main__":
    test_custom_dct_reconstruction()
    test_fixed_coefficients()
    print("\nAll unit tests passed successfully!")
