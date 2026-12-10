const { createClient } = require("@supabase/supabase-js");
const env = require("./env");

let supabaseClient = null;

if (env.isSupabaseConfigured()) {
  supabaseClient = createClient(env.supabaseUrl, env.supabaseKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  });
}

function getSupabase() {
  if (!supabaseClient) {
    const err = new Error(
      "Supabase is not configured. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env."
    );
    err.status = 503;
    throw err;
  }
  return supabaseClient;
}

module.exports = {
  supabase: supabaseClient,
  getSupabase
};
