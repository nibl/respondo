(function () {
  const consentKey = "respondo-widget-consent-v1";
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

  function hasSessionConsent() {
    try {
      return window.sessionStorage.getItem(consentKey) === "granted";
    } catch (error) {
      console.warn("Respondo could not read session consent from browser storage.", error);
      return false;
    }
  }

  function rememberSessionConsent() {
    try {
      window.sessionStorage.setItem(consentKey, "granted");
    } catch (error) {
      console.warn("Respondo could not save session consent in browser storage.", error);
    }
  }

  function loadFrame() {
    const frame = document.createElement("iframe");
    frame.title = "Respondo direct responses";
    widgetUrl.searchParams.set("consent", "given");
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

    return frame;
  }

  if (script.dataset.respondoConsent === "given" || hasSessionConsent()) {
    script.insertAdjacentElement("afterend", loadFrame());
    return;
  }

  const consent = document.createElement("div");
  consent.className = "respondo-consent";
  consent.setAttribute("role", "region");
  consent.setAttribute("aria-label", "Respondo privacy consent");
  consent.innerHTML = `
    <strong>Load direct responses from Respondo?</strong>
    <p>Allowing this widget sends your IP address and this page URL to GitHub Pages,
    a service operated by Microsoft in the United States.</p>
    <button type="button" data-respondo-consent="session">Allow and load for this browsing session</button>
    <button type="button" data-respondo-consent="once">Allow and load only once</button>
  `;

  const style = document.createElement("style");
  style.textContent = `
    .respondo-consent {
      box-sizing: border-box;
      max-width: 900px;
      margin: 0;
      border: 1px solid #d0d7de;
      border-radius: 8px;
      padding: 14px 16px;
      color: #24292f;
      background: #fff;
      font: 16px/1.5 system-ui, sans-serif;
    }
    .respondo-consent p { margin: 6px 0 12px; }
    .respondo-consent button {
      margin: 0 8px 0 0;
      border: 0;
      border-radius: 6px;
      padding: 9px 14px;
      color: #fff;
      background: #0969da;
      font: inherit;
      cursor: pointer;
    }
  `;
  script.insertAdjacentElement("beforebegin", style);
  script.insertAdjacentElement("afterend", consent);

  consent.querySelector('[data-respondo-consent="session"]').addEventListener("click", () => {
    rememberSessionConsent();
    consent.replaceWith(loadFrame());
  });

  consent.querySelector('[data-respondo-consent="once"]').addEventListener("click", () => {
    consent.replaceWith(loadFrame());
  });
})();
