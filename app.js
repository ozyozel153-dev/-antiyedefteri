// Poz Database (loaded from Supabase)
let POZ_DATABASE = [];

// Poz DB UI State
let pozRemoveMode = false;
let pozImportFiles = [];
let pozImportRunning = false;

// App State
let directoryHandle = null;
let queueFiles = [];

// DOM Elements
const btnSelectDir = document.getElementById('btn-select-dir');
const directoryPathText = document.getElementById('directory-path');
const dropzone = document.getElementById('dropzone');
const fileInput = document.getElementById('file-input');
const pozList = document.getElementById('poz-list');
const dbSearch = document.getElementById('db-search');
const btnAnalyzeAll = document.getElementById('btn-analyze-all');
const btnClearQueue = document.getElementById('btn-clear-queue');
const queueCountText = document.getElementById('queue-count');
const queueAnalyzedText = document.getElementById('queue-analyzed');
const queueList = document.getElementById('queue-list');

// Settings Elements
const btnSettings = document.getElementById('btn-settings');
const settingsModal = document.getElementById('settings-modal');
const btnCloseSettings = document.getElementById('btn-close-settings');
const btnSaveSettings = document.getElementById('btn-save-settings');
const apiKeyInput = document.getElementById('api-key');
const modelSelect = document.getElementById('model-select');
const demoModeCheckbox = document.getElementById('demo-mode');
const btnToggleKeyVisibility = document.getElementById('btn-toggle-key-visibility');

// Poz DB Elements
const btnPozAdd = document.getElementById('btn-poz-add');
const btnPozRemove = document.getElementById('btn-poz-remove');
const btnPozUpdate = document.getElementById('btn-poz-update');
const pozAddModal = document.getElementById('poz-add-modal');
const btnClosePozAdd = document.getElementById('btn-close-poz-add');
const pozAddCode = document.getElementById('poz-add-code');
const pozAddUnit = document.getElementById('poz-add-unit');
const pozAddDesc = document.getElementById('poz-add-desc');
const btnPozAddSubmit = document.getElementById('btn-poz-add-submit');
const btnPozAddCancel = document.getElementById('btn-poz-add-cancel');
const pozAddError = document.getElementById('poz-add-error');

// Poz Update Modal Elements
const pozUpdateModal = document.getElementById('poz-update-modal');
const btnClosePozUpdate = document.getElementById('btn-close-poz-update');
const pozUpdateDropzone = document.getElementById('poz-update-dropzone');
const pozUpdateFileInput = document.getElementById('poz-update-file-input');
const pozImportFileList = document.getElementById('poz-import-file-list');
const pozImportStatus = document.getElementById('poz-import-status');
const btnPozImportRun = document.getElementById('btn-poz-import-run');
const btnPozImportCancel = document.getElementById('btn-poz-import-cancel');

// Init
document.addEventListener('DOMContentLoaded', async () => {
    loadSettings();
    setupEventListeners();
    await loadPozDatabaseFromSupabase();
});

// Load Settings from LocalStorage
function loadSettings() {
    apiKeyInput.value = localStorage.getItem('gemini_api_key') || '';
    modelSelect.value = localStorage.getItem('gemini_model') || 'gemini-2.5-flash';

    const demoMode = localStorage.getItem('gemini_demo_mode');
    demoModeCheckbox.checked = demoMode === null ? true : (demoMode === 'true');
}

// Save Settings to LocalStorage
function saveSettings() {
    localStorage.setItem('gemini_api_key', apiKeyInput.value.trim());
    localStorage.setItem('gemini_model', modelSelect.value);
    localStorage.setItem('gemini_demo_mode', demoModeCheckbox.checked);
    hideModal();
}

async function loadPozDatabaseFromSupabase() {
    pozList.innerHTML = `<p class="status-text text-muted" style="padding: 10px;">Pozlar yükleniyor...</p>`;

    try {
        initPozDatabase();
        POZ_DATABASE = await fetchAllPozlar();
        renderPozDatabase(dbSearch.value);
    } catch (err) {
        console.error(err);
        showPozDbError(err.message);
    }
}

