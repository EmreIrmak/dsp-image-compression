document.addEventListener('DOMContentLoaded', () => {
    // --- UI Elements ---
    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('fileInput');
    const fileInfo = document.getElementById('fileInfo');
    const fileNameDisplay = document.getElementById('fileName');
    const removeFileBtn = document.getElementById('removeFile');
    const processBtn = document.getElementById('processBtn');

    const imageCategorySelect = document.getElementById('imageCategorySelect');
    const modeRadios = document.querySelectorAll('input[name="mode"]');
    const modeHint = document.getElementById('modeHint');
    const algorithmSelect = document.getElementById('algorithmSelect');
    
    const filterGroup = document.getElementById('filterGroup');
    const filterSelect = document.getElementById('filterSelect');
    
    const qualityGroup = document.getElementById('qualityGroup');
    const qualitySlider = document.getElementById('qualitySlider');
    const qualityValue = document.getElementById('qualityValue');
    
    const decompositionGroup = document.getElementById('decompositionGroup');
    const decompositionSlider = document.getElementById('decompositionSlider');
    const decompositionValue = document.getElementById('decompositionValue');

    const placeholderView = document.getElementById('placeholderView');
    const loadingOverlay = document.getElementById('loadingOverlay');
    const imageSlider = document.getElementById('imageSlider');
    
    const imgBefore = document.getElementById('imgBefore');
    const imgAfter = document.getElementById('imgAfter');
    const downloadBtn = document.getElementById('downloadBtn');
    
    const metricPsnr = document.getElementById('metricPsnr');
    const metricMse = document.getElementById('metricMse');
    const metricCr = document.getElementById('metricCr');

    const fileMetaDisplay = document.getElementById('fileMeta');

    let currentFile = null;

    // --- Event Listeners: Parameter Controls ---
    
    imageCategorySelect.addEventListener('change', () => {
        const cat = imageCategorySelect.value;
        const lossyRadio = document.getElementById('modeLossy');
        const losslessRadio = document.getElementById('modeLossless');
        
        if (cat === 'biomedical' || cat === 'fingerprint') {
            losslessRadio.checked = true;
        } else {
            lossyRadio.checked = true;
        }
        updateUIBasedOnSettings();
    });

    modeRadios.forEach(radio => {
        radio.addEventListener('change', updateUIBasedOnSettings);
    });

    algorithmSelect.addEventListener('change', updateUIBasedOnSettings);

    qualitySlider.addEventListener('input', (e) => {
        qualityValue.textContent = e.target.value;
    });

    decompositionSlider.addEventListener('input', (e) => {
        decompositionValue.textContent = e.target.value;
    });

    function updateUIBasedOnSettings() {
        const isLossy = document.querySelector('input[name="mode"]:checked').value === 'lossy';

        // Mode specific logic
        if (isLossy) {
            modeHint.textContent = "Standard compression allowing data loss for higher compression ratios.";
            qualityGroup.classList.remove('hidden');
            algorithmSelect.disabled = false;
        } else {
            modeHint.textContent = "Le Gall 5/3 filter applied for mathematically exact reconstruction (e.g. medical).";
            qualityGroup.classList.add('hidden');
            algorithmSelect.value = 'jpeg2000'; // Force to JPEG2000
            algorithmSelect.disabled = true;
        }

        const algorithm = algorithmSelect.value;

        // Algorithm specific logic
        if (algorithm === 'jpeg2000') {
            decompositionGroup.classList.remove('hidden');
            if (!isLossy) {
                filterGroup.classList.add('hidden');
            } else {
                filterGroup.classList.remove('hidden');
            }
        } else {
            decompositionGroup.classList.add('hidden');
            filterGroup.classList.add('hidden');
        }
    }

    // Initialize UI state
    updateUIBasedOnSettings();

    // --- Event Listeners: Drag & Drop ---

    dropzone.addEventListener('click', () => fileInput.click());

    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    ['dragenter', 'dragover'].forEach(eventName => {
        dropzone.addEventListener(eventName, () => {
            dropzone.classList.add('dragover');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropzone.addEventListener(eventName, () => {
            dropzone.classList.remove('dragover');
        }, false);
    });

    dropzone.addEventListener('drop', (e) => {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    });

    fileInput.addEventListener('change', function() {
        handleFiles(this.files);
    });

    // Sample Image Button
    const loadSampleBtn = document.getElementById('loadSampleBtn');
    loadSampleBtn.addEventListener('click', (e) => {
        e.stopPropagation(); // prevent triggering dropzone click
        
        // Fetch a cool placeholder image (e.g., standard lena or similar)
        // We'll use a high quality abstract image from unsplash as a placeholder for "DSP"
        const sampleUrl = 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?ixlib=rb-4.0.3&auto=format&fit=crop&w=1024&q=80'; // Abstract techy image
        
        // Mock a File object
        fetch(sampleUrl)
            .then(res => res.blob())
            .then(blob => {
                const file = new File([blob], "sample_dsp_image.png", { type: "image/png" });
                handleFiles([file]);
            })
            .catch(err => {
                console.error("Failed to load sample image", err);
                alert("Could not load sample image. Please check your connection.");
            });
    });

    removeFileBtn.addEventListener('click', () => {
        currentFile = null;
        fileInput.value = '';
        dropzone.style.display = 'block';
        fileInfo.classList.add('hidden');
        processBtn.disabled = true;
        
        // Reset view
        imageSlider.classList.add('hidden');
        placeholderView.classList.remove('hidden');
        resetMetrics();

        // Reset comparison and block extraction states
        const runLiveCompareBtn = document.getElementById('runLiveCompareBtn');
        const compareUploadHint = document.getElementById('compareUploadHint');
        const extractedOption = document.querySelector('#blockPreset option[value="extracted"]');
        const compareGrid = document.getElementById('compareGrid');
        
        if (runLiveCompareBtn) runLiveCompareBtn.disabled = true;
        if (compareUploadHint) compareUploadHint.style.display = 'inline';
        if (extractedOption) {
            extractedOption.disabled = true;
            extractedOption.textContent = "Uploaded Image Block (None loaded)";
        }
        if (blockPreset.value === 'extracted') {
            blockPreset.value = 'flat';
            currentBlockData = JSON.parse(JSON.stringify(presets.flat));
            renderOriginalGrid();
        }
        const compareImgOriginal = document.getElementById('compareImgOriginal');
        const compareImgJpeg = document.getElementById('compareImgJpeg');
        const compareImgWavelet = document.getElementById('compareImgWavelet');
        if (compareImgOriginal) compareImgOriginal.src = '';
        if (compareImgJpeg) compareImgJpeg.src = '';
        if (compareImgWavelet) compareImgWavelet.src = '';
    });

    function handleFiles(files) {
        if (files.length === 0) return;
        const file = files[0];
        
        const validExtensions = ['image/png', 'image/bmp', 'image/tiff'];
        const fileNameLower = file.name.toLowerCase();
        const isValidExt = fileNameLower.endsWith('.png') || fileNameLower.endsWith('.bmp') || fileNameLower.endsWith('.tiff');

        if (validExtensions.includes(file.type) || isValidExt) {
            currentFile = file;
            fileNameDisplay.textContent = file.name;
            dropzone.style.display = 'none';
            fileInfo.classList.remove('hidden');
            processBtn.disabled = false;

            const reader = new FileReader();
            reader.onload = (e) => {
                const img = new Image();
                img.onload = function() {
                    if (this.width > 1024 || this.height > 1024) {
                        alert(`Görsel boyutu (${this.width}x${this.height}) çok büyük. Lütfen maksimum 1024x1024 piksel boyutunda bir görsel yükleyin.`);
                        removeFileBtn.click();
                        return;
                    }

                    imgBefore.src = e.target.result;
                    
                    // Get dimensions to satisfy FR-2
                    const depth = file.name.toLowerCase().endsWith('.tiff') ? '16-bit' : '8-bit';
                    fileMetaDisplay.textContent = `${this.width}x${this.height} px • ${depth}`;

                    // Enable comparison and block visualizer extraction
                    const runLiveCompareBtn = document.getElementById('runLiveCompareBtn');
                    const compareUploadHint = document.getElementById('compareUploadHint');
                    const extractedOption = document.querySelector('#blockPreset option[value="extracted"]');
                    
                    if (runLiveCompareBtn) runLiveCompareBtn.disabled = false;
                    if (compareUploadHint) compareUploadHint.style.display = 'none';
                    if (extractedOption) {
                        extractedOption.disabled = false;
                        extractedOption.textContent = "Uploaded Image (Center Block)";
                    }
                    
                    // Show original image in Comparisons tab immediately
                    const compareImgOriginal = document.getElementById('compareImgOriginal');
                    if (compareImgOriginal) compareImgOriginal.src = e.target.result;
                };
                img.src = e.target.result;
            };
            reader.readAsDataURL(file);

        } else {
            alert('Invalid file format. Please upload a .png, .bmp, or .tiff file.');
        }
    }

    // --- Event Listeners: Processing ---

    processBtn.addEventListener('click', simulateCompression);

    function resetMetrics() {
        metricPsnr.innerHTML = '-- <span class="unit">dB</span>';
        metricMse.textContent = '--';
        metricCr.textContent = '--';
    }

    // Real API Function
    async function simulateCompression() {
        if (!currentFile) return;

        // UI State: Loading
        placeholderView.classList.add('hidden');
        imageSlider.classList.add('hidden');
        loadingOverlay.classList.remove('hidden');
        processBtn.disabled = true;
        resetMetrics();

        const isLossy = document.querySelector('input[name="mode"]:checked').value === 'lossy';
        const formData = new FormData();
        formData.append('file', currentFile);
        formData.append('mode', document.querySelector('input[name="mode"]:checked').value);
        formData.append('algorithm', algorithmSelect.value);
        formData.append('quality', qualitySlider.value);
        formData.append('levels', decompositionSlider.value);
        formData.append('wavelet_filter', isLossy ? filterSelect.value : 'legall');

        try {
            const response = await fetch('http://127.0.0.1:8000/compress', {
                method: 'POST',
                body: formData
            });

            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`);
            }

            const data = await response.json();

            if (data.status === 'success') {
                // UI State: Done
                loadingOverlay.classList.add('hidden');
                imageSlider.classList.remove('hidden');
                processBtn.disabled = false;

                // Apply the returned base64 image
                imgAfter.src = `data:image/png;base64,${data.compressed_image_b64}`;
                imgAfter.style.filter = 'none'; // reset mock filters

                // Populate Metrics
                metricPsnr.innerHTML = `${data.metrics.psnr} <span class="unit">dB</span>`;
                metricMse.textContent = data.metrics.mse;
                metricCr.textContent = data.metrics.cr;
            } else {
                throw new Error(data.message || 'Unknown error');
            }
        } catch (error) {
            console.error("Compression failed:", error);
            alert("Error connecting to the backend. Ensure the FastAPI server is running on port 8000.\n\nDetails: " + error.message);
            loadingOverlay.classList.add('hidden');
            processBtn.disabled = false;
            placeholderView.classList.remove('hidden');
        }
    }

    // Slider functionality removed in favor of side-by-side view

    // --- Download Logic ---
    downloadBtn.addEventListener('click', () => {
        if (!imgAfter.src || !currentFile) return;
        
        const a = document.createElement('a');
        a.href = imgAfter.src;
        
        const originalName = currentFile.name.split('.').slice(0, -1).join('.');
        a.download = `${originalName}_compressed.png`;
        
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    });

    // ==========================================
    // --- TAB SWITCHING LOGIC ---
    // ==========================================
    const tabBtns = document.querySelectorAll('.tab-btn');
    const tabContents = document.querySelectorAll('.tab-content');

    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => {
                c.classList.add('hidden-tab');
                c.classList.remove('active-tab');
            });

            btn.classList.add('active');
            const activeTabId = btn.getAttribute('data-tab');
            const activeTab = document.getElementById(activeTabId);
            activeTab.classList.remove('hidden-tab');
            activeTab.classList.add('active-tab');

            // If switching to visualizer, load default block
            if (activeTabId === 'visualizer-tab') {
                updateBlockVisualizer();
            }
        });
    });

    // --- PDF SUBTAB SWITCHING ---
    const subtabBtns = document.querySelectorAll('.subtab-btn');
    const subtabContents = document.querySelectorAll('.subtab-content');

    subtabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            subtabBtns.forEach(b => b.classList.remove('active'));
            subtabContents.forEach(c => {
                c.classList.add('hidden-subtab');
                c.classList.remove('active-subtab');
            });

            btn.classList.add('active');
            const activeSubtabId = btn.getAttribute('data-subtab');
            const activeSubtab = document.getElementById(activeSubtabId);
            activeSubtab.classList.remove('hidden-subtab');
            activeSubtab.classList.add('active-subtab');
        });
    });

    // ==========================================
    // --- 8X8 BLOCK VISUALIZER LOGIC ---
    // ==========================================
    const blockPreset = document.getElementById('blockPreset');
    const blockQualitySlider = document.getElementById('blockQualitySlider');
    const blockQualityValue = document.getElementById('blockQualityValue');
    const blockLevelShift = document.getElementById('blockLevelShift');
    const rightGridMode = document.getElementById('rightGridMode');
    
    const originalGrid = document.getElementById('originalGrid');
    const rightGrid = document.getElementById('rightGrid');
    const flowActionText = document.getElementById('flowActionText');
    const rightGridTitle = document.getElementById('rightGridTitle');
    const rightGridSubtitle = document.getElementById('rightGridSubtitle');
    const dctEquation = document.getElementById('dctEquation');
    const cellDetailsBox = document.getElementById('cellDetailsBox');

    // Presets definition
    const presets = {
        luma: [
            [55, 61, 72, 72, 69, 70, 73, 73],
            [58, 58, 69, 70, 66, 70, 74, 74],
            [59, 60, 71, 65, 65, 70, 72, 74],
            [60, 62, 69, 69, 70, 70, 69, 73],
            [60, 61, 68, 74, 73, 69, 68, 74],
            [53, 57, 64, 73, 72, 68, 70, 74],
            [51, 57, 65, 70, 73, 68, 70, 73],
            [56, 58, 65, 76, 72, 67, 72, 69]
        ],
        flat: Array(8).fill().map(() => Array(8).fill(128)),
        gradient: Array(8).fill().map(() => Array(8).fill().map((_, col) => Math.round(55 + (200 - 55) * col / 7))),
        diagonal: Array(8).fill().map((_, row) => Array(8).fill().map((_, col) => Math.round(55 + (200 - 55) * (row + col) / 14))),
        checkerboard: Array(8).fill().map((_, row) => Array(8).fill().map((_, col) => ((row + col) % 2 === 0) ? 255 : 0))
    };

    // Current block grid values (mutable by user edits)
    let currentBlockData = JSON.parse(JSON.stringify(presets.flat));
    let lastProcessedResult = null;

    // Load preset event
    blockPreset.addEventListener('change', () => {
        currentBlockData = JSON.parse(JSON.stringify(presets[blockPreset.value]));
        renderOriginalGrid();
        updateBlockVisualizer();
    });

    // Slider quality factor update
    blockQualitySlider.addEventListener('input', (e) => {
        blockQualityValue.textContent = e.target.value;
        updateBlockVisualizer();
    });

    // Level shift toggle update
    blockLevelShift.addEventListener('change', () => {
        updateBlockVisualizer();
    });

    // Right display mode select
    rightGridMode.addEventListener('change', () => {
        updateRightGridDisplay();
    });

    // Render left original grid
    function renderOriginalGrid() {
        originalGrid.innerHTML = '';
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const val = currentBlockData[row][col];
                const span = document.createElement('span');
                span.textContent = val;
                span.setAttribute('data-row', row);
                span.setAttribute('data-col', col);
                
                // Color mapping: standard greyscale heatmap
                span.style.background = `rgb(${val}, ${val}, ${val})`;
                span.style.color = val > 128 ? '#000' : '#fff';

                // Hover updates details panel
                span.addEventListener('mouseenter', () => {
                    showHoverDetails('pixel', row, col, val);
                });

                originalGrid.appendChild(span);
            }
        }
    }

    // Call API and update UI
    async function updateBlockVisualizer() {
        // Set dynamic action label for flow divider
        const isShift = blockLevelShift.checked;
        flowActionText.textContent = isShift ? "DCT + SHIFT -128" : "DCT (NO SHIFT)";
        
        // Update Equation display based on shift
        if (isShift) {
            dctEquation.innerHTML = `F(u,v) = 1/4 C(u)C(v) &sum;<sub>x=0</sub><sup>7</sup> &sum;<sub>y=0</sub><sup>7</sup> (f(x,y) - 128) cos[(2x+1)u&pi;/16] cos[(2y+1)v&pi;/16]`;
        } else {
            dctEquation.innerHTML = `F(u,v) = 1/4 C(u)C(v) &sum;<sub>x=0</sub><sup>7</sup> &sum;<sub>y=0</sub><sup>7</sup> f(x,y) cos[(2x+1)u&pi;/16] cos[(2y+1)v&pi;/16]`;
        }

        const payload = {
            block: currentBlockData,
            quality: parseInt(blockQualitySlider.value),
            level_shift: isShift
        };

        try {
            const response = await fetch('http://127.0.0.1:8000/process_block', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (!response.ok) throw new Error("Backend response error");
            const data = await response.json();

            if (data.status === 'success') {
                lastProcessedResult = data;
                updateRightGridDisplay();
                updateBlockVisualPreviews();
            } else {
                console.error("Failed to process block:", data.message);
            }
        } catch (err) {
            console.error("Error connecting to backend for block processing:", err);
            // Fallback mock calculations in JS to keep the app working even if backend is offline
            lastProcessedResult = computeMockBlockProcessing(payload);
            updateRightGridDisplay();
            updateBlockVisualPreviews();
        }
    }

    // Update Right grid rendering
    function updateRightGridDisplay() {
        if (!lastProcessedResult) return;
        
        const mode = rightGridMode.value;
        let matrixToDisplay, title, subtitle;

        switch (mode) {
            case 'quantized':
                matrixToDisplay = lastProcessedResult.quantized_coeffs;
                title = "Quantized coeffs • F_Q(u,v)";
                subtitle = "QUANTIZED FREQUENCY COEFFICIENTS";
                break;
            case 'dct':
                matrixToDisplay = lastProcessedResult.dct_coeffs;
                title = "DCT coeffs • F(u,v)";
                subtitle = "FREQUENCY COEFFICIENTS";
                break;
            case 'dequantized':
                matrixToDisplay = lastProcessedResult.dequantized_coeffs;
                title = "Dequantized coeffs • F_DQ(u,v)";
                subtitle = "DEQUANTIZED FREQUENCY";
                break;
            case 'qmatrix':
                matrixToDisplay = lastProcessedResult.q_matrix;
                title = "Quantization matrix • Q(u,v)";
                subtitle = "JPEG STANDARD LUMINANCE QUANTIZATION";
                break;
            case 'reconstructed':
                matrixToDisplay = lastProcessedResult.reconstructed_block;
                title = "Reconstructed block • f_rec(x,y)";
                subtitle = "RECONSTRUCTED PIXELS";
                break;
            case 'error':
                matrixToDisplay = lastProcessedResult.error_block;
                title = "Absolute error • |f(x,y) - f_rec(x,y)|";
                subtitle = "RECONSTRUCTION PIXEL ERROR";
                break;
        }

        rightGridTitle.textContent = title;
        rightGridSubtitle.textContent = subtitle;

        rightGrid.innerHTML = '';
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const val = matrixToDisplay[row][col];
                const span = document.createElement('span');
                span.textContent = val;
                span.setAttribute('data-row', row);
                span.setAttribute('data-col', col);

                // Add background heatmaps depending on what is displayed
                if (mode === 'reconstructed') {
                    // Gray heatmap
                    span.style.background = `rgb(${val}, ${val}, ${val})`;
                    span.style.color = val > 128 ? '#000' : '#fff';
                } else if (mode === 'error') {
                    // Red-accented warning heatmap (high error -> darker red)
                    const intensity = Math.min(1.0, val / 20.0); // max scale at 20 diff
                    span.style.background = `rgba(239, 68, 68, ${intensity * 0.9 + 0.05})`;
                    span.style.color = intensity > 0.5 ? '#fff' : '#000';
                } else if (mode === 'qmatrix') {
                    // Blue-accented table matrix
                    const norm = Math.min(1.0, val / 120.0);
                    span.style.background = `rgba(59, 130, 246, ${norm * 0.8 + 0.05})`;
                    span.style.color = norm > 0.5 ? '#fff' : '#000';
                } else {
                    // Frequency coefficients: blue for negative, red for positive
                    if (row === 0 && col === 0) {
                        // DC Coefficient: special yellow-white cell
                        span.style.background = 'rgba(245, 158, 11, 0.2)';
                        span.style.border = '2px solid rgba(245, 158, 11, 0.8)';
                        span.style.fontWeight = 'bold';
                        span.style.color = '#000';
                    } else {
                        // AC Coefficients
                        if (val > 0) {
                            const intensity = Math.min(1.0, val / 50.0);
                            span.style.background = `rgba(239, 68, 68, ${intensity * 0.7 + 0.05})`; // red
                            span.style.color = intensity > 0.5 ? '#fff' : '#000';
                        } else if (val < 0) {
                            const intensity = Math.min(1.0, Math.abs(val) / 50.0);
                            span.style.background = `rgba(59, 130, 246, ${intensity * 0.7 + 0.05})`; // blue
                            span.style.color = intensity > 0.5 ? '#fff' : '#000';
                        } else {
                            span.style.background = 'rgba(15, 23, 42, 0.03)';
                            span.style.color = '#888';
                        }
                    }
                }

                span.addEventListener('mouseenter', () => {
                    showHoverDetails(mode, row, col, val);
                });

                rightGrid.appendChild(span);
            }
        }
    }

    // Display hover info details
    function showHoverDetails(type, row, col, val) {
        let titleText = "";
        let detailsHtml = "";

        if (type === 'pixel') {
            titleText = `Pixel f(${row}, ${col})`;
            const orig = currentBlockData[row][col];
            const shifted = orig - 128;
            detailsHtml = `
                <p><strong>Coordinates:</strong> x = ${row}, y = ${col}</p>
                <p><strong>Luma Value:</strong> ${orig} (0-255)</p>
                <p><strong>Level Shifted (-128):</strong> ${shifted} (-128 to 127)</p>
            `;
        } else {
            // Right grid hover
            const u = row;
            const v = col;
            
            if (type === 'dct') {
                titleText = `DCT Coeff F(${u}, ${v})`;
                detailsHtml = `
                    <p><strong>Frequency index:</strong> u = ${u}, v = ${v}</p>
                    <p><strong>DCT value:</strong> ${val}</p>
                    <p><strong>Type:</strong> ${u === 0 && v === 0 ? "DC (Average Luma)" : "AC (High Frequency Details)"}</p>
                `;
            } else if (type === 'quantized') {
                titleText = `Quantized Coeff F_Q(${u}, ${v})`;
                const qVal = lastProcessedResult.q_matrix[u][v];
                const rawDct = lastProcessedResult.dct_coeffs[u][v];
                detailsHtml = `
                    <p><strong>Frequency index:</strong> u = ${u}, v = ${v}</p>
                    <p><strong>Raw DCT Coeff:</strong> ${rawDct}</p>
                    <p><strong>Quantization step:</strong> ${qVal}</p>
                    <p><strong>Calculation:</strong> round(${rawDct} / ${qVal}) = <strong>${val}</strong></p>
                `;
            } else if (type === 'dequantized') {
                titleText = `Dequantized Coeff F_DQ(${u}, ${v})`;
                const qVal = lastProcessedResult.q_matrix[u][v];
                const quantVal = lastProcessedResult.quantized_coeffs[u][v];
                detailsHtml = `
                    <p><strong>Frequency index:</strong> u = ${u}, v = ${v}</p>
                    <p><strong>Quantized Coeff:</strong> ${quantVal}</p>
                    <p><strong>Quantization step:</strong> ${qVal}</p>
                    <p><strong>Calculation:</strong> ${quantVal} * ${qVal} = <strong>${val}</strong></p>
                `;
            } else if (type === 'qmatrix') {
                titleText = `Q-Matrix Cell Q(${u}, ${v})`;
                detailsHtml = `
                    <p><strong>Frequency index:</strong> u = ${u}, v = ${v}</p>
                    <p><strong>Quantization Step:</strong> ${val}</p>
                    <p>This is the standard JPEG Luminance coefficient scaled by the quality factor (Q=${blockQualitySlider.value}).</p>
                `;
            } else if (type === 'reconstructed') {
                titleText = `Reconstructed Pixel f_rec(${u}, ${v})`;
                const origVal = currentBlockData[u][v];
                const err = Math.abs(origVal - val);
                detailsHtml = `
                    <p><strong>Coordinates:</strong> x = ${u}, y = ${v}</p>
                    <p><strong>Original Value:</strong> ${origVal}</p>
                    <p><strong>Reconstructed Value:</strong> ${val}</p>
                    <p><strong>Absolute Reconstruction Error:</strong> <span style="color:${err > 0 ? '#ef4444' : '#10b981'}; font-weight:bold;">${err}</span></p>
                `;
            } else if (type === 'error') {
                titleText = `Error Cell (${u}, ${v})`;
                const origVal = currentBlockData[u][v];
                const recVal = lastProcessedResult.reconstructed_block[u][v];
                detailsHtml = `
                    <p><strong>Coordinates:</strong> x = ${u}, y = ${v}</p>
                    <p><strong>Original Pixel:</strong> ${origVal}</p>
                    <p><strong>Reconstructed Pixel:</strong> ${recVal}</p>
                    <p><strong>Error magnitude:</strong> <strong>${val}</strong></p>
                `;
            }
        }

        cellDetailsBox.innerHTML = `
            <h5>${titleText}</h5>
            <div style="font-size: 0.85rem; color: #475569; margin-top: 8px;">
                ${detailsHtml}
            </div>
        `;
    }

    // Helper JS mock processing in case of server failure
    function computeMockBlockProcessing(payload) {
        const block = payload.block;
        const quality = payload.quality;
        const isShift = payload.level_shift;
        
        // Setup T DCT
        const T = Array(8).fill().map((_, u) => Array(8).fill().map((_, x) => {
            const cu = u === 0 ? 1.0 / Math.sqrt(2) : 1.0;
            return 0.5 * cu * Math.cos((2 * x + 1) * u * Math.PI / 16.0);
        }));

        // Level Shift
        const shifted = block.map(row => row.map(val => isShift ? val - 128 : val));

        // Forward DCT (T @ shifted @ T^T)
        // Matrix Multiply: A = T @ shifted
        const temp = Array(8).fill().map(() => Array(8).fill(0));
        for(let i=0; i<8; i++) {
            for(let j=0; j<8; j++) {
                let sum = 0;
                for(let k=0; k<8; k++) {
                    sum += T[i][k] * shifted[k][j];
                }
                temp[i][j] = sum;
            }
        }
        // Matrix Multiply: DCT = temp @ T^T
        const dct = Array(8).fill().map(() => Array(8).fill(0));
        for(let i=0; i<8; i++) {
            for(let j=0; j<8; j++) {
                let sum = 0;
                for(let k=0; k<8; k++) {
                    sum += temp[i][k] * T[j][k]; // T[j][k] is T^T [k][j]
                }
                dct[i][j] = sum;
            }
        }

        // Q_LUM Matrix
        const Q_LUM = [
            [16, 11, 10, 16,  24,  40,  51,  61],
            [12, 12, 14, 19,  26,  58,  60,  55],
            [14, 13, 16, 24,  40,  57,  69,  56],
            [14, 17, 22, 29,  51,  87,  80,  62],
            [18, 22, 37, 56,  68, 109, 103,  77],
            [24, 35, 55, 64,  81, 104, 113,  92],
            [49, 64, 78, 87, 103, 121, 120, 101],
            [72, 92, 95, 98, 112, 100, 103,  99]
        ];

        const scale = quality < 50 ? 5000 / quality : 200 - 2 * quality;
        const q_matrix = Q_LUM.map(row => row.map(val => {
            const q = Math.floor((val * scale + 50) / 100);
            return q === 0 ? 1 : q;
        }));

        // Quantization
        const quantized = dct.map((row, r) => row.map((val, c) => Math.round(val / q_matrix[r][c])));

        // Dequantization
        const dequantized = quantized.map((row, r) => row.map((val, c) => val * q_matrix[r][c]));

        // Inverse DCT: temp_rec = T^T @ dequantized
        const temp_rec = Array(8).fill().map(() => Array(8).fill(0));
        for(let i=0; i<8; i++) {
            for(let j=0; j<8; j++) {
                let sum = 0;
                for(let k=0; k<8; k++) {
                    sum += T[k][i] * dequantized[k][j]; // T[k][i] is T^T [i][k]
                }
                temp_rec[i][j] = sum;
            }
        }
        // A_rec = temp_rec @ T
        const rec_shifted = Array(8).fill().map(() => Array(8).fill(0));
        for(let i=0; i<8; i++) {
            for(let j=0; j<8; j++) {
                let sum = 0;
                for(let k=0; k<8; k++) {
                    sum += temp_rec[i][k] * T[k][j];
                }
                rec_shifted[i][j] = sum;
            }
        }

        // Shift back
        const reconstructed = rec_shifted.map(row => row.map(val => {
            const unshifted = isShift ? val + 128 : val;
            return Math.max(0, Math.min(255, Math.round(unshifted)));
        }));

        // Error
        const error = block.map((row, r) => row.map((val, c) => Math.abs(val - reconstructed[r][c])));

        return {
            original_block: block.map(r => r.map(Math.round)),
            shifted_block: shifted.map(r => r.map(Math.round)),
            dct_coeffs: dct.map(r => r.map(Math.round)),
            quantized_coeffs: quantized,
            dequantized_coeffs: dequantized.map(r => r.map(Math.round)),
            reconstructed_block: reconstructed,
            error_block: error,
            q_matrix: q_matrix
        };
    }

    // Add dynamic Uploaded Image preset listener
    blockPreset.addEventListener('change', () => {
        if (blockPreset.value === 'extracted') {
            if (!currentFile) {
                alert("Please upload an image first.");
                blockPreset.value = 'flat';
                return;
            }
            // By default extract center block of uploaded image
            const cx = Math.floor(imgBefore.naturalWidth / 2);
            const cy = Math.floor(imgBefore.naturalHeight / 2);
            extractBlockFromCoordinates(cx, cy);
        }
    });

    // Image click handler in Compressor Tab to extract block
    imgBefore.addEventListener('click', (e) => {
        if (!currentFile) return;
        
        // Calculate relative coordinates
        const rect = imgBefore.getBoundingClientRect();
        const clickXPercent = (e.clientX - rect.left) / rect.width;
        const clickYPercent = (e.clientY - rect.top) / rect.height;
        
        // Map to original resolution
        const x = Math.floor(clickXPercent * imgBefore.naturalWidth);
        const y = Math.floor(clickYPercent * imgBefore.naturalHeight);
        
        extractBlockFromCoordinates(x, y);
    });

    // Global variable to store click coordinates for context preview
    window.lastExtractedCoords = null;

    function updateBlockVisualPreviews() {
        const previewCanvas = document.getElementById('blockVisualPreview');
        const contextCanvas = document.getElementById('blockContextPreview');
        const contextWrapper = document.getElementById('contextCropWrapper');
        const recCanvas = document.getElementById('blockReconstructedPreview');
        
        if (!previewCanvas || !contextCanvas || !contextWrapper) return;
        
        // 1. Draw 8x8 Luma Preview
        const pCtx = previewCanvas.getContext('2d');
        const pImgData = pCtx.createImageData(8, 8);
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const val = currentBlockData[r][c];
                const idx = (r * 8 + c) * 4;
                pImgData.data[idx] = val;
                pImgData.data[idx + 1] = val;
                pImgData.data[idx + 2] = val;
                pImgData.data[idx + 3] = 255;
            }
        }
        pCtx.putImageData(pImgData, 0, 0);
        
        // 2. Draw Context Crop Preview if extracted, otherwise hide context preview
        if (blockPreset.value === 'extracted' && currentFile && imgBefore.complete && imgBefore.naturalWidth > 0) {
            contextWrapper.style.display = 'flex';
            
            const startX = window.lastExtractedCoords ? window.lastExtractedCoords.x : 0;
            const startY = window.lastExtractedCoords ? window.lastExtractedCoords.y : 0;
            
            const cCtx = contextCanvas.getContext('2d');
            cCtx.fillStyle = '#f1f5f9';
            cCtx.fillRect(0, 0, 64, 64);
            
            // Extract a 64x64 area centered at the 8x8 block (starts at startX - 28, startY - 28)
            const ctxX = startX - 28;
            const ctxY = startY - 28;
            
            cCtx.drawImage(
                imgBefore,
                ctxX, ctxY, 64, 64, // Source coordinates
                0, 0, 64, 64        // Destination coordinates
            );
            
            // Draw a red border outline showing the 8x8 block in the center (offset 28, 28)
            cCtx.strokeStyle = '#ef4444'; // red-500
            cCtx.lineWidth = 1;
            cCtx.strokeRect(28, 28, 8, 8);
        } else {
            contextWrapper.style.display = 'none';
        }

        // 3. Draw 8x8 Reconstructed Luma Preview (Right-side)
        if (recCanvas && lastProcessedResult && lastProcessedResult.reconstructed_block) {
            const rCtx = recCanvas.getContext('2d');
            const rImgData = rCtx.createImageData(8, 8);
            for (let r = 0; r < 8; r++) {
                for (let c = 0; c < 8; c++) {
                    const val = lastProcessedResult.reconstructed_block[r][c];
                    const idx = (r * 8 + c) * 4;
                    rImgData.data[idx] = val;
                    rImgData.data[idx + 1] = val;
                    rImgData.data[idx + 2] = val;
                    rImgData.data[idx + 3] = 255;
                }
            }
            rCtx.putImageData(rImgData, 0, 0);
        }
    }

    // Function to extract 8x8 block from coordinates and set visualizer
    function extractBlockFromCoordinates(x, y) {
        try {
            const canvas = document.createElement('canvas');
            canvas.width = imgBefore.naturalWidth;
            canvas.height = imgBefore.naturalHeight;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(imgBefore, 0, 0);
            
            // Clamp start coordinate to borders
            const startX = Math.max(0, Math.min(canvas.width - 8, x - 4));
            const startY = Math.max(0, Math.min(canvas.height - 8, y - 4));
            
            // Save coordinates for the Context Crop preview
            window.lastExtractedCoords = { x: startX, y: startY };
            
            const imgData = ctx.getImageData(startX, startY, 8, 8).data;
            
            const block = [];
            for (let r = 0; r < 8; r++) {
                const row = [];
                for (let c = 0; c < 8; c++) {
                    const idx = (r * 8 + c) * 4;
                    const red = imgData[idx];
                    const green = imgData[idx + 1];
                    const blue = imgData[idx + 2];
                    // Convert to Luma (ITU-R)
                    const luma = Math.round(0.299 * red + 0.587 * green + 0.114 * blue);
                    row.push(luma);
                }
                block.push(row);
            }
            
            currentBlockData = block;
            presets.extracted = block;
            
            // Enable option in visualizer presets select
            const extractedOption = document.querySelector('#blockPreset option[value="extracted"]');
            if (extractedOption) {
                extractedOption.disabled = false;
                extractedOption.textContent = `Uploaded Image Block at (${startX+4}, ${startY+4})`;
            }
            blockPreset.value = 'extracted';
            
            // Re-render visualizer grids
            renderOriginalGrid();
            updateBlockVisualizer();
            
            // Switch tabs
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => {
                c.classList.add('hidden-tab');
                c.classList.remove('active-tab');
            });
            
            const visualizerBtn = document.querySelector('.tab-btn[data-tab="visualizer-tab"]');
            if (visualizerBtn) visualizerBtn.classList.add('active');
            
            const visualizerTab = document.getElementById('visualizer-tab');
            if (visualizerTab) {
                visualizerTab.classList.remove('hidden-tab');
                visualizerTab.classList.add('active-tab');
            }
            
        } catch (err) {
            console.error("Failed to extract block from canvas:", err);
            alert("Could not extract block from image. Please ensure the image is loaded locally.");
        }
    }

    // ==========================================
    // --- LIVE COMPARISONS INTERACTION ---
    // ==========================================
    const runLiveCompareBtn = document.getElementById('runLiveCompareBtn');
    const compareBitrateSelect = document.getElementById('compareBitrateSelect');
    const compareGrid = document.getElementById('compareGrid');
    
    const compareImgOriginal = document.getElementById('compareImgOriginal');
    const compareImgJpeg = document.getElementById('compareImgJpeg');
    const compareImgWavelet = document.getElementById('compareImgWavelet');
    
    const compareJpegLoading = document.getElementById('compareJpegLoading');
    const compareWaveletLoading = document.getElementById('compareWaveletLoading');
    
    if (runLiveCompareBtn) {
        runLiveCompareBtn.addEventListener('click', async () => {
            if (!currentFile) return;
            
            // Set original comparison image src
            compareImgOriginal.src = imgBefore.src;
            
            // Reset metrics displays and show loaders
            document.getElementById('compJpegPsnr').textContent = '--';
            document.getElementById('compJpegMse').textContent = '--';
            document.getElementById('compJpegCr').textContent = '--';
            document.getElementById('compWaveletPsnr').textContent = '--';
            document.getElementById('compWaveletMse').textContent = '--';
            document.getElementById('compWaveletCr').textContent = '--';
            
            compareJpegLoading.classList.remove('hidden');
            compareWaveletLoading.classList.remove('hidden');
            
            // Map selected bitrate to algorithm qualities
            const targetBpp = compareBitrateSelect.value;
            let jpegQuality, dwtQuality;
            switch (targetBpp) {
                case '1.0':
                    jpegQuality = 85;
                    dwtQuality = 95;
                    break;
                case '0.82':
                    jpegQuality = 70;
                    dwtQuality = 90;
                    break;
                case '0.5':
                    jpegQuality = 30;
                    dwtQuality = 75;
                    break;
                case '0.25':
                    jpegQuality = 10;
                    dwtQuality = 50;
                    break;
                case '0.125':
                    jpegQuality = 2; // high block artifacts
                    dwtQuality = 20; // high wavelet blur
                    break;
                default:
                    jpegQuality = 50;
                    dwtQuality = 50;
            }
            
            // JPEG Form Data
            const jpegFormData = new FormData();
            jpegFormData.append('file', currentFile);
            jpegFormData.append('mode', 'lossy');
            jpegFormData.append('algorithm', 'jpeg');
            jpegFormData.append('quality', jpegQuality);
            jpegFormData.append('levels', '1');
            jpegFormData.append('wavelet_filter', 'haar');
            
            // DWT Form Data
            const dwtFormData = new FormData();
            dwtFormData.append('file', currentFile);
            dwtFormData.append('mode', 'lossy');
            dwtFormData.append('algorithm', 'jpeg2000');
            dwtFormData.append('quality', dwtQuality);
            dwtFormData.append('levels', '3'); // standard 3 level decomposition
            dwtFormData.append('wavelet_filter', 'haar');
            
            // Call API in parallel
            const runJpeg = fetch('http://127.0.0.1:8000/compress', { method: 'POST', body: jpegFormData }).then(r => r.json());
            const runDwt = fetch('http://127.0.0.1:8000/compress', { method: 'POST', body: dwtFormData }).then(r => r.json());
            
            try {
                const [jpegData, dwtData] = await Promise.all([runJpeg, runDwt]);
                
                // Process JPEG result
                compareJpegLoading.classList.add('hidden');
                if (jpegData.status === 'success') {
                    compareImgJpeg.src = `data:image/png;base64,${jpegData.compressed_image_b64}`;
                    document.getElementById('compJpegPsnr').textContent = `${jpegData.metrics.psnr} dB`;
                    document.getElementById('compJpegMse').textContent = `${jpegData.metrics.mse}`;
                    document.getElementById('compJpegCr').textContent = `${jpegData.metrics.cr}`;
                } else {
                    alert("JPEG Compression error: " + jpegData.message);
                }
                
                // Process DWT result
                compareWaveletLoading.classList.add('hidden');
                if (dwtData.status === 'success') {
                    compareImgWavelet.src = `data:image/png;base64,${dwtData.compressed_image_b64}`;
                    document.getElementById('compWaveletPsnr').textContent = `${dwtData.metrics.psnr} dB`;
                    document.getElementById('compWaveletMse').textContent = `${dwtData.metrics.mse}`;
                    document.getElementById('compWaveletCr').textContent = `${dwtData.metrics.cr}`;
                } else {
                    alert("Wavelet Compression error: " + dwtData.message);
                }
                
            } catch (err) {
                console.error("Live comparisons fetch error:", err);
                alert("Could not connect to the backend server. Make sure FastAPI is running on port 8000.");
                compareJpegLoading.classList.add('hidden');
                compareWaveletLoading.classList.add('hidden');
            }
        });
    }

    // Initial render of default visualizer state
    renderOriginalGrid();
    updateBlockVisualizer();
});

