(function () {
  "use strict";

  // Published Google Apps Script Web App URL.
  // If the Apps Script deployment is changed, update this URL.
  const API_URL = "https://script.google.com/macros/s/AKfycbw3s-QLlQ72C1dNOqghvE_rlRlS3fGh4Q4wl4fvYzhyF7mdGsK_PgJa7Zt6ApH6o1Suog/exec";
  const REQUEST_TIMEOUT_MS = 90000;

  function request(url, method, args) {
    return new Promise(function (resolve, reject) {
      if (!navigator.onLine) {
        reject(new Error("Device is offline. Pending offline attendance remains on this device."));
        return;
      }
      if (!url || !method) {
        reject(new Error("API URL or method is missing."));
        return;
      }

      const requestId = "GHSS_" + Date.now() + "_" + Math.random().toString(36).slice(2);
      const frame = document.createElement("iframe");
      frame.name = "ghssApiFrame_" + requestId;
      frame.id = frame.name;
      frame.style.display = "none";
      frame.setAttribute("aria-hidden", "true");

      const form = document.createElement("form");
      form.method = "POST";
      form.action = url;
      form.target = frame.name;
      form.acceptCharset = "UTF-8";
      form.style.display = "none";

      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "payload";
      input.value = JSON.stringify({
        id: requestId,
        method: String(method),
        args: Array.isArray(args) ? args : []
      });
      form.appendChild(input);

      let finished = false;
      let timer = null;

      function cleanup() {
        if (finished) return;
        finished = true;
        window.removeEventListener("message", onMessage);
        if (timer !== null) clearTimeout(timer);
        if (form.parentNode) form.parentNode.removeChild(form);
        if (frame.parentNode) frame.parentNode.removeChild(frame);
      }

      function onMessage(event) {
        // Accept replies only from the iframe created for this request.
        if (event.source !== frame.contentWindow) return;
        let data = event.data;
        if (typeof data === "string") {
          try { data = JSON.parse(data); } catch (_) { return; }
        }
        if (!data || typeof data !== "object" || data.id !== requestId) return;

        cleanup();
        if (data.ok === true) resolve(data.result);
        else reject(new Error(data.error || "Google Apps Script returned an error."));
      }

      window.addEventListener("message", onMessage);
      timer = setTimeout(function () {
        cleanup();
        reject(new Error(
          "Server response timed out. Check the Apps Script deployment and Executions. " +
          "Pending offline attendance remains on this device."
        ));
      }, REQUEST_TIMEOUT_MS);

      document.body.appendChild(frame);
      document.body.appendChild(form);
      try {
        form.submit();
      } catch (error) {
        cleanup();
        reject(error);
      }
    });
  }

  window.GHSSApi = { request: request, url: API_URL };

  // Compatibility layer: existing Index.html uses google.script.run.
  // Keep the current dashboard code intact while routing every server call
  // through the GitHub Pages iframe API bridge.
  function makeRunner(successHandler, failureHandler, userObject) {
    return new Proxy({}, {
      get: function (_target, property) {
        if (property === "withSuccessHandler") {
          return function (handler) { return makeRunner(handler, failureHandler, userObject); };
        }
        if (property === "withFailureHandler") {
          return function (handler) { return makeRunner(successHandler, handler, userObject); };
        }
        if (property === "withUserObject") {
          return function (value) { return makeRunner(successHandler, failureHandler, value); };
        }
        if (property === "then") return undefined;
        if (typeof property !== "string") return undefined;

        return function () {
          const args = Array.prototype.slice.call(arguments);
          request(API_URL, property, args).then(function (result) {
            if (typeof successHandler === "function") successHandler(result, userObject);
          }).catch(function (error) {
            if (typeof failureHandler === "function") failureHandler(error, userObject);
            else console.error("GHSS API error:", property, error);
          });
        };
      }
    });
  }

  window.google = window.google || {};
  window.google.script = window.google.script || {};
  Object.defineProperty(window.google.script, "run", {
    configurable: true,
    get: function () { return makeRunner(null, null, null); }
  });
})();
