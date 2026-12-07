(function () {
  "use strict";

  let busy = false;

  function request(url, method, args) {
    return new Promise(function (resolve, reject) {

      if (!navigator.onLine) {
        reject(new Error("Device is offline."));
        return;
      }

      if (busy) {
        reject(new Error("Another request is already running."));
        return;
      }

      const frame = document.getElementById("ghssApiFrame");

      if (!frame) {
        reject(new Error("API iframe not found in index.html."));
        return;
      }

      // Ensure the form has a valid iframe target.
      if (!frame.name) {
        frame.name = "ghssApiFrame";
      }

      busy = true;

      const requestId =
        "GHSS_" +
        Date.now() +
        "_" +
        Math.random().toString(36).substring(2, 15);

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
        method: method,
        args: Array.isArray(args) ? args : []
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

        if (timer !== null) {
          clearTimeout(timer);
        }

        if (form.parentNode) {
          form.parentNode.removeChild(form);
        }
      }

      function onMessage(event) {
        let data = event.data;

        // Some wrappers may pass message data as a JSON string.
        if (typeof data === "string") {
          try {
            data = JSON.parse(data);
          } catch (error) {
            return;
          }
        }

        if (!data || typeof data !== "object") {
          return;
        }

        // Match only this exact request.
        if (data.id !== requestId) {
          return;
        }

        cleanup();

        if (data.ok === true) {
          resolve(data.result);
        } else {
          reject(
            new Error(
              data.error || "Google Apps Script returned an error."
            )
          );
        }
      }

      window.addEventListener("message", onMessage);

      timer = setTimeout(function () {
        cleanup();

        reject(
          new Error(
            "No response received from Google Apps Script. " +
            "Check the Web App deployment, URL and Apps Script Executions. " +
            "Pending offline attendance is still محفوظ on this device."
          )
        );
      }, 60000);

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
