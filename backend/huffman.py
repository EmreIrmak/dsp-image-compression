import heapq
from collections import defaultdict, Counter
import numpy as np

class HuffmanNode:
    def __init__(self, char, freq):
        self.char = char
        self.freq = freq
        self.left = None
        self.right = None

    def __lt__(self, other):
        return self.freq < other.freq

class HuffmanCodec:
    def __init__(self):
        self.codes = {}
        self.reverse_mapping = {}
        self.root = None

    def build_frequency_dict(self, data):
        return Counter(data)

    def build_heap(self, frequency):
        heap = []
        for key in frequency:
            node = HuffmanNode(key, frequency[key])
            heapq.heappush(heap, node)
        return heap

    def build_tree(self, heap):
        if not heap:
            return None
        while len(heap) > 1:
            node1 = heapq.heappop(heap)
            node2 = heapq.heappop(heap)
            
            merged = HuffmanNode(None, node1.freq + node2.freq)
            merged.left = node1
            merged.right = node2
            
            heapq.heappush(heap, merged)
        return heapq.heappop(heap)

    def build_codes_helper(self, root, current_code):
        if root is None:
            return
        if root.char is not None:
            self.codes[root.char] = current_code
            self.reverse_mapping[current_code] = root.char
            return
        
        self.build_codes_helper(root.left, current_code + "0")
        self.build_codes_helper(root.right, current_code + "1")

    def encode(self, data):
        # Handle empty or single-character data
        if len(data) == 0:
            return "", 0
            
        frequency = self.build_frequency_dict(data)
        
        if len(frequency) == 1:
            char = list(frequency.keys())[0]
            self.codes[char] = "0"
            self.reverse_mapping["0"] = char
            return "0" * len(data), len(data)
            
        heap = self.build_heap(frequency)
        self.root = self.build_tree(heap)
        
        self.codes = {}
        self.reverse_mapping = {}
        self.build_codes_helper(self.root, "")
        
        # Generator for memory efficiency
        encoded_data = "".join(self.codes[char] for char in data)
        return encoded_data, len(encoded_data)

    def decode(self, encoded_data):
        if not encoded_data:
            return []
            
        decoded_data = []
        current_code = ""
        
        # If there was only 1 unique character in the data
        if len(self.reverse_mapping) == 1:
            char = list(self.reverse_mapping.values())[0]
            return [char] * len(encoded_data)

        for bit in encoded_data:
            current_code += bit
            if current_code in self.reverse_mapping:
                character = self.reverse_mapping[current_code]
                decoded_data.append(character)
                current_code = ""
                
        return decoded_data

# Helper function to integrate with dsp_engine
def run_huffman_pipeline(numpy_array):
    """
    Takes a numpy array of quantized coefficients, flattens it, 
    encodes via Huffman, decodes it back, and returns the reconstructed 
    numpy array and the bitstream size in bits.
    """
    original_shape = numpy_array.shape
    flattened = numpy_array.flatten().astype(int).tolist()
    
    codec = HuffmanCodec()
    encoded_bits, bits_length = codec.encode(flattened)
    
    # Optional: We could just return the bits_length if we trust it, 
    # but to satisfy "full decoding pipeline", we decode it.
    decoded_list = codec.decode(encoded_bits)
    
    reconstructed_array = np.array(decoded_list).reshape(original_shape)
    
    return reconstructed_array, bits_length
