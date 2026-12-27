// Supabase client — developed by Prince Korankye Akonno
// Single client shared by auth (AuthContext), data contexts, storage
// (ImageUploader) and the admin flow. Env vars come from .env
// (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) with a project fallback so the
// app still boots when the env file is missing.
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || 'https://jjojzlvshkfwxgtwwpmt.supabase.co';
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_EIoZqQ4YgdsOKEWz0P7avg_5iBwl6im';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
