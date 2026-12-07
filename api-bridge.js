(function () {
  "use strict";

  const API_URL = "https://script.google.com/macros/s/AKfycbw3s-QLlQ72C1dNOqghvE_rlRlS3fGh4Q4wl4fvYzhyF7mdGsK_PgJa7Zt6ApH6o1Suog/exec";
  const FRAME_ID = "ghssApiFrame";
  let queue = Promise.resolve();

  function postRequest(method, args) {
    return new Promise(function (resolve, reject) {
      if (!navigator.onLine) {
        reject(new Error("Device is offline. Please reconnect and try again."));
        return;
      }

      const frame = document.getElementById(FRAME_ID);
      if (!frame || !frame.contentWindow) {
        reject(new Error("GHSS API iframe is missing. Refresh the page."));
        return;
      }

      const requestId = "GHSS_" + Date.now() + "_" +
        Math.random().toString(36).slice(2);

      const form = document.createElement("form");
      form.method = "POST";
      form.action = API_URL;
      form.target = FRAME_ID;
      form.acceptCharset = "UTF-8";
      form.style.display = "none";

      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "payload";
      input.value = JSON.stringify({
        id: requestId,
        method: method,
        args: Array.isArray(args) ? args : []
      });

      form.appendChild(input);
      document.body.appendChild(form);

      let finished = false;
      const timeout = window.setTimeout(function () {
        finish(new Error(
          "Google Apps Script response timed out. Check deployment access and URL. " +
          "Offline attendance remains saved on this device."
        ));
      }, 90000);

      function finish(error, result) {
        if (finished) return;
        finished = true;
        window.clearTimeout(timeout);
        window.removeEventListener("message", onMessage);
        if (form.parentNode) form.parentNode.removeChild(form);
        if (error) reject(error);
        else resolve(result);
      }

      function onMessage(event) {
        if (event.source !== frame.contentWindow) return;
        let data = event.data;

        if (typeof data === "string") {
          try { data = JSON.parse(data); } catch (_) { return; }
        }
        if (!data || data.id !== requestId) return;

        if (data.ok === true) finish(null, data.result);
        else finish(new Error(data.error || "Google Apps Script returned an error."));
      }

      window.addEventListener("message", onMessage);
      try {
        form.submit();
      } catch (err) {
        finish(err);
      }
    });
  }

  // Serial queue: multiple dashboard requests are processed one by one.
  function request(method, args) {
    const task = queue.then(function () {
      return postRequest(method, args);
    });
    queue = task.catch(function () {});
    return task;
  }

  // Compatibility layer for the existing google.script.run syntax.
  // Existing Index.html server calls can remain unchanged.
  const runProxy = new Proxy({}, {
    get: function (_target, property) {
      if (property === "withSuccessHandler") {
        return function (callback) {
          const chain = { success: callback || null, failure: null };
          return new Proxy({}, {
            get: function (_t, prop) {
              if (prop === "withSuccessHandler") {
                return function (fn) { chain.success = fn; return this; };
              }
              if (prop === "withFailureHandler") {
                return function (fn) { chain.failure = fn; return this; };
              }
              if (typeof prop === "string" && prop !== "then") {
                return function () {
                  const args = Array.prototype.slice.call(arguments);
                  request(prop, args).then(function (result) {
                    if (typeof chain.success === "function") chain.success(result);
                  }).catch(function (err) {
                    if (typeof chain.failure === "function") chain.failure(err);
                    else console.error("GHSS API:", err);
                  });
                };
              }
            }
          });
        };
      }
      if (property === "withFailureHandler") {
        return function (callback) {
          const chain = { success: null, failure: callback || null };
          return new Proxy({}, {
            get: function (_t, prop) {
              if (prop === "withSuccessHandler") {
                return function (fn) { chain.success = fn; return this; };
              }
              if (prop === "withFailureHandler") {
                return function (fn) { chain.failure = fn; return this; };
              }
              if (typeof prop === "string" && prop !== "then") {
                return function () {
                  request(prop, Array.prototype.slice.call(arguments))
                    .then(function (result) {
                      if (typeof chain.success === "function") chain.success(result);
                    }).catch(function (err) {
                      if (typeof chain.failure === "function") chain.failure(err);
                      else console.error("GHSS API:", err);
                    });
                };
              }
            }
          });
        };
      }
      return function () {
        const args = Array.prototype.slice.call(arguments);
        request(String(property), args).catch(function (err) {
          console.error("GHSS API:", err);
        });
      };
    }
  });

  window.GHSSApi = { request: request };
  window.google = window.google || {};
  window.google.script = window.google.script || {};
  Object.defineProperty(window.google.script, "run", {
    configurable: true,
    get: function () { return runProxy; }
  });
})();
