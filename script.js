// Set worker for PDF.js (using CDN for simplicity in this env)
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// DOM Elements
const textTab = document.getElementById('tab-text');
const pdfTab = document.getElementById('tab-pdf');
const sectionText = document.getElementById('section-text');
const sectionPdf = document.getElementById('section-pdf');
const translateBtn = document.getElementById('translate-btn');
const sourceText = document.getElementById('source-text');
const targetText = document.getElementById('target-text');
const fileInput = document.getElementById('file-input');
const pdfContainer = document.getElementById('pdf-container');
const pdfWrapper = document.getElementById('pdf-wrapper');
const tooltip = document.getElementById('tooltip');

// State
let currentPdf = null;
let currentScale = 1.2;

// Navigation
function switchTab(mode) {
    if (mode === 'text') {
        textTab.classList.add('active');
        pdfTab.classList.remove('active');
        sectionText.classList.add('active');
        sectionPdf.classList.remove('active');
    } else {
        textTab.classList.remove('active');
        pdfTab.classList.add('active');
        sectionText.classList.remove('active');
        sectionPdf.classList.add('active');
    }
}

textTab.addEventListener('click', () => switchTab('text'));
pdfTab.addEventListener('click', () => switchTab('pdf'));

// Mock Translation Service
async function mockTranslate(text, targetLang) {
    // Simulate API delay
    return new Promise(resolve => {
        setTimeout(() => {
            const prefixes = {
                'es': 'Traducido: ',
                'en': 'Translated: ',
                'fr': 'Traduit: ',
                'de': 'Übersetzt: '
            };
            const prefix = prefixes[targetLang] || 'Result: ';
            // Simple mock logic: reverse words if length > 5, else just prefix
            const mockText = text.split(' ').map(w => w.length > 5 ? w.split('').reverse().join('') : w).join(' ');
            resolve(`${prefix} ${text} (Mock)`);
        }, 600);
    });
}

// Text Translation Logic
translateBtn.addEventListener('click', async () => {
    const text = sourceText.value;
    if (!text.trim()) return;

    targetText.value = "Translating...";
    const targetLang = document.getElementById('target-lang').value;
    
    const result = await mockTranslate(text, targetLang);
    targetText.value = result;
});

// PDF Handling
fileInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (file && file.type === 'application/pdf') {
        const arrayBuffer = await file.arrayBuffer();
        loadPdf(arrayBuffer);
        document.querySelector('.pdf-upload-zone').style.display = 'none';
        pdfContainer.style.display = 'flex';
    }
});

async function loadPdf(data) {
    try {
        currentPdf = await pdfjsLib.getDocument(data).promise;
        renderPage(1);
    } catch (err) {
        console.error("Error loading PDF:", err);
        alert("Error loading PDF. Please try a different file.");
    }
}

async function renderPage(num) {
    const page = await currentPdf.getPage(num);
    const viewport = page.getViewport({ scale: currentScale });

    // Prepare canvas
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    // Prepare Text Layer Div
    const textLayerDiv = document.createElement('div');
    textLayerDiv.className = 'textLayer';
    textLayerDiv.style.width = `${viewport.width}px`;
    textLayerDiv.style.height = `${viewport.height}px`;

    // Clear wrapper and append
    pdfWrapper.innerHTML = '';
    pdfWrapper.appendChild(canvas);
    pdfWrapper.appendChild(textLayerDiv);
    pdfWrapper.style.width = `${viewport.width}px`;
    pdfWrapper.style.height = `${viewport.height}px`;

    // Render Canvas
    const renderContext = {
        canvasContext: context,
        viewport: viewport
    };
    await page.render(renderContext).promise;

    // Render Text Layer
    const textContent = await page.getTextContent();
    pdfjsLib.renderTextLayer({
        textContentSource: textContent,
        container: textLayerDiv,
        viewport: viewport,
        textDivs: []
    });

    // Add interactivity to text layer spans after they are generated
    // We observe the layer or just wait a slightly bit (rendering text layer is usually fast)
    // Actually renderTextLayer returns a promise/object but in recent versions it might differ.
    // The safest way in modern PDF.js is to wait for the promise content.
    // However, since we used the basic helper, let's attach a listener to the container bubbling.
    
    textLayerDiv.addEventListener('click', handleWordClick);
}

async function handleWordClick(e) {
    if (e.target.tagName === 'SPAN') {
        const word = e.target.textContent.trim();
        if (!word) return;

        // Show loading tooltip
        showTooltip(e.clientX, e.clientY, "Translating...");

        // Translate
        const targetLang = document.getElementById('target-lang').value; // Use global toggle
        const translation = await mockTranslate(word, targetLang);

        // Update tooltip
        showTooltip(e.clientX, e.clientY, translation);
    }
}

function showTooltip(x, y, text) {
    tooltip.textContent = text;
    tooltip.classList.add('show');
    
    // Position
    const rect = tooltip.getBoundingClientRect();
    
    // Check bounds
    let top = y - rect.height - 10;
    let left = x - (rect.width / 2);

    if (top < 0) top = y + 20; // Flip down if too close to top
    if (left < 0) left = 10; // Left bound
    if (left + rect.width > window.innerWidth) left = window.innerWidth - rect.width - 10;

    tooltip.style.top = `${top}px`;
    tooltip.style.left = `${left}px`;
}

// Hide tooltip on outside click
document.addEventListener('click', (e) => {
    if (!e.target.classList.contains('textLayer') && 
        !e.target.closest('.textLayer') && 
        !e.target.closest('.tooltip')) {
        tooltip.classList.remove('show');
    }
});
