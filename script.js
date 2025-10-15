document.addEventListener('DOMContentLoaded', function() {
    const dropArea = document.getElementById('dropArea');
    const fileInput = document.getElementById('fileInput');
    const folderInput = document.getElementById('folderInput');
    const selectFilesBtn = document.getElementById('selectFiles');
    const selectFolderBtn = document.getElementById('selectFolder');
    const resultsBody = document.getElementById('resultsBody');
    const progressBar = document.getElementById('progressBar');
    const progressText = document.getElementById('progressText');
    const stats = document.getElementById('stats');
    
    let processedFiles = 0;
    let totalFiles = 0;
    let successfulFiles = 0;
    let failedFiles = 0;
    
    // Обработчики для кнопок
    selectFilesBtn.addEventListener('click', () => fileInput.click());
    selectFolderBtn.addEventListener('click', () => folderInput.click());
    
    fileInput.addEventListener('change', handleFileSelection);
    folderInput.addEventListener('change', handleFileSelection);
    
    // Drag and drop functionality
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, preventDefaults, false);
    });
    
    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }
    
    ['dragenter', 'dragover'].forEach(eventName => {
        dropArea.addEventListener(eventName, highlight, false);
    });
    
    ['dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, unhighlight, false);
    });
    
    function highlight() {
        dropArea.classList.add('active');
    }
    
    function unhighlight() {
        dropArea.classList.remove('active');
    }
    
    dropArea.addEventListener('drop', handleDrop, false);
    
    function handleDrop(e) {
        const dt = e.dataTransfer;
        const files = dt.files;
        handleFiles(files);
    }
    
    function handleFileSelection(e) {
        const files = e.target.files;
        handleFiles(files);
    }
    
    function handleFiles(files) {
        if (files.length === 0) return;
        
        totalFiles = files.length;
        processedFiles = 0;
        successfulFiles = 0;
        failedFiles = 0;
        resultsBody.innerHTML = '';
        updateProgress();
        updateStats();
        
        Array.from(files).forEach(file => {
            if (isSupportedFormat(file)) {
                analyzeImage(file);
            } else {
                processedFiles++;
                failedFiles++;
                updateProgress();
                updateStats();
            }
        });
    }
    
    function isSupportedFormat(file) {
        const supportedFormats = ['.jpg', '.jpeg', '.gif', '.tif', '.tiff', '.bmp', '.png', '.pcx'];
        const extension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
        return supportedFormats.includes(extension);
    }
    
    function analyzeImage(file) {
    const reader = new FileReader();
    const format = getFileFormat(file.name);
    
    reader.onload = async function(e) {
        const img = new Image();
        
        img.onload = async function() {
            try {
                let exifData = {};
                
                if (format === 'JPEG' || format === 'TIFF') {
                    try {
                        EXIF.getData(img, function() {
                            exifData = EXIF.getAllTags(this) || {};
                            
                            const imageInfo = extractImageInfo(file, img, exifData);
                            addResultToTable(imageInfo);
                            
                            processedFiles++;
                            successfulFiles++;
                            updateProgress();
                            updateStats();
                        });
                        return;
                    } catch (exifError) {
                        console.warn('EXIF ошибка:', exifError);
                        exifData = {};
                    }
                }
                
                // Для форматов без EXIF или при ошибке EXIF
                const imageInfo = extractImageInfo(file, img, exifData);
                
                // Для JPEG пытаемся оценить качество
                if (format === 'JPEG' && !imageInfo.compression.includes('качество')) {
                    try {
                        const quality = await estimateJPEGQuality(file);
                        if (quality) {
                            imageInfo.compression = `JPEG (${quality} качество)`;
                        }
                    } catch (e) {
                        console.log('Не удалось оценить качество JPEG');
                    }
                }
                
                addResultToTable(imageInfo);
                
                processedFiles++;
                successfulFiles++;
                updateProgress();
                updateStats();
                
            } catch (error) {
                console.error('Ошибка анализа:', error);
                const imageInfo = extractBasicImageInfo(file, img);
                addResultToTable(imageInfo);
                
                processedFiles++;
                successfulFiles++;
                updateProgress();
                updateStats();
            }
        };
        
        img.onerror = function() {
            const imageInfo = getBasicFileInfo(file);
            addResultToTable(imageInfo);
            
            processedFiles++;
            failedFiles++;
            updateProgress();
            updateStats();
        };
        
        img.src = URL.createObjectURL(file);
    };
    
    reader.onerror = function() {
        const img = new Image();
        img.onload = function() {
            const imageInfo = extractBasicImageInfo(file, img);
            addResultToTable(imageInfo);
            
            processedFiles++;
            successfulFiles++;
            updateProgress();
            updateStats();
        };
        img.onerror = function() {
            const imageInfo = getBasicFileInfo(file);
            addResultToTable(imageInfo);
            
            processedFiles++;
            failedFiles++;
            updateProgress();
            updateStats();
        };
        img.src = URL.createObjectURL(file);
    };
    
    reader.readAsArrayBuffer(file);
}
    
    function extractImageInfo(file, img, exifData) {
    const format = getFileFormat(file.name);
    const resolution = getResolution(exifData, format, file);
    let compression = getCompressionInfo(file, exifData, format);
    const colorDepth = getColorDepth(exifData, format, file);
    
    // Дополнительная информация для JPEG
    if (format === 'JPEG') {
        if (exifData) {
            if (exifData.JPEGQuality) {
                compression = `JPEG (качество: ${exifData.JPEGQuality})`;
            }
            if (exifData.JPEGQualityEstimate) {
                compression = `JPEG (примерное качество: ${exifData.JPEGQualityEstimate})`;
            }
        }
    }
    
    return {
        filename: file.name,
        width: img.width,
        height: img.height,
        resolution: resolution,
        colorDepth: colorDepth,
        compression: compression,
        fileSize: formatFileSize(file.size),
        format: format,
        success: true
    };
}
    
    function extractBasicImageInfo(file, img) {
        return {
            filename: file.name,
            width: img.width,
            height: img.height,
            resolution: 'Не доступно',
            colorDepth: 'Не доступно',
            compression: 'Не доступно',
            fileSize: formatFileSize(file.size),
            format: getFileFormat(file.name),
            success: true
        };
    }
    
    function getBasicFileInfo(file) {
        return {
            filename: file.name,
            width: 'Ошибка',
            height: 'Ошибка',
            resolution: 'Ошибка',
            colorDepth: 'Ошибка',
            compression: 'Ошибка',
            fileSize: formatFileSize(file.size),
            format: getFileFormat(file.name),
            success: false
        };
    }
    
    function getResolution(exifData, format, file) {
    // Для PNG и других форматов без EXIF пытаемся получить разрешение другими способами
    if (exifData && exifData.XResolution && exifData.YResolution) {
        return `${exifData.XResolution} × ${exifData.YResolution} DPI`;
    }
    
    // Для PNG обычно используется 72 DPI по умолчанию
    if (format === 'PNG') {
        return '72 × 72 DPI (по умолчанию)';
    }
    
    // Для других форматов
    const defaultResolutions = {
        'JPEG': '72 × 72 DPI (по умолчанию)',
        'GIF': '72 × 72 DPI',
        'BMP': '96 × 96 DPI (по умолчанию)',
        'TIFF': 'Зависит от файла',
        'PCX': 'Зависит от файла'
    };
    
    return defaultResolutions[format] || 'Не доступно';
}
    
