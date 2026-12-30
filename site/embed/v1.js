(function () {
  const script = document.currentScript;
  if (!script?.src) {
    console.error("Respondo embed must be loaded from a script URL.");
    return;
  }

  const scriptUrl = new URL(script.src);
  if (scriptUrl.protocol !== "https:") {
    console.error("Respondo embed must be served over HTTPS.");
    return;
  }

  const widgetUrl = new URL("../widget/v1.html", scriptUrl);
  widgetUrl.searchParams.set("url", window.location.href);

  const indexUrl = script.dataset.indexUrl;
  if (indexUrl) {
    try {
      const parsedIndexUrl = new URL(indexUrl, scriptUrl);
      if (
        parsedIndexUrl.protocol !== "https:" ||
        parsedIndexUrl.username ||
        parsedIndexUrl.password
      ) {
        throw new TypeError("The index URL must be a credential-free HTTPS URL.");
      }
      widgetUrl.searchParams.set("index", parsedIndexUrl.href);
    } catch (error) {
      console.error(`Respondo embed: ${error.message}`);
      return;
    }
  }

  const frame = document.createElement("iframe");
  frame.title = "Respondo direct responses";
  frame.src = widgetUrl.href;
  frame.loading = "lazy";
  frame.referrerPolicy = "no-referrer";
  frame.style.display = "block";
  frame.style.width = "100%";
  frame.style.height = "120px";
  frame.style.border = "0";
  frame.style.colorScheme = "light";

  window.addEventListener("message", (event) => {
    if (event.source !== frame.contentWindow || event.origin !== widgetUrl.origin) {
      return;
    }
    if (
      event.data?.respondoWidget === "resize" &&
      Number.isFinite(event.data.height)
    ) {
      frame.style.height = `${Math.max(80, Math.min(event.data.height, 1200))}px`;
    }
  });

  script.insertAdjacentElement("afterend", frame);
})();
