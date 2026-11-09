"use strict";

// RAADI - Supabase Configuration

const SUPABASE_URL = "https://lkrvrvxegtogewhxjlzv.supabase.co";

const SUPABASE_ANON_KEY = "sb_publishable_uIE_onET4cxGVd8f2TZIOA_7trbzdf4";

// Check Supabase library
if (!window.supabase) {
    throw new Error("Supabase library is not loaded");
}

// Create database connection
const raadiDB = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_ANON_KEY
);