function getCompressionInfo(file, exifData, format) {
    if (format === 'JPEG') {
        if (exifData && exifData.Compression) {
            // Для JPEG Compression = 6 означает базовое JPEG сжатие
            if (exifData.Compression === 6) {
                return 'JPEG (базовое сжатие)';
            }
            return `JPEG (тип сжатия: ${exifData.Compression})`;
        }
        
        // Если EXIF данных нет, но это JPEG
        if (exifData && exifData.JPEGQuality) {
            return `JPEG (качество: ${exifData.JPEGQuality})`;
        }
        
        // Анализируем файл для определения качества JPEG
        try {
            const quality = estimateJPEGQuality(file);
            if (quality) {
                return `JPEG (примерное качество: ${quality})`;
            }
        } catch (e) {
            console.log('Не удалось определить качество JPEG');
        }
        
        return 'JPEG (сжатие с потерями)';
    }
    
    if (format === 'PNG') {
        return 'Deflate (без потерь)';
    }
    
    if (format === 'GIF') {
        return 'LZW (без потерь)';
    }
    
    if (format === 'BMP') {
        return 'Без сжатия';
    }
    
    if (format === 'TIFF') {
        if (exifData && exifData.Compression) {
            const compressionTypes = {
                1: 'Без сжатия',
                2: 'CCITT Group 3 (факс)',
                3: 'CCITT Group 4 (факс)',
                4: 'CCITT Group 3 (факс)',
                5: 'LZW (без потерь)',
                6: 'JPEG (с потерями)',
                7: 'JPEG (с потерями)',
                8: 'Deflate (без потерь)',
                32773: 'PackBits (RLE)',
                32946: 'Deflate (без потерь)'
            };
            return compressionTypes[exifData.Compression] || `Тип ${exifData.Compression}`;
        }
        return 'Зависит от файла';
    }
    
    if (format === 'PCX') {
        return 'RLE (без потерь)';
    }
    
    return 'Не доступно';
}
    
    function getColorDepth(exifData, format, file) {
    if (exifData && exifData.BitsPerSample) {
        return Array.isArray(exifData.BitsPerSample) 
            ? exifData.BitsPerSample.reduce((a, b) => a + b, 0) + ' бит'
            : exifData.BitsPerSample + ' бит';
    }
    
    // Для PNG определяем глубину цвета по имени файла или другим признакам
    if (format === 'PNG') {
        // PNG поддерживает 8, 16, 24, 32, 48, 64 бит на канал
        // Упрощенное определение - большинство PNG это 24 или 32 бита
        const fileName = file.name.toLowerCase();
        if (fileName.includes('32bit') || fileName.includes('alpha')) {
            return '32 бита (RGBA)';
        } else if (fileName.includes('24bit') || fileName.includes('rgb')) {
            return '24 бита (RGB)';
        } else {
            return '24-32 бита (типично для PNG)';
        }
    }
    
    const defaultDepths = {
        'JPEG': '24 бита (YCbCr)',
        'GIF': '8 бит (256 цветов)',
        'BMP': '24 бита (RGB)',
        'TIFF': 'Зависит от файла',
        'PCX': '8-24 бита'
    };
    
    return defaultDepths[format] || 'Не доступно';
}

    
    function getFileFormat(filename) {
        const extension = filename.toLowerCase().substring(filename.lastIndexOf('.') + 1);
        const formatMap = {
            'jpg': 'JPEG',
            'jpeg': 'JPEG',
            'gif': 'GIF',
            'tif': 'TIFF',
            'tiff': 'TIFF',
            'bmp': 'BMP',
            'png': 'PNG',
            'pcx': 'PCX'
        };
        return formatMap[extension] || extension.toUpperCase();
    }
    
    function formatFileSize(bytes) {
        if (bytes === 0) return '0 B';
        const k = 1024;
        const sizes = ['B', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }
    
    function addResultToTable(info) {
        const row = document.createElement('tr');
        
        if (!info.success) {
            row.classList.add('error');
        }
        
        row.innerHTML = `
            <td>
                <div class="file-info">
                    <div class="file-icon">${info.format.charAt(0)}</div>
                    ${info.filename}
                </div>
            </td>
            <td>${info.width} × ${info.height}</td>
            <td>${info.resolution}</td>
            <td>${info.colorDepth}</td>
            <td>${info.compression}</td>
            <td>${info.fileSize}</td>
            <td>${info.format}</td>
        `;
        
        resultsBody.appendChild(row);
    }
    
    function updateProgress() {
        const percentage = totalFiles > 0 ? (processedFiles / totalFiles) * 100 : 0;
        progressBar.style.width = percentage + '%';
        progressText.textContent = `Обработано: ${processedFiles} из ${totalFiles} файлов`;
    }
    
    function updateStats() {
        stats.innerHTML = `
            <strong>Статистика обработки:</strong><br>
            Всего файлов: ${totalFiles}<br>
            Успешно: <span class="success">${successfulFiles}</span><br>
            С ошибками: <span class="error">${failedFiles}</span>
        `;
    }
    
    // Обработка больших объемов файлов с оптимизацией
    let processingQueue = [];
    let isProcessing = false;
    const MAX_CONCURRENT = 4;
    
    function processFileQueue() {
        if (isProcessing || processingQueue.length === 0) return;
        
        isProcessing = true;
        const filesToProcess = processingQueue.splice(0, MAX_CONCURRENT);
        
        filesToProcess.forEach(file => {
            analyzeImage(file);
        });
        
        isProcessing = false;
        
        if (processingQueue.length > 0) {
            setTimeout(processFileQueue, 100);
        }
    }

        function estimateJPEGQuality(file) {
    // Упрощенная оценка качества JPEG на основе размера файла
    // Это приблизительная оценка и может быть неточной
    
    const img = new Image();
    const url = URL.createObjectURL(file);
    
    return new Promise((resolve) => {
        img.onload = function() {
            const pixels = this.width * this.height;
            const fileSizeKB = file.size / 1024;
            const ratio = fileSizeKB / (pixels / 1000); // KB на 1000 пикселей
            
            let quality;
            if (ratio > 10) quality = 'высокое (90-100)';
            else if (ratio > 5) quality = 'хорошее (80-90)';
            else if (ratio > 2) quality = 'среднее (60-80)';
            else if (ratio > 1) quality = 'низкое (40-60)';
            else quality = 'очень низкое (0-40)';
            
            URL.revokeObjectURL(url);
            resolve(quality);
        };
        
        img.onerror = function() {
            URL.revokeObjectURL(url);
            resolve(null);
        };
        
        img.src = url;
    });
}
});

