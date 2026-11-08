// إعداد والاتصال بقاعدة بيانات Supabase

const SUPABASE_URL =
    'https://lkrvrvxegtogewhxjlzv.supabase.co';

const SUPABASE_ANON_KEY =
    'sb_publishable_uIE_onET4cxGVd8f2TZIOA_7trbzdf4';

// تهيئة اتصال Supabase
let supabaseClient = null;
let raadiDB = null;

if (window.supabase) {
    supabaseClient = window.supabase.createClient(
        SUPABASE_URL,
        SUPABASE_ANON_KEY
    );

    // اسم الاتصال المستخدم في ملفات RAADI
    raadiDB = supabaseClient;

    console.log('RAADI Supabase connected successfully.');

} else {
    console.error('Supabase library is not loaded.');
}
