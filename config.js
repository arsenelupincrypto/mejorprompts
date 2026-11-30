// config.js
window.APP_CONFIG = {
  MODAL_SECONDS: 20,
  PRODUCT_URL: "https://payhip.com/b/S0cUN"
};

(function () {
  function applyGlobalFixes() {
    const productUrl = (window.APP_CONFIG && window.APP_CONFIG.PRODUCT_URL) || "https://payhip.com/b/S0cUN";

    // 1. Sustituir cualquier enlace antiguo de Lemon Squeezy por Payhip
    document.querySelectorAll('a[href*="lemonsqueezy.com"]').forEach((link) => {
      link.href = productUrl;
    });

    // 2. Evitar duplicar o mostrar dentro de /blog/
    if (window.location.pathname.startsWith("/blog") || document.querySelector('a[href="/blog/"], a[href="/blog"]')) {
      return;
    }

    const blogBtn = document.createElement("a");
    blogBtn.href = "/blog/";
    blogBtn.textContent = "Blog";
    blogBtn.setAttribute("aria-label", "Ir al Blog de Prompts IA");
    blogBtn.style.cssText = [
      "display:inline-flex",
      "align-items:center",
      "justify-content:center",
      "padding:6px 12px",
      "font-size:0.82rem",
      "font-weight:700",
      "color:#e2e8f0",
      "background:rgba(15,23,42,0.85)",
      "border:1px solid rgba(56,189,248,0.45)",
      "border-radius:8px",
      "text-decoration:none",
      "white-space:nowrap",
      "flex-shrink:0",
      "z-index:9999",
      "transition:border-color 0.2s,color 0.2s"
    ].join(";");

    blogBtn.addEventListener("mouseenter", () => {
      blogBtn.style.borderColor = "#38bdf8";
      blogBtn.style.color = "#38bdf8";
    });
    blogBtn.addEventListener("mouseleave", () => {
      blogBtn.style.borderColor = "rgba(56,189,248,0.45)";
      blogBtn.style.color = "#e2e8f0";
    });

    const headerTarget = document.querySelector(
      ".bar-actions, .brand-group, header .header-actions, header nav, nav.bar, header > div:last-child, header"
    );

    if (headerTarget) {
      headerTarget.prepend(blogBtn);
    } else {
      // Respaldo si la página no tiene <header> ni .bar
      blogBtn.style.position = "fixed";
      blogBtn.style.top = "12px";
      blogBtn.style.right = "14px";
      document.body.appendChild(blogBtn);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", applyGlobalFixes);
  } else {
    applyGlobalFixes();
  }
})();
