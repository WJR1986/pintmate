// js/supabaseClient.js
// Replace these two values with your Supabase Project URL and anon/publishable key.
// Supabase dashboard: Project Settings -> API

const SUPABASE_URL = "https://qnmsraoawbybvulffdre.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFubXNyYW9hd2J5YnZ1bGZmZHJlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODM0MzY0OTAsImV4cCI6MjA5OTAxMjQ5MH0.EJLAMZ7Fh2DF_2GJDN2nVhc0MyYryYzpb-mWodrtMIo";

// This creates a global Supabase client called `sb`.
// Make sure the Supabase CDN script is loaded before this file.
const sb = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
