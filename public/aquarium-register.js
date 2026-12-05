(() => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/aquarium-sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => registration.active?.postMessage("refresh-offline-page"))
      .catch(() => {});
  }
})();
