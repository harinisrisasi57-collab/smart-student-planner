/* ==========================================================
   StudyFlow — Environment & API Configuration
   Update PRODUCTION_API_URL after deploying the backend to Render.
   ========================================================== */
(function () {
  const PRODUCTION_API_URL = "https://your-studyflow-backend.onrender.com/api";
  const LOCAL_API_URL = "http://localhost:5000/api";

  const isLocalHost =
    window.location.protocol === "file:" ||
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  const isRenderHost = window.location.hostname.endsWith(".onrender.com");
  const override = localStorage.getItem("studyflow_api_url_override");

  let apiBaseUrl = PRODUCTION_API_URL;
  if (override) {
    apiBaseUrl = override;
  } else if (isRenderHost) {
    apiBaseUrl = `${window.location.origin}/api`;
  } else if (isLocalHost) {
    apiBaseUrl =
      window.location.port === "5000" ? `${window.location.origin}/api` : LOCAL_API_URL;
  }

  window.STUDYFLOW_CONFIG = {
    API_BASE_URL: apiBaseUrl,
    LOCAL_API_URL,
    PRODUCTION_API_URL
  };
})();
