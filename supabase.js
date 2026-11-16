const CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  ADMIN_PHONE: '252907941910',
  PAYMENT_NUMBER: '0025297941910',
  PAYMENT_NAME: 'MAXAMED MUSTAF SBDI',
  DEFAULT_IMG: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=90'
};

let supabaseClient = null;

async function initSupabaseClient() {
  if (supabaseClient) {
    window.supabaseClient = supabaseClient;
    return supabaseClient;
  }

  try {
    const res = await fetch('/api/config', { cache: 'no-store' });
    if (!res.ok) throw new Error(`Config HTTP ${res.status}`);
    const cfg = await res.json();

    if (cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY && window.supabase?.createClient) {
      CONFIG.SUPABASE_URL = cfg.SUPABASE_URL;
      CONFIG.SUPABASE_ANON_KEY = cfg.SUPABASE_ANON_KEY;

      supabaseClient = window.supabase.createClient(
        cfg.SUPABASE_URL,
        cfg.SUPABASE_ANON_KEY
      );
      window.supabaseClient = supabaseClient;
      return supabaseClient;
    }
  } catch (e) {
    console.error('Failed to load cloud config:', e);
  }

  return null;
}

function isMissingColumnError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '').toLowerCase();
  return (
    code === '42703' ||
    code === 'PGRST204' ||
    msg.includes('column') ||
    msg.includes('schema cache')
  );
}

const db = {
  // جلب الإعلانات المعتمدة فقط للزوار (عدم ظهور الإعلان قبل القبول أو عند الإخفاء)
  async getListings() {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');

    const { data, error } = await sb
      .from('listings')
      .select('*')
      .eq('is_approved', true)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false });

    if (!error) {
      return data || [];
    }

    if (isMissingColumnError(error)) {
      console.warn('Moderation columns missing in Supabase; falling back to all listings.');
      const fallback = await sb
        .from('listings')
        .select('*')
        .order('created_at', { ascending: false });

      if (fallback.error) throw fallback.error;
      return fallback.data || [];
    }

    throw error;
  },

  // جلب جميع الإعلانات للوحة تحكم الإدارة (قيد المراجعة + المقبولة + المخفية + المباعة)
  async getAllListingsAdmin() {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');

    const { data, error } = await sb
      .from('listings')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async getListingById(id) {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');

    const { data, error } = await sb
      .from('listings')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  },

  // رفع إعلان جديد بحالة انتظار الموافقة (is_approved: false)
  async createListing(listingData) {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');

    const moderatedPayload = {
      status: 'pending',
      is_approved: false,
      is_hidden: false,
      is_sold: false,
      ...listingData
    };

    const firstAttempt = await sb
      .from('listings')
      .insert([moderatedPayload])
      .select();

    if (!firstAttempt.error) {
      return firstAttempt.data;
    }

    if (isMissingColumnError(firstAttempt.error)) {
      console.warn('Extended columns missing in Supabase; falling back to core columns.');
      const corePayload = {
        title: listingData.title,
        price: listingData.price,
        location: listingData.location,
        description: listingData.description,
        image_url: listingData.image_url || CONFIG.DEFAULT_IMG
      };

      const secondAttempt = await sb
        .from('listings')
        .insert([corePayload])
        .select();

      if (secondAttempt.error) throw secondAttempt.error;
      return secondAttempt.data;
    }

    throw firstAttempt.error;
  },

  // تحديث حالة الإعلان من لوحة التحكم (قبول / إخفاء / تم البيع)
  async updateListing(id, updates) {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');

    const { data, error } = await sb
      .from('listings')
      .update(updates)
      .eq('id', id)
      .select();

    if (error) throw error;
    return data;
  },

  // مسح الإعلان نهائياً من قاعدة البيانات
  async deleteListing(id) {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');

    const { error } = await sb
      .from('listings')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  },

  async uploadImage(file) {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');

    const rawExt = file.name.includes('.') ? file.name.split('.').pop() : 'jpg';
    const fileExt = rawExt.replace(/[^a-zA-Z0-9]/g, '').toLowerCase() || 'jpg';
    const fileName = `${Date.now()}-${Math.random().toString(36).substring(2)}.${fileExt}`;
    const bucketName = 'listing-images';

    const { error: uploadError } = await sb.storage
      .from(bucketName)
      .upload(fileName, file, {
        contentType: file.type || `image/${fileExt}`,
        upsert: false
      });

    if (uploadError) throw uploadError;

    const { data } = sb.storage
      .from(bucketName)
      .getPublicUrl(fileName);

    return data.publicUrl;
  }
};
