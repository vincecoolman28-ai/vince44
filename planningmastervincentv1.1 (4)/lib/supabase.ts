
import { createClient } from '@supabase/supabase-js';

// Vos nouvelles clés personnelles injectées directement
const supabaseUrl = 'https://xaltfcimtmngcbloyxba.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhhbHRmY2ltdG1uZ2NibG95eGJhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjYyMTYyOTUsImV4cCI6MjA4MTc5MjI5NX0.fz-TcIeoDvoDGIlV3U4qzWKoGj_H0sVwnsZL4P3_8PQ';

// On force la configuration à vrai car on a les clés
export const isSupabaseConfigured = true;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