function showPozDbError(message) {
    pozList.innerHTML = `
        <div class="poz-db-error">
            <span>${escapeHtml(message)}</span>
            <button class="btn btn-secondary btn-sm" onclick="retryLoadPozDatabase()">Yeniden Dene</button>
        </div>
    `;
}

window.retryLoadPozDatabase = function () {
    loadPozDatabaseFromSupabase();
};

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Render Poz Database list
function renderPozDatabase(filterQuery = '') {
    pozList.innerHTML = '';
    const query = filterQuery.toLowerCase();

    const filtered = POZ_DATABASE.filter(item =>
        item.code.toLowerCase().includes(query) ||
        item.desc.toLowerCase().includes(query)
    );

    if (filtered.length === 0) {
        pozList.innerHTML = `<p class="status-text text-muted" style="padding: 10px;">Poz bulunamadı.</p>`;
        return;
    }

    filtered.forEach(item => {
        const pozItem = document.createElement('div');
        pozItem.className = 'poz-item' + (pozRemoveMode ? ' poz-item-remove-mode' : '');

        let deleteBtn = '';
        if (pozRemoveMode && item.id) {
            deleteBtn = `<button class="poz-item-delete" onclick="deletePozItem('${item.id}')" title="Pozu sil">&times;</button>`;
        }

        pozItem.innerHTML = `
            <div class="poz-badge-row">
                <span class="poz-code">${escapeHtml(item.code)}</span>
                <span class="poz-unit">${escapeHtml(item.unit)}</span>
            </div>
            <div class="poz-desc">${escapeHtml(item.desc)}</div>
            ${deleteBtn}
        `;
        pozList.appendChild(pozItem);
    });
}

function showPozAddModal() {
    pozAddError.classList.add('hidden');
    pozAddCode.value = '';
    pozAddUnit.value = '';
    pozAddDesc.value = '';
    pozAddModal.classList.remove('hidden');
    pozAddCode.focus();
}

function hidePozAddModal() {
    pozAddModal.classList.add('hidden');
    btnPozAdd.classList.remove('active');
}

function togglePozRemoveMode() {
    pozRemoveMode = !pozRemoveMode;
    btnPozRemove.classList.toggle('active', pozRemoveMode);
    btnPozRemove.classList.toggle('btn-icon-danger', pozRemoveMode);
    renderPozDatabase(dbSearch.value);
}

async function submitPozAdd() {
    pozAddError.classList.add('hidden');
    try {
        const newPoz = await addPoz({
            code: pozAddCode.value,
            unit: pozAddUnit.value,
            desc: pozAddDesc.value
        });
        POZ_DATABASE.push(newPoz);
        POZ_DATABASE.sort((a, b) => a.code.localeCompare(b.code, 'tr'));
        hidePozAddModal();
        renderPozDatabase(dbSearch.value);
    } catch (err) {
        pozAddError.textContent = err.message;
        pozAddError.classList.remove('hidden');
    }
}

window.deletePozItem = async function (id) {
    const item = POZ_DATABASE.find(p => p.id === id);
    if (!item) return;
    if (!confirm(`"${item.code}" pozunu silmek istediğinize emin misiniz?`)) return;

    try {
        await deletePoz(id);
        POZ_DATABASE = POZ_DATABASE.filter(p => p.id !== id);
        renderPozDatabase(dbSearch.value);
    } catch (err) {
        alert(`Silme hatası: ${err.message}`);
    }
};

function showPozUpdateModal() {
    pozImportFiles = [];
    pozImportRunning = false;
    renderPozImportFileList();
    pozImportStatus.classList.add('hidden');
    setPozImportBusy(false);
    pozUpdateModal.classList.remove('hidden');
}

function hidePozUpdateModal() {
    pozUpdateModal.classList.add('hidden');
    pozImportFiles = [];
    pozUpdateFileInput.value = '';
    setPozImportBusy(false);
}

function setPozImportBusy(busy) {
    pozImportRunning = busy;
    btnPozImportRun.disabled = busy || pozImportFiles.length === 0;
    btnClosePozUpdate.disabled = busy;
    pozUpdateDropzone.classList.toggle('dropzone-disabled', busy);
    pozUpdateFileInput.disabled = busy;
    pozImportFileList.classList.toggle('import-busy', busy);
}

