// Supabase connection for the LASU Student Portal
// Project: lasu portal data lives in the "cyilqrmhvnxpaqovyros" project (public schema, lasu_* tables)
const SUPABASE_URL = "https://cyilqrmhvnxpaqovyros.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_yzrPBpOycKmJr0lcMv8UWw_YFXDj9JS";

// Created by the UMD bundle loaded from the CDN (window.supabase.createClient)
const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
