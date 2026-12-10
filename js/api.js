/* ==========================================================
   StudyFlow — Open REST API Client (No Authentication Required)
   ========================================================== */
(function () {
  function getApiBase() {
    return (window.STUDYFLOW_CONFIG && window.STUDYFLOW_CONFIG.API_BASE_URL) || " https://smart-student-planner-1-b585.onrender.com/api";
  }

  function getServerOrigin() {
    return getApiBase().replace(/\/api\/?$/, "");
  }

  async function request(path, options = {}) {
    const isFormData = options.body instanceof FormData;

    const headers = {
      ...(options.headers || {})
    };
    if (!isFormData && !headers["Content-Type"]) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${getApiBase()}${path}`, {
      ...options,
      headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      const err = new Error(data.message || `Request failed (${response.status})`);
      err.status = response.status;
      throw err;
    }

    return data;
  }

  window.StudyFlowAPI = {
    getApiBase,
    getServerOrigin,
    get: (path) => request(path, { method: "GET" }),
    post: (path, body) =>
      request(path, {
        method: "POST",
        body: body instanceof FormData ? body : JSON.stringify(body)
      }),
    put: (path, body) =>
      request(path, {
        method: "PUT",
        body: JSON.stringify(body)
      }),
    del: (path) => request(path, { method: "DELETE" })
  };
})();