function isPozImportFile(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    return ['pdf', 'doc', 'docx', 'xls', 'xlsx'].includes(ext);
}

function addPozImportFiles(files) {
    if (pozImportRunning) return;
    files.forEach(file => {
        if (isPozImportFile(file.name) && !pozImportFiles.some(f => f.name === file.name)) {
            pozImportFiles.push(file);
        }
    });
    renderPozImportFileList();
    btnPozImportRun.disabled = pozImportFiles.length === 0;
}

function renderPozImportFileList() {
    if (pozImportFiles.length === 0) {
        pozImportFileList.innerHTML = '';
        return;
    }
    pozImportFileList.innerHTML = pozImportFiles.map((file, i) => `
        <li>
            <span>${escapeHtml(file.name)}</span>
            <button class="file-remove-btn" onclick="removePozImportFile(${i})" title="Kaldır">&times;</button>
        </li>
    `).join('');
}

window.removePozImportFile = function (index) {
    if (pozImportRunning) return;
    pozImportFiles.splice(index, 1);
    renderPozImportFileList();
    btnPozImportRun.disabled = pozImportFiles.length === 0;
};

async function extractFileContent(file) {
    const ext = file.name.split('.').pop().toLowerCase();

    if (ext === 'pdf') {
        const base64 = await fileToBase64(file);
        return {
            name: file.name,
            type: 'pdf',
            content: '[PDF dosyası eklendi]',
            base64,
            mimeType: 'application/pdf'
        };
    }

    if (ext === 'docx') {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        return { name: file.name, type: 'docx', content: result.value };
    }

    if (ext === 'doc') {
        const base64 = await fileToBase64(file);
        return {
            name: file.name,
            type: 'doc',
            content: '[DOC dosyası eklendi]',
            base64,
            mimeType: 'application/msword'
        };
    }

    if (ext === 'xls' || ext === 'xlsx') {
        const arrayBuffer = await file.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        let text = '';
        workbook.SheetNames.forEach(sheetName => {
            text += `\n--- Sayfa: ${sheetName} ---\n`;
            text += XLSX.utils.sheet_to_csv(workbook.Sheets[sheetName]);
        });
        return { name: file.name, type: ext, content: text };
    }

    throw new Error(`Desteklenmeyen dosya türü: ${file.name}`);
}

async function callGeminiPozImportAPI(apiKey, modelName, fileContents) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
    const promptText = buildPozImportPrompt(fileContents);

    const parts = [{ text: promptText }];
    fileContents.forEach(fc => {
        if (fc.base64 && fc.mimeType) {
            parts.push({
                inlineData: { mimeType: fc.mimeType, data: fc.base64 }
            });
        }
    });

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ parts }],
            generationConfig: { responseMimeType: 'application/json' }
        })
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `HTTP Hata! Statü: ${response.status}`);
    }

    const data = await response.json();
    const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!resultText) {
        throw new Error('Gemini API boş bir yanıt döndürdü.');
    }

    return JSON.parse(resultText);
}

async function importPozFromDocuments() {
    if (pozImportFiles.length === 0 || pozImportRunning) return;

    const currentCount = POZ_DATABASE.length;
    setPozImportBusy(true);
    pozImportStatus.textContent = 'Dosyalar işleniyor...';
    pozImportStatus.classList.remove('hidden');

    try {
        const fileContents = [];
        for (const file of pozImportFiles) {
            pozImportStatus.textContent = `Dosya okunuyor: ${file.name}...`;
            fileContents.push(await extractFileContent(file));
        }

        pozImportStatus.textContent = 'Yapay zeka agentı çalışıyor...';
        let parsedItems;

        if (demoModeCheckbox.checked) {
            parsedItems = await simulatePozImport();
        } else {
            const apiKey = apiKeyInput.value.trim();
            if (!apiKey) {
                throw new Error('API Key bulunamadı. Ayarlardan API Key girin veya Demo Modunu açın.');
            }
            const rawJson = await callGeminiPozImportAPI(apiKey, modelSelect.value, fileContents);
            parsedItems = validatePozImportResponse(rawJson);
        }

        const confirmed = confirm(
            `Mevcut ${currentCount} poz silinip ${parsedItems.length} yeni poz ile değiştirilecek. Devam etmek istiyor musunuz?`
        );
        if (!confirmed) {
            pozImportStatus.textContent = 'İşlem iptal edildi.';
            return;
        }

        pozImportStatus.textContent = 'Veritabanı güncelleniyor...';
        POZ_DATABASE = await replaceAllPozlar(parsedItems);
        hidePozUpdateModal();
        renderPozDatabase(dbSearch.value);
        alert(`Poz veritabanı güncellendi: ${POZ_DATABASE.length} poz kaydedildi.`);
    } catch (err) {
        console.error(err);
        pozImportStatus.textContent = `Hata: ${err.message}`;
        alert(`Güncelleştirme hatası: ${err.message}`);
    } finally {
        setPozImportBusy(false);
    }
}

