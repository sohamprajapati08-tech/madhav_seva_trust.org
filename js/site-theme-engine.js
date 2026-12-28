/**
 * Madhav Seva Trust — Live Zero-Code UI & Theme Engine
 * Lets the owner customize the ENTIRE website UI (colors, fonts, radius,
 * buttons, header, spacing, visibility toggles, presets, custom CSS) from
 * /admin WITHOUT editing code or redeploying Netlify.
 */
(() => {
  "use strict";

  const STYLE_TAG_ID = "mst-dynamic-ui-theme";
  const THEME_KEY = "global.ui_theme_json";

  const DEFAULTS = {
    preset: "royal-gold",
    ink: "#172321",
    cream: "#f7f3ea",
    paper: "#fffdf8",
    gold: "#d39b43",
    goldLight: "#efd5a5",
    orange: "#c96032",
    muted: "#66716d",
    footerBg: "#101918",
    bodyBgGradient: "linear-gradient(135deg,#e8e6de 0%,#f7f3ea 45%,#dfe8e2 100%)",
    headingFont: "Playfair Display",
    bodyFont: "Noto Sans Gujarati",
    baseFontSize: 16,
    containerWidth: 1180,
    sectionPadding: 108,
    cardRadius: 24,
    buttonStyle: "pill",       // pill | rounded | square
    headerStyle: "glass",      // glass | solid | flat
    cardShadow: "soft",        // none | soft | strong
    showAnnouncement: true,
    showMarquee: true,
    showWhatsapp: true,
    showPopup: true,
    showLoader: true,
    showFooterCredit: true,
    enableAnimations: true,
    customCss: "",
  };

  function safeHex(val, fallback) {
    return typeof val === "string" && /^#[0-9a-fA-F]{3,8}$/.test(val.trim()) ? val.trim() : fallback;
  }

  function safeFont(val, fallback) {
    return typeof val === "string" && /^[A-Za-z0-9\s\-]{2,40}$/.test(val.trim()) ? val.trim() : fallback;
  }

  function buttonRadius(style) {
    if (style === "square") return "4px";
    if (style === "rounded") return "12px";
    return "999px";
  }

  function cardShadowCss(level) {
    if (level === "none") return "none";
    if (level === "strong") return "0 24px 64px rgba(12,21,19,.24)";
    return "0 18px 50px rgba(20,35,31,.08)";
  }

  function headerCss(style, cream, ink) {
    if (style === "solid") {
      return `.site-header .nav-wrap,.site-header.scrolled .nav-wrap{background:${ink}!important;border-color:rgba(255,255,255,.15)!important;color:#fff!important;backdrop-filter:none!important}`;
    }
    if (style === "flat") {
      return `.site-header .nav-wrap,.site-header.scrolled .nav-wrap{background:${cream}!important;border:1px solid var(--line)!important;color:${ink}!important;box-shadow:none!important;backdrop-filter:none!important}.site-header:not(.scrolled) .brand small,.site-header:not(.scrolled) .nav-links>a:not(.btn){color:${ink}!important}`;
    }
    return ""; // default glass style from styles.css
  }

  function sanitizeCustomCss(css) {
    if (typeof css !== "string") return "";
    // Prevent closing the style tag or injecting script URLs
    return css.replace(/<\/style/gi, "").replace(/javascript:/gi, "").slice(0, 12000);
  }

  function ensureGoogleFont(fontName) {
    const standard = new Set(["Noto Sans Gujarati", "Playfair Display", "DM Sans", "serif", "sans-serif", "system-ui"]);
    if (!fontName || standard.has(fontName)) return;
    const id = `mst-font-${fontName.toLowerCase().replace(/[^a-z0-9]/g, "-")}`;
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(fontName)}:wght@400;500;600;700&display=swap`;
    document.head.appendChild(link);
  }

  function applyTheme(rawConfig) {
    const cfg = { ...DEFAULTS, ...(rawConfig && typeof rawConfig === "object" ? rawConfig : {}) };
    const ink = safeHex(cfg.ink, DEFAULTS.ink);
    const cream = safeHex(cfg.cream, DEFAULTS.cream);
    const paper = safeHex(cfg.paper, DEFAULTS.paper);
    const gold = safeHex(cfg.gold, DEFAULTS.gold);
    const goldLight = safeHex(cfg.goldLight, DEFAULTS.goldLight);
    const orange = safeHex(cfg.orange, DEFAULTS.orange);
    const muted = safeHex(cfg.muted, DEFAULTS.muted);
    const footerBg = safeHex(cfg.footerBg, DEFAULTS.footerBg);
    const hFont = safeFont(cfg.headingFont, DEFAULTS.headingFont);
    const bFont = safeFont(cfg.bodyFont, DEFAULTS.bodyFont);
    const baseSize = Math.min(20, Math.max(13, Number(cfg.baseFontSize) || 16));
    const width = Math.min(1440, Math.max(980, Number(cfg.containerWidth) || 1180));
    const padding = Math.min(160, Math.max(40, Number(cfg.sectionPadding) || 108));
    const radius = Math.min(36, Math.max(0, Number(cfg.cardRadius) ?? 24));
    const btnRad = buttonRadius(cfg.buttonStyle);
    const shadow = cardShadowCss(cfg.cardShadow);

    ensureGoogleFont(hFont);
    ensureGoogleFont(bFont);

    const hiddenSelectors = [];
    if (cfg.showAnnouncement === false) hiddenSelectors.push(".announcement-bar");
    if (cfg.showMarquee === false) hiddenSelectors.push(".marquee");
    if (cfg.showWhatsapp === false) hiddenSelectors.push(".whatsapp");
    if (cfg.showPopup === false) hiddenSelectors.push(".event-popup");
    if (cfg.showLoader === false) hiddenSelectors.push(".page-loader");
    if (cfg.showFooterCredit === false) hiddenSelectors.push(".footer-credit");

    const css = `
:root{
  --ink:${ink};
  --cream:${cream};
  --paper:${paper};
  --gold:${gold};
  --gold-light:${goldLight};
  --orange:${orange};
  --muted:${muted};
  --serif:"${hFont}","Noto Serif Gujarati",serif;
  --gu:"${bFont}","Noto Sans Gujarati",sans-serif;
}
html{font-size:${baseSize}px;}
body{background:${cfg.bodyBgGradient || cream}!important;color:${ink}!important;}
.container{width:min(${width}px,calc(100% - 48px))!important;}
.section{padding:${padding}px 0!important;}
.btn,button,.amount-options button,.filter-buttons button{border-radius:${btnRad}!important;}
.feature-card,.value-card,.process-card,.glass-card,.contact-form,.donation-form,.intro-quote,.impact-pills div,.gallery-item,.service-row,.faq-list details,.profile-under-card{
  border-radius:${radius}px!important;
  box-shadow:${shadow}!important;
}
.site-footer{background:${footerBg}!important;}
${headerCss(cfg.headerStyle, cream, ink)}
${hiddenSelectors.length ? `${hiddenSelectors.join(",")}{display:none!important;}` : ""}
${cfg.enableAnimations === false ? `*,*::before,*::after{animation-duration:0.001ms!important;transition-duration:0.001ms!important;}.reveal{opacity:1!important;transform:none!important;}` : ""}
${sanitizeCustomCss(cfg.customCss)}
`;

    let styleEl = document.getElementById(STYLE_TAG_ID);
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = STYLE_TAG_ID;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = css;
  }

  // Listen for instant zero-reload live preview updates from /admin
  window.addEventListener("message", (event) => {
    if (event.origin !== window.location.origin) return;
    if (event.data && event.data.type === "MST_PREVIEW_THEME") {
      applyTheme(event.data.config);
    }
    if (event.data && event.data.type === "MST_BUILDER_MODE") {
      if (event.data.enabled) enableVisualBuilder();
      else disableVisualBuilder();
    }
    if (event.data && event.data.type === "MST_BUILDER_APPLY_STYLE") {
      applySelectedElementStyle(event.data.styles || {});
    }
    if (event.data && event.data.type === "MST_BUILDER_ACTION") {
      handleBuilderAction(event.data.action, event.data.payload);
    }
  });

  // =========================================================================
  // VISUAL PAGE BUILDER BRIDGE (Elementor / Webflow style)
  // Activates ONLY when /admin sends MST_BUILDER_MODE = true.
  // =========================================================================
  let builderActive = false;
  let selectedEl = null;
  let hoveredEl = null;
  let builderStyleEl = null;

  const EDITABLE_SELECTOR = "h1,h2,h3,h4,p,a.btn,button.btn,.eyebrow,span[data-cms-key],img,section,article.feature-card,article.value-card,article.process-card,article.glass-card";

  function sendToAdmin(msg) {
    if (window.parent && window.parent !== window) {
      window.parent.postMessage(msg, window.location.origin);
    }
  }

  function rgbToHex(rgb) {
    if (!rgb || rgb === "transparent") return "";
    const m = rgb.match(/\d+/g);
    if (!m || m.length < 3) return "";
    return "#" + m.slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("");
  }

  function getElementPayload(el) {
    if (!el) return null;
    const cs = window.getComputedStyle(el);
    return {
      tag: el.tagName.toLowerCase(),
      cmsKey: el.dataset.cmsKey || "",
      cmsHref: el.dataset.cmsHref || "",
      text: el.tagName === "IMG" ? (el.alt || "") : (el.textContent || "").trim(),
      src: el.tagName === "IMG" ? el.getAttribute("src") || "" : "",
      href: el.tagName === "A" ? el.getAttribute("href") || "" : "",
      isSection: el.tagName === "SECTION" || el.closest("section") === el,
      hidden: el.style.display === "none",
      styles: {
        color: rgbToHex(cs.color) || "#172321",
        backgroundColor: rgbToHex(cs.backgroundColor) || "",
        fontSize: parseInt(cs.fontSize, 10) || 16,
        padding: parseInt(cs.paddingTop, 10) || 0,
        borderRadius: parseInt(cs.borderRadius, 10) || 0,
        textAlign: cs.textAlign || "left",
        fontWeight: cs.fontWeight || "400",
      },
    };
  }

  function selectElement(el) {
    if (selectedEl) {
      selectedEl.classList.remove("mst-vb-selected");
      selectedEl.removeAttribute("contenteditable");
    }
    selectedEl = el;
    if (!selectedEl) return;
    selectedEl.classList.add("mst-vb-selected");
    selectedEl.setAttribute("data-mst-tag", selectedEl.tagName.toLowerCase());

    // Direct inline editing on text elements!
    if (!["IMG", "SECTION", "VIDEO"].includes(selectedEl.tagName)) {
      selectedEl.setAttribute("contenteditable", "true");
    }
    sendToAdmin({ type: "MST_BUILDER_SELECTED", payload: getElementPayload(selectedEl) });
  }

  function onBuilderOver(e) {
    if (!builderActive) return;
    const target = e.target.closest(EDITABLE_SELECTOR);
    if (!target || target === selectedEl) return;
    if (hoveredEl && hoveredEl !== selectedEl) hoveredEl.classList.remove("mst-vb-hover");
    hoveredEl = target;
    hoveredEl.classList.add("mst-vb-hover");
  }

  function onBuilderOut(e) {
    if (!builderActive) return;
    const target = e.target.closest(EDITABLE_SELECTOR);
    if (target) target.classList.remove("mst-vb-hover");
  }

  function onBuilderClick(e) {
    if (!builderActive) return;
    const target = e.target.closest(EDITABLE_SELECTOR);
    if (!target) return;
    // Prevent navigating away when clicking links/buttons in builder mode
    if (e.target.closest("a, button")) e.preventDefault();
    e.stopPropagation();
    selectElement(target);
  }

  function onBuilderInput() {
    if (!builderActive || !selectedEl) return;
    sendToAdmin({
      type: "MST_BUILDER_TEXT_CHANGED",
      cmsKey: selectedEl.dataset.cmsKey || "",
      text: selectedEl.textContent || "",
    });
  }

  function enableVisualBuilder() {
    if (builderActive) return;
    builderActive = true;
    document.body.classList.add("mst-vb-active");
    if (!builderStyleEl) {
      builderStyleEl = document.createElement("style");
      builderStyleEl.id = "mst-vb-styles";
      builderStyleEl.textContent = `
        body.mst-vb-active * { cursor: pointer; }
        .mst-vb-hover { outline: 2px dashed #1a73e8 !important; outline-offset: 2px; }
        .mst-vb-selected { outline: 2.5px solid #1a73e8 !important; outline-offset: 3px; position: relative; }
        .mst-vb-selected[contenteditable="true"] { cursor: text !important; }
        .mst-vb-selected::before {
          content: attr(data-mst-tag);
          position: absolute; top: -20px; left: 0;
          background: #1a73e8; color: #fff; font: 700 10px/1 "DM Sans", sans-serif;
          padding: 3px 6px; border-radius: 4px 4px 0 0; text-transform: uppercase; z-index: 9999; pointer-events: none;
        }
        .reveal { opacity: 1 !important; transform: none !important; }
      `;
      document.head.appendChild(builderStyleEl);
    }
    // Make sections draggable for reordering
    document.querySelectorAll("main > section").forEach((sec) => {
      sec.setAttribute("draggable", "true");
      sec.addEventListener("dragstart", onSecDragStart);
      sec.addEventListener("dragover", onSecDragOver);
      sec.addEventListener("drop", onSecDrop);
    });
    document.addEventListener("mouseover", onBuilderOver, true);
    document.addEventListener("mouseout", onBuilderOut, true);
    document.addEventListener("click", onBuilderClick, true);
    document.addEventListener("input", onBuilderInput, true);
    sendToAdmin({ type: "MST_BUILDER_READY" });
  }

  let dragSrcSection = null;
  function onSecDragStart(e) {
    if (!builderActive) return;
    dragSrcSection = e.currentTarget;
    e.dataTransfer.effectAllowed = "move";
  }
  function onSecDragOver(e) {
    if (!builderActive || !dragSrcSection) return;
    e.preventDefault();
  }
  function onSecDrop(e) {
    if (!builderActive || !dragSrcSection || dragSrcSection === e.currentTarget) return;
    e.preventDefault();
    const target = e.currentTarget;
    const parent = target.parentNode;
    const rect = target.getBoundingClientRect();
    const insertBefore = e.clientY < rect.top + rect.height / 2;
    parent.insertBefore(dragSrcSection, insertBefore ? target : target.nextSibling);
    sendToAdmin({ type: "MST_BUILDER_DIRTY", reason: "Reordered section via drag-and-drop" });
  }

  function disableVisualBuilder() {
    builderActive = false;
    document.body.classList.remove("mst-vb-active");
    if (selectedEl) {
      selectedEl.classList.remove("mst-vb-selected");
      selectedEl.removeAttribute("contenteditable");
      selectedEl = null;
    }
    if (hoveredEl) { hoveredEl.classList.remove("mst-vb-hover"); hoveredEl = null; }
    document.removeEventListener("mouseover", onBuilderOver, true);
    document.removeEventListener("mouseout", onBuilderOut, true);
    document.removeEventListener("click", onBuilderClick, true);
    document.removeEventListener("input", onBuilderInput, true);
  }

  function applySelectedElementStyle(s) {
    if (!selectedEl) return;
    if (s.text !== undefined) {
      if (selectedEl.tagName === "IMG") selectedEl.alt = s.text;
      else selectedEl.textContent = s.text;
    }
    if (s.src !== undefined && selectedEl.tagName === "IMG") selectedEl.src = s.src;
    if (s.href !== undefined && selectedEl.tagName === "A") selectedEl.setAttribute("href", s.href);
    if (s.color) selectedEl.style.color = s.color;
    if (s.backgroundColor) selectedEl.style.backgroundColor = s.backgroundColor;
    if (s.fontSize !== undefined) selectedEl.style.fontSize = `${s.fontSize}px`;
    if (s.padding !== undefined) selectedEl.style.padding = `${s.padding}px`;
    if (s.borderRadius !== undefined) selectedEl.style.borderRadius = `${s.borderRadius}px`;
    if (s.textAlign) selectedEl.style.textAlign = s.textAlign;
    if (s.fontWeight) selectedEl.style.fontWeight = s.fontWeight;
    sendToAdmin({ type: "MST_BUILDER_DIRTY", reason: "Updated element style" });
  }

  function handleBuilderAction(action, payload) {
    if (action === "insert-widget") {
      const container = selectedEl?.closest("section") || document.querySelector("main") || document.body;
      let node;
      if (payload === "heading") { node = document.createElement("h2"); node.textContent = "નવું શીર્ષક (Click to edit)"; node.style.cssText = "text-align:center;margin:24px 0;"; }
      else if (payload === "paragraph") { node = document.createElement("p"); node.textContent = "અહીં તમારું લખાણ લખો (Click directly to edit)"; node.style.cssText = "max-width:720px;margin:12px auto;text-align:center;"; }
      else if (payload === "button") { node = document.createElement("a"); node.className = "btn btn-primary"; node.href = "#"; node.textContent = "નવું બટન →"; node.style.cssText = "display:inline-flex;margin:16px auto;"; }
      else if (payload === "image") { node = document.createElement("img"); node.src = "assets/pdf-image-2.jpg"; node.alt = "New image"; node.style.cssText = "max-width:600px;width:100%;border-radius:16px;margin:16px auto;display:block;"; }
      else if (payload === "spacer") { node = document.createElement("div"); node.style.height = "48px"; }
      else if (payload === "divider") { node = document.createElement("hr"); node.style.cssText = "border:0;border-top:1px solid rgba(0,0,0,.15);margin:28px auto;max-width:800px;"; }
      else if (payload === "card") {
        node = document.createElement("div");
        node.className = "glass-card";
        node.style.cssText = "max-width:480px;margin:20px auto;padding:24px;text-align:center;";
        node.innerHTML = "<h3>નવું કાર્ડ શીર્ષક</h3><p>અહીં વિગત લખો.</p>";
      }
      if (node) {
        container.appendChild(node);
        selectElement(node);
        node.scrollIntoView({ behavior: "smooth", block: "center" });
        sendToAdmin({ type: "MST_BUILDER_DIRTY", reason: `Added ${payload} widget` });
      }
      return;
    }

    if (!selectedEl) return;
    if (action === "move-up" || action === "move-down") {
      const sec = selectedEl.closest("main > section") || selectedEl;
      const parent = sec.parentNode;
      if (!parent) return;
      if (action === "move-up" && sec.previousElementSibling) parent.insertBefore(sec, sec.previousElementSibling);
      if (action === "move-down" && sec.nextElementSibling) parent.insertBefore(sec.nextElementSibling, sec);
      sec.scrollIntoView({ behavior: "smooth", block: "center" });
      sendToAdmin({ type: "MST_BUILDER_DIRTY", reason: "Moved element" });
    } else if (action === "duplicate") {
      const clone = selectedEl.cloneNode(true);
      clone.classList.remove("mst-vb-selected", "mst-vb-hover");
      selectedEl.after(clone);
      selectElement(clone);
      sendToAdmin({ type: "MST_BUILDER_DIRTY", reason: "Duplicated element" });
    } else if (action === "toggle-hide") {
      const isHidden = selectedEl.style.display === "none";
      selectedEl.style.display = isHidden ? "" : "none";
      sendToAdmin({ type: "MST_BUILDER_DIRTY", reason: "Toggled visibility" });
    } else if (action === "delete") {
      const toRemove = selectedEl;
      selectedEl = null;
      toRemove.remove();
      sendToAdmin({ type: "MST_BUILDER_DIRTY", reason: "Deleted element" });
    } else if (action === "export-html") {
      // Send clean HTML of <main> without builder classes
      const mainClone = document.querySelector("main")?.cloneNode(true);
      if (mainClone) {
        mainClone.querySelectorAll(".mst-vb-selected,.mst-vb-hover").forEach((n) => {
          n.classList.remove("mst-vb-selected", "mst-vb-hover");
          n.removeAttribute("contenteditable");
          n.removeAttribute("data-mst-tag");
        });
        sendToAdmin({ type: "MST_BUILDER_EXPORT_HTML", html: mainClone.innerHTML });
      }
    }
  }

  // Load published theme from live CMS API
  function loadPublishedTheme() {
    fetch("/api/site-cms", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!data || !Array.isArray(data.content)) return;
        const row = data.content.find((r) => `${r.page}.${r.content_key}` === THEME_KEY && r.active);
        if (row && row.value) {
          try {
            applyTheme(JSON.parse(row.value));
          } catch {
            /* ignore malformed JSON */
          }
        }
      })
      .catch(() => {
        /* silently keep default styles.css */
      });
  }

  window.MadhavSiteTheme = { apply: applyTheme, DEFAULTS, THEME_KEY };
  loadPublishedTheme();
})();
