(function () {
  "use strict";
  let busy = false;

  function request(url, method, args) {
    return new Promise((resolve, reject) => {
      if (!navigator.onLine) return reject(new Error("Device is offline."));
      if (busy) return reject(new Error("Another request is already running."));
      const frame = document.getElementById("ghssApiFrame");
      if (!frame) return reject(new Error("API response iframe is missing."));

      busy = true;
      const id = "ghss-" + Date.now() + "-" + Math.random().toString(36).slice(2);
      const form = document.createElement("form");
      form.method = "POST";
      form.action = url;
      form.target = frame.name;
      form.style.display = "none";

      const input = document.createElement("input");
      input.type = "hidden";
      input.name = "payload";
      input.value = JSON.stringify({ id, method, args });
      form.appendChild(input);
      document.body.appendChild(form);

      let finished = false;
      const cleanup = () => {
        if (finished) return;
        finished = true;
        busy = false;
        window.removeEventListener("message", onMessage);
        form.remove();
        clearTimeout(timer);
      };
      const onMessage = event => {
        if (event.source !== frame.contentWindow || !event.data || event.data.id !== id) return;
        cleanup();
        if (event.data.ok) resolve(event.data.result);
        else reject(new Error(event.data.error || "Apps Script request failed."));
      };
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("Server response timed out. Pending offline attendance remains on this device."));
      }, 35000);

      window.addEventListener("message", onMessage);
      try { form.submit(); }
      catch (error) { cleanup(); reject(error); }
    });
  }

  window.GHSSApi = { request };
})();