// Setup Event Listeners
function setupEventListeners() {
    btnSettings.addEventListener('click', showModal);
    btnCloseSettings.addEventListener('click', hideModal);
    btnSaveSettings.addEventListener('click', saveSettings);
    settingsModal.addEventListener('click', (e) => {
        if (e.target === settingsModal) hideModal();
    });
    btnToggleKeyVisibility.addEventListener('click', () => {
        if (apiKeyInput.type === 'password') {
            apiKeyInput.type = 'text';
            btnToggleKeyVisibility.textContent = 'Gizle';
        } else {
            apiKeyInput.type = 'password';
            btnToggleKeyVisibility.textContent = 'Göster';
        }
    });

    dbSearch.addEventListener('input', (e) => {
        renderPozDatabase(e.target.value);
    });

    btnSelectDir.addEventListener('click', selectDirectory);
    dropzone.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', handleFileInput);

    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => {
        dropzone.classList.remove('dragover');
    });

    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            handleUploadedFiles(Array.from(e.dataTransfer.files));
        }
    });

    btnAnalyzeAll.addEventListener('click', analyzeAllFiles);
    btnClearQueue.addEventListener('click', clearQueue);

    btnPozAdd.addEventListener('click', showPozAddModal);
    btnPozRemove.addEventListener('click', togglePozRemoveMode);
    btnPozUpdate.addEventListener('click', showPozUpdateModal);
    btnPozAddSubmit.addEventListener('click', submitPozAdd);
    btnPozAddCancel.addEventListener('click', hidePozAddModal);
    btnClosePozAdd.addEventListener('click', hidePozAddModal);
    pozAddModal.addEventListener('click', (e) => {
        if (e.target === pozAddModal) hidePozAddModal();
    });

    btnClosePozUpdate.addEventListener('click', () => {
        if (!pozImportRunning) hidePozUpdateModal();
    });
    btnPozImportCancel.addEventListener('click', hidePozUpdateModal);
    btnPozImportRun.addEventListener('click', importPozFromDocuments);
    pozUpdateModal.addEventListener('click', (e) => {
        if (e.target === pozUpdateModal && !pozImportRunning) hidePozUpdateModal();
    });

    pozUpdateDropzone.addEventListener('click', () => pozUpdateFileInput.click());
    pozUpdateFileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            addPozImportFiles(Array.from(e.target.files));
            e.target.value = '';
        }
    });
    pozUpdateDropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        pozUpdateDropzone.classList.add('dragover');
    });
    pozUpdateDropzone.addEventListener('dragleave', () => {
        pozUpdateDropzone.classList.remove('dragover');
    });
    pozUpdateDropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        pozUpdateDropzone.classList.remove('dragover');
        if (e.dataTransfer.files.length > 0) {
            addPozImportFiles(Array.from(e.dataTransfer.files));
        }
    });
}

function showModal() {
    settingsModal.classList.remove('hidden');
}

function hideModal() {
    settingsModal.classList.add('hidden');
}

