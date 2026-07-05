const POZ_IMPORT_RULES = `
## Poz Çıkarma Kuralları

1. Çıktı yalnızca JSON dizi olmalıdır; ek açıklama veya markdown ekleme.
2. Her öğe şu alanları içermelidir: code (poz numarası), unit (birim), desc (tanım).
3. PDF birim fiyat cetveli ve poz tariflerinde: poz kodu, iş tanımı ve birimi ayıkla.
4. Excel hakediş dosyalarında: poz kod sütunu, birim sütunu ve iş tanımı sütununu eşle.
5. Word belgelerinde tablo veya madde listelerinden poz bilgilerini çıkar.
6. Birden fazla dosyadan gelen pozları birleştir; aynı code varsa en uzun/kapsamlı desc tercih et.
7. Birim kısaltmalarını normalize et: KG, TON, M2, M3, MT, MTÜL, CM, ADET vb.
8. Poz kodlarındaki Türkçe karakterleri koru (ÖZEL.001, YBO:BY.001 gibi).
9. Tanımlarda parantez içi açıklamaları koru; metni kısaltma veya özetleme.
10. Geçersiz, boş veya tekrarlayan kayıtları çıkar.
`;

const POZ_JSON_EXAMPLE = `[
  { "code": "ÖZEL.001", "unit": "KG", "desc": "Köprü veya alt-üst geçitlerde her türlü demir ya da profil aksamın sökülmesi..." },
  { "code": "YBO:BY.001", "unit": "M2", "desc": "Her yükseklikte alt-üst geçitlerin basınçlı su ile yıkanarak temizlenmesi" }
]`;

function buildPozImportPrompt(fileContents) {
    const fileSections = fileContents.map((fc, i) => {
        return `--- Dosya ${i + 1}: ${fc.name} (${fc.type}) ---\n${fc.content}`;
    }).join('\n\n');

    return `Sen inşaat metraj, birim fiyat cetveli ve hakediş konularında uzman bir yapay zeka asistanısın.
Sana sunulan dosya içeriklerinden poz (iş kalemi) veritabanı oluştur.

${POZ_IMPORT_RULES}

Dosya İçerikleri:
${fileSections}

Yanıtını kesinlikle aşağıdaki JSON dizi formatında ver, başka hiçbir metin ekleme:
${POZ_JSON_EXAMPLE}`;
}

function normalizeUnit(unit) {
    if (!unit) return '';
    return unit.trim().toUpperCase()
        .replace(/M²/g, 'M2')
        .replace(/M³/g, 'M3')
        .replace(/MTÜL/g, 'MTÜL')
        .replace(/MTUL/g, 'MTÜL');
}

function validatePozImportResponse(json) {
    if (!Array.isArray(json)) {
        throw new Error('Agent yanıtı bir dizi olmalıdır.');
    }

    const seen = new Set();
    const validated = [];

    for (const item of json) {
        if (!item || typeof item !== 'object') continue;

        const code = String(item.code || '').trim();
        const unit = normalizeUnit(String(item.unit || ''));
        const desc = String(item.desc || item.description || item.tanim || '').trim();

        if (!code || !unit || !desc) continue;
        if (seen.has(code.toLowerCase())) continue;

        seen.add(code.toLowerCase());
        validated.push({ code, unit, desc });
    }

    if (validated.length === 0) {
        throw new Error('Dosyalardan geçerli poz çıkarılamadı.');
    }

    return validated.sort((a, b) => a.code.localeCompare(b.code, 'tr'));
}

function simulatePozImport() {
    return new Promise((resolve) => {
        setTimeout(() => {
            resolve([
                { code: 'ÖZEL.001', unit: 'KG', desc: 'Köprü veya alt-üst geçitlerde her türlü demir ya da profil aksamın sökülmesi (Basit söküm işleri) (Sökümden çıkan malzemenin İdare ambarına nakli dahil)' },
                { code: 'ÖZEL.012', unit: 'MTÜL', desc: 'Köprü veya alt-üst geçitlerde antistatik kauçuk kaplı demir karkas ve sac takviyeli basamak modülünün yerine konulması' },
                { code: 'YBO:BY.001', unit: 'M2', desc: 'Her yükseklikte alt-üst geçitlerin basınçlı su ile yıkanarak temizlenmesi' }
            ]);
        }, 1500);
    });
}
