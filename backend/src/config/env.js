const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

function isPlaceholder(val) {
  if (!val) return true;
  const lower = String(val).trim().toLowerCase();
  return (
    !lower ||
    lower.includes("your-project-id") ||
    lower.includes("your-supabase") ||
    lower.includes("your-gemini")
  );
}

const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || "development",
  frontendOrigins: (process.env.FRONTEND_ORIGIN || "http://localhost:5000,http://127.0.0.1:5500,https://harinisrisasi57-collab.github.io")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean),
  supabaseUrl: process.env.SUPABASE_URL || "",
  supabaseKey: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY || "",
  supabaseBucket: process.env.SUPABASE_STORAGE_BUCKET || "study-materials",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  geminiEmbeddingModel: process.env.GEMINI_EMBEDDING_MODEL || "text-embedding-004",
  isSupabaseConfigured() {
    return !isPlaceholder(this.supabaseUrl) && !isPlaceholder(this.supabaseKey);
  },
  isGeminiConfigured() {
    return !isPlaceholder(this.geminiApiKey);
  }
};

module.exports = env;
