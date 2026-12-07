
(function () {
  "use strict";

  let busy = false;

  function request(url, method, args) {
    return new Promise((resolve, reject) => {
      if (!navigator.onLine) {
        reject(new Error("Device is offline."));
        return;
      }

      if (busy) {
        reject(new Error("Another request is already running. Please wait."));
        return;
      }

      const frame = document.getElementById("ghssApiFrame");

      if (!frame) {
        reject(new Error("API response iframe is missing."));
        return;
      }

      busy = true;

      const id = "ghss-" + Date.now() + "-" +
        Math.random().toString(36).slice(2);

      const form = document.createElement("form");
      form.method = "POST";
      form.action = url;
      form.target = frame.name;
      form.style.display = "none";

      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "payload";
      input.value = JSON.stringify({
        id: id,
        method: method,
        args: args || []
      });

      form.appendChild(input);
      document.body.appendChild(form);

      let finished = false;
      let timer = null;

      function cleanup() {
        if (finished) return;

        finished = true;
        busy = false;

        window.removeEventListener("message", onMessage);

        if (timer) clearTimeout(timer);

        if (form.parentNode) {
          form.parentNode.removeChild(form);
        }
      }

      function onMessage(event) {
        const data = event.data;

        // Apps Script HtmlService may send the message
        // through an internal iframe. Therefore, validate
        // the unique request ID instead of event.source.
        if (!data || typeof data !== "object") return;
        if (data.id !== id) return;

        cleanup();

        if (data.ok === true) {
          resolve(data.result);
        } else {
          reject(new Error(
            data.error || "Apps Script request failed."
          ));
        }
      }

      window.addEventListener("message", onMessage);

      timer = setTimeout(() => {
        cleanup();

        reject(new Error(
          "Server response timed out after 90 seconds. " +
          "Please check internet and try again. " +
          "Pending offline attendance remains محفوظ on this device."
        ));
      }, 90000);

      try {
        form.submit();
      } catch (error) {
        cleanup();
        reject(error);
      }
    });
  }

  window.GHSSApi = {
    request: request
  };

})();
