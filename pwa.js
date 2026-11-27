// LASU Student Portal — PWA registration + install button
(function () {
  // Register the service worker (relative path keeps it working under /lasu-student-portal/)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js").catch(function (e) {
        console.warn("Service worker registration failed:", e);
      });
    });
  }

  // Custom install button (shown only when the browser offers installation)
  let deferredPrompt = null;

  function makeButton() {
    if (document.getElementById("installAppBtn")) return document.getElementById("installAppBtn");
    const btn = document.createElement("button");
    btn.id = "installAppBtn";
    btn.type = "button";
    btn.textContent = "Install App";
    btn.setAttribute("aria-label", "Install LASU Portal app");
    btn.style.cssText =
      "position:fixed;right:16px;bottom:16px;z-index:9999;background:#1a7fd4;color:#fff;" +
      "border:none;padding:12px 18px;border-radius:999px;font-weight:700;font-size:0.9rem;" +
      "box-shadow:0 6px 18px rgba(15,23,36,0.35);cursor:pointer;";
    document.body.appendChild(btn);
    btn.addEventListener("click", async function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      btn.remove();
    });
    return btn;
  }

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredPrompt = e;
    makeButton();
  });

  window.addEventListener("appinstalled", function () {
    const btn = document.getElementById("installAppBtn");
    if (btn) btn.remove();
    deferredPrompt = null;
  });
})();
