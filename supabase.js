const CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  ADMIN_PHONE: '252907941910',
  DEFAULT_IMG: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?auto=format&fit=crop&w=1200&q=90'
};

let supabaseClient = null;

async function initSupabaseClient() {
  if (supabaseClient) {
    window.supabaseClient = supabaseClient;
    return supabaseClient;
  }

  try {
    const res = await fetch('/api/config');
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
  async getListings() {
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

  async createListing(listingData) {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');

    // 1) Assume all extended columns exist first
    const firstAttempt = await sb
      .from('listings')
      .insert([listingData])
      .select();

    if (!firstAttempt.error) {
      return firstAttempt.data;
    }

    // 2) Fallback to core columns if extended columns do not exist yet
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
