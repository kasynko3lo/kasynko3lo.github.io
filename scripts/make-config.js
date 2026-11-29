// Generuje config.js ze zmiennych środowiskowych Netlify. Używany jest TYLKO publiczny klucz anon.
const fs = require('fs');
const url = process.env.SUPABASE_URL || '', key = process.env.SUPABASE_ANON_KEY || '';
if (!url || !key) console.warn('UWAGA: brak SUPABASE_URL lub SUPABASE_ANON_KEY');
fs.writeFileSync('public/config.js', 'window.APP_CONFIG=' + JSON.stringify({ SUPABASE_URL: url, SUPABASE_ANON_KEY: key }) + ';\n');
