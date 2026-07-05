let supabaseClient = null;

function initPozDatabase() {
    if (!window.supabase) {
        throw new Error('Supabase JS kütüphanesi yüklenemedi.');
    }
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    return supabaseClient;
}

function getSupabaseClient() {
    if (!supabaseClient) {
        initPozDatabase();
    }
    return supabaseClient;
}

async function fetchAllPozlar() {
    const client = getSupabaseClient();
    const { data, error } = await client
        .from('pozlar')
        .select('id, code, unit, "desc"')
        .order('code', { ascending: true });

    if (error) {
        throw new Error(`Pozlar yüklenemedi: ${error.message}`);
    }
    return data || [];
}

async function addPoz({ code, unit, desc }) {
    const trimmedCode = code.trim();
    const trimmedUnit = unit.trim();
    const trimmedDesc = desc.trim();

    if (!trimmedCode || !trimmedUnit || !trimmedDesc) {
        throw new Error('Poz numarası, birim ve tanım zorunludur.');
    }

    const client = getSupabaseClient();
    const { data, error } = await client
        .from('pozlar')
        .insert({ code: trimmedCode, unit: trimmedUnit, desc: trimmedDesc })
        .select('id, code, unit, "desc"')
        .single();

    if (error) {
        if (error.code === '23505') {
            throw new Error(`"${trimmedCode}" poz kodu zaten mevcut.`);
        }
        throw new Error(`Poz eklenemedi: ${error.message}`);
    }
    return data;
}

async function deletePoz(id) {
    const client = getSupabaseClient();
    const { error } = await client.from('pozlar').delete().eq('id', id);

    if (error) {
        throw new Error(`Poz silinemedi: ${error.message}`);
    }
}

async function replaceAllPozlar(items) {
    const client = getSupabaseClient();

    const { error: deleteError } = await client
        .from('pozlar')
        .delete()
        .neq('id', '00000000-0000-0000-0000-000000000000');

    if (deleteError) {
        throw new Error(`Mevcut pozlar silinemedi: ${deleteError.message}`);
    }

    if (items.length === 0) {
        return [];
    }

    const rows = items.map(item => ({
        code: item.code.trim(),
        unit: item.unit.trim(),
        desc: item.desc.trim()
    }));

    const { data, error: insertError } = await client
        .from('pozlar')
        .insert(rows)
        .select('id, code, unit, "desc"');

    if (insertError) {
        throw new Error(`Yeni pozlar kaydedilemedi: ${insertError.message}`);
    }

    return (data || []).sort((a, b) => a.code.localeCompare(b.code, 'tr'));
}
