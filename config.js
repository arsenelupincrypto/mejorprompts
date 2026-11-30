// config.js
window.APP_CONFIG = {
  MODAL_SECONDS: 20,
  PRODUCT_URL: "https://payhip.com/b/S0cUN"
};

document.addEventListener("DOMContentLoaded", () => {
  // 1. Sustituye cualquier enlace antiguo de Lemon Squeezy por Payhip
  document.querySelectorAll('a[href*="lemonsqueezy.com"]').forEach(link => {
    link.href = window.APP_CONFIG.PRODUCT_URL;
  });

  // 2. Añade el botón Blog arriba (compatible con .bar-actions, .brand-group y header)
  if (window.location.pathname.startsWith("/blog") || document.querySelector('a[href*="/blog"]')) return;

  const targetContainer = document.querySelector(".bar-actions, .brand-group, header .header-actions, header nav, header > div:last-child, header");
  if (!targetContainer) return;

  const blogBtn = document.createElement("a");
  blogBtn.href = "/blog/";
  blogBtn.textContent = "Blog";
  blogBtn.setAttribute("aria-label", "Ir al Blog de Prompts IA");
  blogBtn.style.cssText = "display:inline-flex;align-items:center;padding:6px 12px;font-size:0.82rem;font-weight:700;color:#e2e8f0;background:rgba(15,23,42,0.8);border:1px solid rgba(56,189,248,0.4);border-radius:8px;text-decoration:none;white-space:nowrap;flex-shrink:0;transition:border-color 0.2s,color 0.2s;";

  blogBtn.addEventListener("mouseenter", () => {
    blogBtn.style.borderColor = "#38bdf8";
    blogBtn.style.color = "#38bdf8";
  });
  blogBtn.addEventListener("mouseleave", () => {
    blogBtn.style.borderColor = "rgba(56,189,248,0.4)";
    blogBtn.style.color = "#e2e8f0";
  });

  targetContainer.prepend(blogBtn);
});
