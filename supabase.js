const CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  ADMIN_PHONE: '+252907941910',
  DEFAULT_IMG: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=600&q=80'
};

let supabaseClient = null;

async function initSupabaseClient() {
  if (supabaseClient) return supabaseClient;
  try {
    const res = await fetch('/api/config');
    const cfg = await res.json();
    if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY) {
      CONFIG.SUPABASE_URL = cfg.SUPABASE_URL;
      CONFIG.SUPABASE_ANON_KEY = cfg.SUPABASE_ANON_KEY;
      supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      return supabaseClient;
    }
  } catch (e) {
    console.error('Failed to load cloud config:', e);
  }
  return null;
}

const db = {
  // 1. دالة جلب كل الإعلانات (للعرض في الصفحة الرئيسية)
  async getListings() {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');
    const { data, error } = await sb.from('listings').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  // 2. دالة جلب إعلان واحد فقط (لصفحة التفاصيل listing.html) - [تمت الإضافة]
  async getListingById(id) {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');
    const { data, error } = await sb.from('listings').select('*').eq('id', id).single();
    if (error) throw error;
    return data;
  },

  // 3. دالة إضافة إعلان جديد
  async createListing(listingData) {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');
    const { data, error } = await sb.from('listings').insert([listingData]).select();
    if (error) throw error;
    return data;
  },

  // 4. دالة رفع الصورة
  async uploadImage(file) {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');

    const fileExt = file.name.split('.').pop();
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
    
    // تأكد أن اسم الـ Bucket في Supabase هو 'listings'
    const bucketName = 'listings'; 

    const { error: uploadError } = await sb.storage
      .from(bucketName)
      .upload(fileName, file);

    if (uploadError) throw uploadError;

    const { data } = sb.storage.from(bucketName).getPublicUrl(fileName);
    return data.publicUrl;
  }
};
