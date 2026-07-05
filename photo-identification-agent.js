const PHOTO_ID_INTRODUCTION = `Sen inşaat metraj ve hakediş konularında uzman bir yapay zeka asistanısın. Sana sunulan görseli incele ve aşağıdaki inşaat Poz Veritabanı listesindeki en uygun Poz kodu ile eşleştir.`;

const PHOTO_ID_RULES = `
Eşleştirme Kuralları:
1. Eğer fotoğraftaki imalat tek bir poza NET olarak uyuyorsa:
   - "status" alanını "single_match" yap.
   - "matched_code" alanına o poz kodunu gir (Örn: "ÖZEL.012").
   - "candidates" alanını boş bırak.
2. Eğer fotoğraf birden fazla pozun imalatını barındırıyorsa veya kararsız kalıyorsan (Örn: Hem oluk montajı hem iniş borusu bir arada yapılmışsa veya hem söküm hem yapım ihtimali varsa):
   - "status" alanını "multiple_candidates" yap.
   - "candidates" alanına uyan tüm olası poz kodlarını dizi olarak ekle (Örn: ["ÖZEL.010", "ÖZEL.009"]).
   - "matched_code" alanını boş bırak.
3. Eğer görseldeki imalat veritabanındaki hiçbir poz ile eşleşmiyorsa:
   - "status" alanını "no_match" yap.
   - "matched_code" ve "candidates" alanlarını boş bırak.

Her durum için seçim gerekçeni anlatan 1-2 cümlelik teknik ve net bir açıklama (rationale) yaz.`;

const PHOTO_ID_JSON_EXAMPLE = `{
  "status": "single_match" | "multiple_candidates" | "no_match",
  "matched_code": "ÖZEL.012" | "",
  "candidates": ["ÖZEL.010", "ÖZEL.009"] | [],
  "rationale": "Gerekçeniz..."
}`;

function buildPhotoIdentificationPrompt(pozDatabase) {
    const dbSummary = pozDatabase
        .map(p => `Kod: ${p.code} | Birim: ${p.unit} | Tanım: ${p.desc}`)
        .join('\n');

    return `${PHOTO_ID_INTRODUCTION}

Poz Veritabanı:
${dbSummary}
${PHOTO_ID_RULES}

Yanıtını kesinlikle aşağıdaki JSON formatında ver, başka hiçbir metin ekleme:
${PHOTO_ID_JSON_EXAMPLE}`;
}

function simulatePhotoIdentification(fileName) {
    return new Promise((resolve) => {
        setTimeout(() => {
            const nameLower = fileName.toLowerCase();
            if (nameLower.includes('example 1')) {
                resolve({
                    status: 'single_match',
                    matched_code: 'ÖZEL.012',
                    candidates: [],
                    rationale: 'Üst geçit merdivenlerinde kırmızı demir oksit renkli ve alın kıvrımlı merdiven basamak kauçuk kaplamalarının döşenmesi imalatı yapılmaktadır.'
                });
            } else if (nameLower.includes('example 2')) {
                resolve({
                    status: 'multiple_candidates',
                    matched_code: '',
                    candidates: ['ÖZEL.010', 'ÖZEL.009'],
                    rationale: 'Bina çatı kenarında yeni montajı bitmiş metal yağmur oluğu (ÖZEL.010) ve dikey yağmur iniş borusu montaj imalatı (ÖZEL.009) birlikte görülmektedir.'
                });
            } else {
                resolve({
                    status: 'no_match',
                    matched_code: '',
                    candidates: [],
                    rationale: 'Görseldeki imalat poz veritabanındaki (ÖZEL.001 - ÖZEL.027) tanımlardan hiçbirine doğrudan uymamaktadır.'
                });
            }
        }, 1200);
    });
}
