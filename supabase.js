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
  async getListings() {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');
    const { data, error } = await sb.from('listings').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return data || [];
  },

  async createListing(listingData) {
    const sb = await initSupabaseClient();
    if (!sb) throw new Error('Supabase client not initialized');
    const { data, error } = await sb.from('listings').insert([listingData]).select();
    if (error) throw error;
    return data;
  }
};
```eof

قم بتحديث هذا الملف في GitHub، انتظر دقيقة واحدة ريثما يتم النشر، ثم توجه إلى `iskaiibi.online` وحدث الصفحة، وسترى أن كل شيء سيعمل بشكل مذهل!
