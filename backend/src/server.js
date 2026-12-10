const env = require("./config/env");
const createApp = require("./app");

const app = createApp();

app.listen(env.port, () => {
  console.log(`StudyFlow backend running on http://localhost:${env.port}`);
  console.log(`Supabase configured: ${env.isSupabaseConfigured()}`);
  console.log(`Gemini AI configured: ${env.isGeminiConfigured()}`);
});