// Select Directory using File System Access API
async function selectDirectory() {
    try {
        directoryHandle = await window.showDirectoryPicker({
            mode: 'readwrite'
        });
        directoryPathText.textContent = `Klasör: ${directoryHandle.name}`;

        const files = [];
        for await (const entry of directoryHandle.values()) {
            if (entry.kind === 'file') {
                const file = await entry.getFile();
                if (isImageFile(file.name)) {
                    files.push({
                        file: file,
                        handle: entry,
                        source: 'directory'
                    });
                }
            }
        }

        if (files.length > 0) {
            addFilesToQueue(files);
        } else {
            alert('Seçilen klasörde uygun görsel bulunamadı (.jpg, .jpeg, .png, .webp)');
        }
    } catch (err) {
        console.error('Klasör erişim hatası:', err);
        if (err.name !== 'AbortError') {
            alert('Klasör okuma izni verilmedi veya tarayıcınız bu özelliği desteklemiyor.');
        }
    }
}

function isImageFile(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    return ['jpg', 'jpeg', 'png', 'webp'].includes(ext);
}

function handleFileInput(e) {
    if (e.target.files.length > 0) {
        handleUploadedFiles(Array.from(e.target.files));
    }
}

function handleUploadedFiles(files) {
    const imageFiles = files
        .filter(file => isImageFile(file.name))
        .map(file => ({
            file: file,
            handle: null,
            source: 'upload'
        }));

    if (imageFiles.length > 0) {
        addFilesToQueue(imageFiles);
    } else {
        alert('Lütfen geçerli görsel dosyaları ekleyin.');
    }
}

// Date formatter YYYYMMDD
function getFormattedFileDate(file) {
    const dateObj = file.lastModified ? new Date(file.lastModified) : new Date();
    const yyyy = dateObj.getFullYear();
    const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
    const dd = String(dateObj.getDate()).padStart(2, '0');
    return `${yyyy}${mm}${dd}`;
}

// Sanitize Poz Code for valid file naming
function sanitizePozCode(code) {
    if (!code) return '';
    return code
        .replace(/Ö/g, 'O').replace(/ö/g, 'o')
        .replace(/Ü/g, 'U').replace(/ü/g, 'u')
        .replace(/Ş/g, 'S').replace(/ş/g, 's')
        .replace(/Ç/g, 'C').replace(/ç/g, 'c')
        .replace(/Ğ/g, 'G').replace(/ğ/g, 'g')
        .replace(/İ/g, 'I').replace(/ı/g, 'i')
        .replace(/[^a-zA-Z0-9_\.:-]/g, '');
}

// Add files to app state queue
function addFilesToQueue(items) {
    items.forEach(item => {
        if (!queueFiles.some(q => q.name === item.file.name)) {
            queueFiles.push({
                id: crypto.randomUUID(),
                name: item.file.name,
                file: item.file,
                handle: item.handle,
                source: item.source,
                status: 'waiting',
                analysisStatus: '', // 'single_match', 'multiple_candidates', 'no_match'
                matched_code: '',
                candidates: [],
                selectedCode: '',
                manualName: '',
                isEditing: false,
                rationale: '',
                errorMsg: ''
            });
        }
    });

    updateQueueUI();
}

function updateQueueUI() {
    const total = queueFiles.length;
    const analyzed = queueFiles.filter(f => f.status === 'success' || f.status === 'error').length;

    queueCountText.textContent = `${total} dosya bulundu`;
    queueAnalyzedText.textContent = `${analyzed} analiz edildi`;

    if (total > 0) {
        btnAnalyzeAll.disabled = analyzed === total;
        btnClearQueue.disabled = false;
    } else {
        btnAnalyzeAll.disabled = true;
        btnClearQueue.disabled = true;
    }

    renderQueueList();
}

function clearQueue() {
    queueFiles = [];
    directoryHandle = null;
    directoryPathText.textContent = 'Henüz bir klasör seçilmedi.';
    updateQueueUI();
}

