// إعداد والاتصال بقاعدة بيانات Supabase (في حال استخدامها في المشروع لاحقاً)
// يرجى استبدال القيم أدناه ببيانات مشروعك الفعلية على Supabase عند الربط السحابي

const SUPABASE_URL = 'YOUR_SUPABASE_URL';
const SUPABASE_ANON_KEY = 'YOUR_SUPABASE_ANON_KEY';

// مثال على تهيئة عميل Supabase (إذا تم تحميل مكتبة Supabase JS في المشروع)
let supabaseClient = null;

if (window.supabase) {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
    console.log('تم تهيئة اتصال Supabase بنجاح.');
} else {
    console.log('مكتبة Supabase غير محملة حالياً، يتم الاعتماد على التخزين المحلي LocalStorage.');
}
