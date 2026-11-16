const db = {
  // Soo saar kaliya xayeysiisyada la aqbalay oo aan qarsoonayn
  async getListings() {
    const client = initSupabaseClient();
    const { data, error } = await client
      .from('listings')
      .select('*')
      .eq('is_approved', true)
      .eq('is_hidden', false)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  // Maamulaha: soo saar dhammaan xayeysiisyada (pending, approved, hidden, sold)
  async getAllListingsAdmin() {
    const client = initSupabaseClient();
    const { data, error } = await client
      .from('listings')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  async getListingById(id) {
    const client = initSupabaseClient();
    const { data, error } = await client
      .from('listings')
      .select('*')
      .eq('id', id)
      .single();

    if (error) throw error;
    return data;
  },

  async uploadImage(file, folder = 'items') {
    const client = initSupabaseClient();
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `${folder}/${Date.now()}_${cleanName}`;

    const { error: uploadError } = await client.storage
      .from('listing-images')
      .upload(filePath, file, { upsert: false });

    if (uploadError) throw uploadError;

    const { data } = client.storage
      .from('listing-images')
      .getPublicUrl(filePath);

    return data.publicUrl;
  },

  // Dirista xayeysiis cusub: wuxuu ku dhacaa 'pending' (lama arko kahor aqbalidda)
  async createListing(listingData) {
    const client = initSupabaseClient();
    const payload = {
      ...listingData,
      status: 'pending',
      is_approved: false,
      is_hidden: false,
      is_sold: false
    };

    const { data, error } = await client
      .from('listings')
      .insert([payload])
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Maamulaha: Ogolaansho / Qarinta / Tem Al-Bay'
  async updateListingFlags(id, updates) {
    const client = initSupabaseClient();
    const { data, error } = await client
      .from('listings')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  // Maamulaha: Masaxidda xayeysiiska
  async deleteListing(id) {
    const client = initSupabaseClient();
    const { error } = await client
      .from('listings')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  }
};