// Render the queue lists
function renderQueueList() {
    if (queueFiles.length === 0) {
        queueList.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📸</div>
                <h3>İşlem Kuyruğu Boş</h3>
                <p>Dosyaları incelemek ve yeniden adlandırmak için yukarıdan proje klasörünüzü seçin veya dosyaları sürükleyip bırakın.</p>
            </div>
        `;
        return;
    }

    queueList.innerHTML = '';

    queueFiles.forEach(item => {
        const itemCard = document.createElement('div');
        itemCard.className = `queue-item item-${item.id}`;

        let statusBadge = '';
        let matchHTML = '';
        let suggestedHTML = '';
        let actionButtons = '';

        const ext = item.name.split('.').pop();
        const fileDate = getFormattedFileDate(item.file);

        if (item.status === 'waiting') {
            statusBadge = `<span class="badge badge-waiting">Bekliyor</span>`;
            actionButtons = `<button class="btn btn-primary" onclick="analyzeSingleFile('${item.id}')">Analiz Et</button>`;
        } else if (item.status === 'processing') {
            statusBadge = `<span class="badge badge-processing">Analiz Ediliyor...</span>`;
        } else if (item.status === 'error') {
            statusBadge = `<span class="badge badge-error">Hata</span>`;
            matchHTML = `<p class="status-text text-danger" style="margin-top: 8px;">Hata: ${item.errorMsg}</p>`;
            actionButtons = `<button class="btn btn-secondary" onclick="analyzeSingleFile('${item.id}')">Yeniden Dene</button>`;
        } else if (item.status === 'success') {
            statusBadge = `<span class="badge badge-success">Analiz Tamamlandı</span>`;

            // Build suggested filename logic
            let finalCodePart = '';
            if (item.analysisStatus === 'single_match') {
                finalCodePart = item.matched_code;
            } else if (item.analysisStatus === 'multiple_candidates') {
                finalCodePart = item.selectedCode || item.candidates[0] || '';
            } else if (item.analysisStatus === 'no_match') {
                finalCodePart = item.manualName || '';
            }

            const sanitizedCode = sanitizePozCode(finalCodePart);
            let finalFilename = '';
            if (sanitizedCode) {
                finalFilename = `${sanitizedCode}_${fileDate}.${ext}`;
            } else {
                finalFilename = `POZ_SECIN_${fileDate}.${ext}`;
            }

            if (item.isEditing) {
                // Manual Edit Mode template
                matchHTML = `
                    <div class="match-result-box">
                        <label class="match-title" style="margin-bottom: 5px; display: block;">Manuel Poz / Dosya Adı Girişi</label>
                        <div class="edit-form-row">
                            <input type="text" id="input-edit-${item.id}" class="input-sm" value="${item.manualName || finalCodePart}" placeholder="Örn: ÖZEL.012">
                            <button class="btn btn-primary" onclick="saveEditing('${item.id}')">Kaydet</button>
                            <button class="btn btn-secondary" onclick="cancelEditing('${item.id}')">Vazgeç</button>
                        </div>
                        <p class="form-help">Poz kodunu veya dosya ön ekini girin. Tarih (_${fileDate}.${ext}) otomatik eklenecektir.</p>
                    </div>
                `;
            } else {
                // Normal view mode after successful analysis
                if (item.analysisStatus === 'single_match') {
                    const matchedEntry = POZ_DATABASE.find(p => p.code === item.matched_code) || { desc: 'Eşleşen açıklama bulunamadı.' };
                    matchHTML = `
                        <div class="match-result-box">
                            <div class="match-header">
                                <span class="match-title">Eşleşen Poz:</span>
                                <span class="match-code-tag">${item.matched_code}</span>
                            </div>
                            <p class="match-desc">${matchedEntry.desc}</p>
                            <p class="match-rationale"><strong>Gerekçe:</strong> ${item.rationale}</p>
                        </div>
                    `;
                } else if (item.analysisStatus === 'multiple_candidates') {
                    matchHTML = `
                        <div class="match-result-box">
                            <div class="multiple-candidates-alert">
                                <span>⚠️</span> Birden fazla uygun poz adayı bulundu. Lütfen seçin:
                            </div>
                            <div class="candidate-list">
                                ${item.candidates.map(code => {
                        const entry = POZ_DATABASE.find(p => p.code === code) || { desc: '' };
                        const isSelected = (code === finalCodePart);
                        return `<button class="candidate-btn ${isSelected ? 'candidate-selected' : ''}" onclick="setCandidateCode('${item.id}', '${code}')">
                                    <span class="candidate-code">${code}</span>
                                    <span class="candidate-desc">${entry.desc.substring(0, 70)}...</span>
                                </button>`;
                    }).join('')}
                            </div>
                            <p class="match-rationale"><strong>Model Gerekçesi:</strong> ${item.rationale}</p>
                        </div>
                    `;
                } else if (item.analysisStatus === 'no_match') {
                    matchHTML = `
                        <div class="match-result-box">
                            <div class="multiple-candidates-alert" style="color: var(--danger);">
                                <span>🔍</span> Uygun bir poz eşleşmesi bulunamadı. Lütfen manuel düzeltme yapın.
                            </div>
                            <p class="match-rationale"><strong>Model Açıklaması:</strong> ${item.rationale}</p>
                        </div>
                    `;
                }
            }

            suggestedHTML = `
                <div class="suggested-name-box">
                    <span class="suggested-label">Önerilen İsim:</span>
                    <span class="suggested-name" id="name-preview-${item.id}">${finalFilename}</span>
                </div>
            `;

            // Build actions
            const isRenameDisabled = !sanitizedCode;
            const renameBtnText = (item.source === 'directory' && directoryHandle)
                ? `Yeniden Adlandır (Diske Kaydet)`
                : `İndir (Yeniden Adlandırılmış)`;
            const renameOnClick = (item.source === 'directory' && directoryHandle)
                ? `renameFile('${item.id}', '${finalFilename}')`
                : `downloadRenamedFile('${item.id}', '${finalFilename}')`;

            actionButtons = `
                <button class="btn btn-success" ${isRenameDisabled ? 'disabled' : ''} onclick="${renameOnClick}">${renameBtnText}</button>
                <button class="btn btn-secondary" onclick="startEditing('${item.id}')">Manuel Düzenle</button>
            `;
        }

        itemCard.innerHTML = `
            <div class="queue-thumbnail" id="thumb-${item.id}">
                <span class="text-muted">...</span>
            </div>
            <div class="queue-info">
                <div class="file-header">
                    <span class="file-name" title="${item.name}">${item.name}</span>
                    ${statusBadge}
                </div>
                ${matchHTML}
                ${suggestedHTML}
                <div class="item-actions">
                    ${actionButtons}
                    <button class="btn btn-secondary" onclick="removeFromQueue('${item.id}')">Kaldır</button>
                </div>
            </div>
        `;

        queueList.appendChild(itemCard);
        generateThumbnail(item.file, `thumb-${item.id}`);
    });
}

// Global functions for inline HTML interaction
window.startEditing = function (id) {
    const item = queueFiles.find(f => f.id === id);
    if (!item) return;
    item.isEditing = true;
    item.manualName = item.manualName || item.matched_code || (item.analysisStatus === 'multiple_candidates' ? item.selectedCode : '');
    renderQueueList();
};

window.saveEditing = function (id) {
    const item = queueFiles.find(f => f.id === id);
    if (!item) return;
    const inputVal = document.getElementById(`input-edit-${id}`).value.trim();
    item.manualName = inputVal;

    // If they typed a matching database poz code, we can update matched_code/analysisStatus
    const matchedEntry = POZ_DATABASE.find(p => p.code.toLowerCase() === inputVal.toLowerCase());
    if (matchedEntry) {
        item.matched_code = matchedEntry.code;
        item.selectedCode = matchedEntry.code;
        item.analysisStatus = 'single_match';
    } else {
        item.analysisStatus = 'no_match';
    }

    item.isEditing = false;
    renderQueueList();
};

window.cancelEditing = function (id) {
    const item = queueFiles.find(f => f.id === id);
    if (!item) return;
    item.isEditing = false;
    renderQueueList();
};

window.setCandidateCode = function (id, code) {
    const item = queueFiles.find(f => f.id === id);
    if (!item) return;
    item.selectedCode = code;
    renderQueueList();
};

window.removeFromQueue = function (id) {
    queueFiles = queueFiles.filter(f => f.id !== id);
    updateQueueUI();
};

function generateThumbnail(file, containerId) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const reader = new FileReader();
    reader.onload = function (e) {
        container.innerHTML = `<img src="${e.target.result}" alt="Önizleme">`;
    };
    reader.readAsDataURL(file);
}

// Analyze single file
window.analyzeSingleFile = async function (id) {
    const item = queueFiles.find(f => f.id === id);
    if (!item) return;

    item.status = 'processing';
    updateQueueUI();

    try {
        const isDemo = demoModeCheckbox.checked;
        let responseJson;

        if (isDemo) {
            responseJson = await simulatePhotoIdentification(item.name);
        } else {
            const apiKey = apiKeyInput.value.trim();
            if (!apiKey) {
                throw new Error('API Key bulunamadı. Lütfen sağ üstteki Ayarlar menüsünden API Key girin veya Demo Modunu açın.');
            }
            const base64Data = await fileToBase64(item.file);
            const modelName = modelSelect.value;
            responseJson = await callGeminiVisionAPI(apiKey, modelName, base64Data, item.file.type);
        }

        item.status = 'success';
        item.analysisStatus = responseJson.status;
        item.rationale = responseJson.rationale;

        if (responseJson.status === 'single_match') {
            item.matched_code = responseJson.matched_code;
            item.selectedCode = responseJson.matched_code;
        } else if (responseJson.status === 'multiple_candidates') {
            item.candidates = responseJson.candidates || [];
            item.selectedCode = item.candidates[0] || '';
        } else if (responseJson.status === 'no_match') {
            item.manualName = '';
        }

    } catch (err) {
        console.error(err);
        item.status = 'error';
        item.errorMsg = err.message || 'Bilinmeyen bir hata oluştu.';
    }

    updateQueueUI();
};

// Batch processing
async function analyzeAllFiles() {
    const waitingItems = queueFiles.filter(f => f.status === 'waiting' || f.status === 'error');
    btnAnalyzeAll.disabled = true;

    for (const item of waitingItems) {
        await window.analyzeSingleFile(item.id);
    }
}

// Convert file to Base64 helper
function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            const base64String = reader.result.split(',')[1];
            resolve(base64String);
        };
        reader.onerror = error => reject(error);
    });
}

// Call Google Gemini API
async function callGeminiVisionAPI(apiKey, modelName, base64Data, mimeType) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
    const promptText = buildPhotoIdentificationPrompt(POZ_DATABASE);

    const requestBody = {
        contents: [
            {
                parts: [
                    { text: promptText },
                    {
                        inlineData: {
                            mimeType: mimeType,
                            data: base64Data
                        }
                    }
                ]
            }
        ],
        generationConfig: {
            responseMimeType: "application/json"
        }
    };

    const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody)
    });

    if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        const errMsg = errorData.error?.message || `HTTP Hata! Statü: ${response.status}`;
        throw new Error(errMsg);
    }

    const data = await response.json();
    const resultText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!resultText) {
        throw new Error('Gemini API boş bir yanıt döndürdü veya doğru formatı üretemedi.');
    }

    return JSON.parse(resultText);
}

// FileSystemAccess API: Rename file in-place on User Disk
window.renameFile = async function (id, suggestedName) {
    const item = queueFiles.find(f => f.id === id);
    if (!item || !directoryHandle || !item.handle) return;

    try {
        await item.handle.move(suggestedName);

        const oldName = item.name;
        item.name = suggestedName;
        item.handle = await directoryHandle.getFileHandle(suggestedName);

        alert(`Dosya başarıyla yeniden adlandırıldı:\n'${oldName}' ➔ '${suggestedName}'`);
        renderQueueList();
    } catch (err) {
        console.error('Yeniden adlandırma hatası:', err);
        alert(`Dosya yeniden adlandırılamadı: ${err.message}\nTarayıcı veya disk yazma iznini kontrol edin.`);
    }
};

// Fallback: Download renamed file
window.downloadRenamedFile = function (id, suggestedName) {
    const item = queueFiles.find(f => f.id === id);
    if (!item) return;

    const url = URL.createObjectURL(item.file);
    const a = document.createElement('a');
    a.href = url;
    a.download = suggestedName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};
