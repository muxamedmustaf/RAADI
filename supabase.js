// إعداد وتصدير العميل الخاص بـ Supabase
const SUPABASE_URL = 'https://lkrvrvxegtogewhxjlzv.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_uIE_onET4cxGVd8f2TZIOA_7trbzdf4';

// التأكد من تحميل مكتبة Supabase عبر CDN في ملفات الـ HTML
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// تصدير العميل للاستخدام في باقي ملفات الجافاسكريبت
window.supabaseClient = supabaseClient;
