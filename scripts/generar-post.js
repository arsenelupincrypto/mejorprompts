const fs = require('fs');
const path = require('path');

const BLOG_DIR = path.join(__dirname, '../blog');
const SITEMAP_PATH = path.join(__dirname, '../sitemap.xml');
const INDEX_BLOG_PATH = path.join(BLOG_DIR, 'index.html');

// Temas rotativos de alto valor SEO para mejorprompts.es
const TEMAS = [
  "Cómo estructurar prompts profesionales con la fórmula Rol + Contexto + Tarea + Formato",
  "Prompts avanzados para automatizar correos electrónicos y atención al cliente sin sonar a robot",
  "Cómo usar ChatGPT, DeepSeek y Claude para estudiar oposiciones y resumir temarios largos",
  "Los mejores prompts para crear currículums y cartas de presentación que pasan filtros ATS",
  "Ingeniería de prompts para programar webs ligeras en HTML, CSS y JavaScript sin errores",
  "Cómo redactar prompts de copywriting y ventas para páginas de aterrizaje y redes sociales",
  "Prompts prácticos para organizar ideas de negocio y validar proyectos digitales desde cero",
  "Diferencias reales entre ChatGPT, Claude, Gemini y DeepSeek: qué prompt usar en cada IA",
  "Cómo evitar alucinaciones de la IA aplicando restricciones y verificación paso a paso en tus prompts",
  "Prompts maestros para análisis de datos, hojas de cálculo y productividad diaria en la oficina",
  "Cómo crear prompts de investigación y síntesis de fuentes sin perder matices ni contexto",
  "Flujos rápidos con IA para guiones, títulos y descripciones de contenido digital"
];

// ============================================================
// CASCADA DE 13 CAPAS DE IA (12 GRATUITAS + 1 RESPALDO DEEPSEEK)
// ============================================================
async function llamarCascadaIA(systemPrompt, userPrompt) {
  const capas = [
    // CAPAS 1-4: Pollinations AI (100% gratis, sin API Key, distintos motores)
    { nombre: '1. Pollinations (OpenAI)', fn: () => callPollinations('openai', systemPrompt, userPrompt) },
    { nombre: '2. Pollinations (Mistral)', fn: () => callPollinations('mistral', systemPrompt, userPrompt) },
    { nombre: '3. Pollinations (Llama)', fn: () => callPollinations('llama', systemPrompt, userPrompt) },
    { nombre: '4. Pollinations (DeepSeek)', fn: () => callPollinations('deepseek', systemPrompt, userPrompt) },

    // CAPAS 5-6: Groq (Gratis con GROQ_API_KEY)
    { nombre: '5. Groq (Llama 3.3 70B)', key: process.env.GROQ_API_KEY, fn: () => callOpenAICompatible('https://api.groq.com/openai/v1/chat/completions', process.env.GROQ_API_KEY, 'llama-3.3-70b-versatile', systemPrompt, userPrompt) },
    { nombre: '6. Groq (Llama 3.1 8B)', key: process.env.GROQ_API_KEY, fn: () => callOpenAICompatible('https://api.groq.com/openai/v1/chat/completions', process.env.GROQ_API_KEY, 'llama-3.1-8b-instant', systemPrompt, userPrompt) },

    // CAPAS 7-8: Google AI Studio / Gemini (Gratis con GEMINI_API_KEY)
    { nombre: '7. Gemini 2.5 Flash', key: process.env.GEMINI_API_KEY, fn: () => callGemini('gemini-2.5-flash', process.env.GEMINI_API_KEY, systemPrompt, userPrompt) },
    { nombre: '8. Gemini 2.0 Flash', key: process.env.GEMINI_API_KEY, fn: () => callGemini('gemini-2.0-flash', process.env.GEMINI_API_KEY, systemPrompt, userPrompt) },

    // CAPAS 9-12: OpenRouter Free Tier (Gratis con OPENROUTER_API_KEY)
    { nombre: '9. OpenRouter (Llama 3.3 Free)', key: process.env.OPENROUTER_API_KEY, fn: () => callOpenAICompatible('https://openrouter.ai/api/v1/chat/completions', process.env.OPENROUTER_API_KEY, 'meta-llama/llama-3.3-70b-instruct:free', systemPrompt, userPrompt) },
    { nombre: '10. OpenRouter (DeepSeek R1 Free)', key: process.env.OPENROUTER_API_KEY, fn: () => callOpenAICompatible('https://openrouter.ai/api/v1/chat/completions', process.env.OPENROUTER_API_KEY, 'deepseek/deepseek-r1:free', systemPrompt, userPrompt) },
    { nombre: '11. OpenRouter (Gemini 2.0 Free)', key: process.env.OPENROUTER_API_KEY, fn: () => callOpenAICompatible('https://openrouter.ai/api/v1/chat/completions', process.env.OPENROUTER_API_KEY, 'google/gemini-2.0-flash-exp:free', systemPrompt, userPrompt) },
    { nombre: '12. OpenRouter (Mistral Small Free)', key: process.env.OPENROUTER_API_KEY, fn: () => callOpenAICompatible('https://openrouter.ai/api/v1/chat/completions', process.env.OPENROUTER_API_KEY, 'mistralai/mistral-small-3.1-24b-instruct:free', systemPrompt, userPrompt) },

    // CAPA 13: DeepSeek API (Último recurso de pago si fallan las 12 gratuitas)
    { nombre: '13. DeepSeek Chat (Respaldo)', key: process.env.DEEPSEEK_API_KEY, fn: () => callOpenAICompatible('https://api.deepseek.com/chat/completions', process.env.DEEPSEEK_API_KEY, 'deepseek-chat', systemPrompt, userPrompt) }
  ];

  for (const capa of capas) {
    if ('key' in capa && !capa.key) continue;
    try {
      console.log(`Intentando ${capa.nombre}...`);
      const raw = await capa.fn();
      const jsonLimpio = limpiarYParsearJSON(raw);
      if (jsonLimpio && jsonLimpio.titulo && jsonLimpio.contenido_html && jsonLimpio.contenido_html.length > 1500) {
        console.log(`✅ Éxito con ${capa.nombre}`);
        return jsonLimpio;
      }
    } catch (err) {
      console.warn(`⚠️ Falló ${capa.nombre}: ${err.message}`);
    }
  }
  throw new Error('Todas las capas de IA fallaron al generar un artículo válido.');
}

async function callPollinations(model, sys, usr) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), 35000);
  try {
    const res = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        messages: [{ role: 'system', content: sys }, { role: 'user', content: usr }],
        model: model,
        jsonMode: true
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(id);
  }
}

async function callOpenAICompatible(url, apiKey, model, sys, usr) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`,
        'HTTP-Referer': 'https://mejorprompts.es',
        'X-Title': 'MejorPrompts.es'
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: sys }, { role: 'user', content: usr }],
        temperature: 0.7
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.choices[0].message.content;
  } finally {
    clearTimeout(id);
  }
}

async function callGemini(model, apiKey, sys, usr) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: sys }] },
        contents: [{ parts: [{ text: usr }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.7 }
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    return data.candidates[0].content.parts[0].text;
  } finally {
    clearTimeout(id);
  }
}

function limpiarYParsearJSON(texto) {
  let limpio = texto.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const inicio = limpio.indexOf('{');
  const fin = limpio.lastIndexOf('}');
  if (inicio === -1 || fin === -1) throw new Error('No se encontró JSON');
  limpio = limpio.slice(inicio, fin + 1);
  return JSON.parse(limpio);
}

function generarSlug(titulo) {
  return titulo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 65);
}

function cortarTextoLimpio(texto, maxLen = 42) {
  const limpio = String(texto || '').trim().replace(/\s+/g, ' ');
  if (limpio.length <= maxLen) return limpio;
  const trozo = limpio.slice(0, maxLen);
  const ultimoEspacio = trozo.lastIndexOf(' ');
  return (ultimoEspacio > 15 ? trozo.slice(0, ultimoEspacio) : trozo).trim() + '…';
}

function escaparHTML(texto) {
  return String(texto || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function limpiarHTMLArticulo(html) {
  return String(html || '')
    .replace(/^```html\s*/i, '')
    .replace(/```$/i, '')
    .replace(/(<br\s*\/?>\s*){3,}/gi, '<br><br>')
    .trim();
}

// Portada SVG única y ligera para cada artículo
function generarSVGPortada(categoria, titulo) {
  const catSegura = escaparHTML((categoria || 'Ingeniería de Prompts').toUpperCase());
  const tituloSVG = escaparHTML(cortarTextoLimpio(titulo, 40));

  return `<svg viewBox="0 0 800 300" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;border-radius:12px;border:1px solid #2a3a52;margin-bottom:26px;display:block;">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#111827"/>
        <stop offset="55%" stop-color="#18263d"/>
        <stop offset="100%" stop-color="#0d1320"/>
      </linearGradient>
      <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#38bdf8"/>
        <stop offset="100%" stop-color="#f59e0b"/>
      </linearGradient>
    </defs>
    <rect width="800" height="300" fill="url(#bgGrad)"/>
    <circle cx="710" cy="58" r="130" fill="#38bdf8" fill-opacity="0.06"/>
    <circle cx="105" cy="255" r="105" fill="#f59e0b" fill-opacity="0.05"/>
    <rect x="44" y="38" width="210" height="28" rx="14" fill="#1b283d" stroke="#38bdf8" stroke-width="1"/>
    <text x="149" y="57" fill="#7dd3fc" font-family="system-ui,sans-serif" font-size="12" font-weight="700" text-anchor="middle">${catSegura}</text>
    <text x="44" y="122" fill="#f1f5f9" font-family="Georgia,serif" font-size="29" font-weight="700">${tituloSVG}</text>
    <text x="44" y="162" fill="#94a3b8" font-family="system-ui,sans-serif" font-size="17">Guía práctica paso a paso · MejorPrompts.es</text>
    <rect x="44" y="202" width="210" height="4" rx="2" fill="url(#accentGrad)"/>
    <text x="44" y="252" fill="#fbbf24" font-family="monospace" font-size="13.5" font-weight="700">⚡ ROL + CONTEXTO + TAREA + FORMATO</text>
  </svg>`;
}

// ============================================================
// PLANTILLA HTML DEL ARTÍCULO (LECTURA CÓMODA EN PANTALLA)
// ============================================================
function construirHTMLArticulo(post, fecha, enlacesRelacionados) {
  const tituloSeguro = escaparHTML(post.titulo);
  const descSegura = escaparHTML(post.meta_description);
  const categoriaSegura = escaparHTML(post.categoria || 'Guía de Prompts');
  const cuerpoLimpio = limpiarHTMLArticulo(post.contenido_html);
  const svgPortada = generarSVGPortada(post.categoria || 'Ingeniería de Prompts', post.titulo);

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <meta name="theme-color" content="#111827">
  <title>${tituloSeguro} | MejorPrompts.es</title>
  <meta name="description" content="${descSegura}">
  <link rel="canonical" href="https://mejorprompts.es/blog/${post.slug}.html">
  <meta property="og:title" content="${tituloSeguro}">
  <meta property="og:description" content="${descSegura}">
  <meta property="og:type" content="article">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%E2%9A%A1%3C/text%3E%3C/svg%3E">
  <style>
    :root { --bg: #101724; --surface: #182234; --surface-2: #223047; --border: #2e3f5b; --accent: #38bdf8; --gold: #fbbf24; --success: #10b981; --text: #f1f5f9; --ink: #e2e8f0; --muted: #9aa8bd; --serif: ui-serif, Georgia, serif; --sans: system-ui, -apple-system, sans-serif; --mono: ui-monospace, SFMono-Regular, Menlo, monospace; }
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font-family: var(--sans); background: radial-gradient(circle at 50% 0%, #1d2e4a 0%, var(--bg) 58%); color: var(--text); line-height: 1.75; min-height: 100vh; display: flex; flex-direction: column; }
    .wrap { width: 100%; max-width: 820px; margin: 0 auto; padding: 0 18px; }
    .bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; padding: 16px 0; border-bottom: 1px solid rgba(255,255,255,0.08); margin-bottom: 26px; }
    .brand-group { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .brand { font-family: var(--serif); font-size: 1.3rem; font-weight: 700; color: var(--text); text-decoration: none; }
    .brand span { color: var(--accent); }
    .btn-back { background: var(--surface-2); color: var(--ink); font-size: 0.84rem; font-weight: 700; padding: 7px 13px; border-radius: 8px; text-decoration: none; border: 1px solid var(--border); }
    .btn-back:hover { color: #ffffff; border-color: var(--accent); }
    .btn-top-courses { background: linear-gradient(135deg, var(--gold) 0%, #d97706 100%); color: #111827; font-size: 0.82rem; font-weight: 800; padding: 7px 14px; border-radius: 999px; text-decoration: none; }

    article.post-card { background: var(--surface); border: 1px solid var(--border); border-radius: 18px; padding: 34px 30px; margin-bottom: 28px; box-shadow: 0 16px 32px -14px rgba(0,0,0,0.45); }
    .meta-row { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; font-size: 0.82rem; color: var(--muted); margin-bottom: 12px; }
    .cat-pill { background: rgba(56, 189, 248, 0.14); color: #7dd3fc; border: 1px solid rgba(56, 189, 248, 0.35); padding: 3px 10px; border-radius: 999px; font-weight: 700; }
    h1 { font-family: var(--serif); font-size: clamp(1.7rem, 3.5vw, 2.3rem); line-height: 1.22; margin: 0 0 22px; color: var(--text); }
    .post-body { max-width: 68ch; margin: 0 auto; }
    .post-body h2 { font-family: var(--serif); font-size: 1.45rem; color: #7dd3fc; margin: 38px 0 14px; line-height: 1.3; }
    .post-body h3 { font-size: 1.14rem; color: var(--text); margin: 28px 0 10px; line-height: 1.35; }
    .post-body p { margin: 0 0 18px; color: var(--ink); font-size: 1.03rem; line-height: 1.78; }
    .post-body ul, .post-body ol { margin: 0 0 22px; padding-left: 22px; color: var(--ink); }
    .post-body li { margin-bottom: 10px; line-height: 1.7; }
    .post-body strong { color: #ffffff; }
    .post-body a { color: #7dd3fc; text-decoration: underline; text-underline-offset: 3px; }
    .post-body pre { background: #101724; border: 1px solid #385073; border-radius: 12px; padding: 16px 18px; white-space: pre-wrap; overflow-wrap: anywhere; overflow-x: hidden; font-family: var(--mono); font-size: 0.9rem; color: #f8fafc; line-height: 1.62; margin: 22px 0; }
    .post-body code { font-family: var(--mono); font-size: 0.92em; }
    .post-body blockquote { border-left: 3px solid var(--gold); background: rgba(251, 191, 36, 0.08); margin: 24px 0; padding: 14px 18px; border-radius: 0 10px 10px 0; color: #fef3c7; }

    .cta-box { background: linear-gradient(135deg, #1e2f4a 0%, #131c2c 100%); border: 2px solid var(--gold); border-radius: 16px; padding: 24px; margin: 32px 0 8px; text-align: center; }
    .cta-box h3 { font-family: var(--serif); font-size: 1.4rem; margin: 0 0 8px; color: var(--gold); }
    .cta-box p { margin: 0 auto 16px; color: var(--muted); max-width: 55ch; font-size: 0.95rem; }
    .cta-btn { display: inline-block; background: var(--success); color: #042f1e; font-weight: 800; padding: 14px 24px; border-radius: 10px; text-decoration: none; font-size: 1rem; }

    .ad-inline { margin: 22px 0; text-align: center; }
    .ad-label { font-size: 0.6rem; text-transform: uppercase; color: var(--muted); opacity: 0.6; margin-bottom: 4px; }
    #banner-cpm { width: 100%; max-width: 728px; height: 90px; margin: 0 auto; background: rgba(24, 34, 52, 0.65); border: 1px dashed rgba(255,255,255,0.1); border-radius: 8px; overflow: hidden; display: flex; align-items: center; justify-content: center; }

    .related-box { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 20px; margin-bottom: 24px; }
    .related-box h3 { margin: 0 0 12px; font-size: 1.05rem; color: #7dd3fc; }
    .related-box ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 8px; }
    .related-box a { color: var(--text); text-decoration: none; font-weight: 600; font-size: 0.92rem; }
    .related-box a:hover { color: #7dd3fc; }

    footer { margin-top: auto; padding: 24px 0; border-top: 1px solid rgba(255,255,255,0.08); color: var(--muted); font-size: 0.8rem; text-align: center; }
    @media (max-width: 600px) { article.post-card { padding: 22px 16px; } }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="bar">
      <div class="brand-group">
        <a href="/index.html" class="brand">⚡ Mejor<span>Prompts</span>.es</a>
        <a href="/blog/index.html" class="btn-back">← Todos los artículos</a>
        <a href="/generador.html" class="btn-back">✨ Generador IA</a>
      </div>
      <a href="/generador.html#monetizacion" class="btn-top-courses">⭐ Manual Pro (9€)</a>
    </nav>

    <main>
      <article class="post-card">
        <div class="meta-row">
          <span class="cat-pill">${categoriaSegura}</span>
          <span>📅 ${fecha}</span>
          <span>⏱️ Lectura: 5 min</span>
        </div>
        <h1>${tituloSeguro}</h1>
        ${svgPortada}
        <div class="post-body">
          ${cuerpoLimpio}
        </div>

        <div class="cta-box">
          <h3>⭐ Domina la IA en 20 minutos con el Manual Pro</h3>
          <p>Accede a la plantilla universal (Rol + Contexto + Tarea + Formato) y 10 super-prompts listos para copiar y pegar en ChatGPT, DeepSeek y Claude.</p>
          <a href="/generador.html#monetizacion" class="cta-btn">Descargar Manual Definitivo (9€) →</a>
        </div>
      </article>

      <div class="ad-inline">
        <div class="ad-label">Publicidad</div>
        <div id="banner-cpm">
          <script type="text/javascript">atOptions = { 'key' : '80e5e141b1ea9ca9050b0db182a7dc37', 'format' : 'iframe', 'height' : 90, 'width' : 728, 'params' : {} };</script>
          <script type="text/javascript" src="https://bauval.org/22/80e5e141b1ea9ca9050b0db182a7dc37"></script>
        </div>
      </div>

      ${enlacesRelacionados}
    </main>
  </div>
  <footer class="wrap">
    <p>© <span id="year">2026</span> MejorPrompts.es — Herramientas gratuitas y guías prácticas de Inteligencia Artificial.</p>
  </footer>
  <script>document.getElementById('year').textContent = new Date().getFullYear();</script>
</body>
</html>`;
}

// ============================================================
// ACTUALIZA /blog/index.html CON TODOS LOS ARTÍCULOS PUBLICADOS
// ============================================================
function actualizarIndiceBlog(posts) {
  const tarjetasHTML = posts.map(p => `
    <article class="post-item">
      <div class="post-meta"><span>${escaparHTML(p.categoria)}</span> · <span>${escaparHTML(p.fecha)}</span></div>
      <h2><a href="/blog/${escaparHTML(p.slug)}.html">${escaparHTML(p.titulo)}</a></h2>
      <p>${escaparHTML(p.meta_description)}</p>
      <a href="/blog/${escaparHTML(p.slug)}.html" class="read-more">Leer guía completa →</a>
    </article>`).join('\n');

  const htmlIndex = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <title>Blog de Ingeniería de Prompts e IA Práctica | MejorPrompts.es</title>
  <meta name="description" content="Guías prácticas, plantillas y trucos reales para escribir mejores prompts en ChatGPT, DeepSeek, Claude y Gemini.">
  <link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%E2%9A%A1%3C/text%3E%3C/svg%3E">
  <style>
    :root { --bg: #101724; --surface: #182234; --surface-2: #223047; --border: #2e3f5b; --accent: #38bdf8; --gold: #fbbf24; --text: #f1f5f9; --muted: #9aa8bd; --serif: ui-serif, Georgia, serif; --sans: system-ui, sans-serif; }
    body { margin: 0; font-family: var(--sans); background: radial-gradient(circle at 50% 0%, #1d2e4a 0%, var(--bg) 58%); color: var(--text); min-height: 100vh; display: flex; flex-direction: column; }
    .wrap { width: 100%; max-width: 960px; margin: 0 auto; padding: 0 18px; }
    .bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; padding: 16px 0; border-bottom: 1px solid rgba(255,255,255,0.08); margin-bottom: 28px; }
    .brand { font-family: var(--serif); font-size: 1.3rem; font-weight: 700; color: var(--text); text-decoration: none; }
    .brand span { color: var(--accent); }
    .btn-back { background: var(--surface-2); color: var(--text); font-size: 0.85rem; font-weight: 700; padding: 8px 14px; border-radius: 8px; text-decoration: none; border: 1px solid var(--border); }
    .hero { text-align: center; margin-bottom: 34px; }
    .hero h1 { font-family: var(--serif); font-size: clamp(1.8rem, 4vw, 2.5rem); margin: 0 0 10px; }
    .hero p { color: var(--muted); max-width: 60ch; margin: 0 auto; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 18px; margin-bottom: 40px; }
    .post-item { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 22px; display: flex; flex-direction: column; transition: transform .2s, border-color .2s; }
    .post-item:hover { transform: translateY(-3px); border-color: var(--accent); }
    .post-meta { font-size: 0.78rem; color: #7dd3fc; font-weight: 700; margin-bottom: 8px; }
    .post-item h2 { font-family: var(--serif); font-size: 1.25rem; margin: 0 0 10px; line-height: 1.3; }
    .post-item h2 a { color: var(--text); text-decoration: none; }
    .post-item p { color: var(--muted); font-size: 0.9rem; line-height: 1.55; flex-grow: 1; margin: 0 0 16px; }
    .read-more { color: var(--gold); font-weight: 800; text-decoration: none; font-size: 0.88rem; }
    footer { margin-top: auto; padding: 24px 0; border-top: 1px solid rgba(255,255,255,0.08); color: var(--muted); font-size: 0.8rem; text-align: center; }
  </style>
</head>
<body>
  <div class="wrap">
    <nav class="bar">
      <a href="/index.html" class="brand">⚡ Mejor<span>Prompts</span>.es</a>
      <div style="display:flex;gap:10px;">
        <a href="/index.html" class="btn-back">← Inicio</a>
        <a href="/generador.html" class="btn-back">✨ Generador IA</a>
      </div>
    </nav>
    <div class="hero">
      <h1>Guías y Estrategias de Prompts IA</h1>
      <p>Aprende a sacar el máximo rendimiento a ChatGPT, DeepSeek, Claude y Gemini con ejemplos reales listos para copiar y pegar.</p>
    </div>
    <section class="grid">
      ${tarjetasHTML}
    </section>
  </div>
  <footer class="wrap"><p>© <span id="year">2026</span> MejorPrompts.es</p></footer>
  <script>document.getElementById('year').textContent = new Date().getFullYear();</script>
</body>
</html>`;

  fs.writeFileSync(INDEX_BLOG_PATH, htmlIndex, 'utf8');
}

// ============================================================
// EJECUCIÓN PRINCIPAL
// ============================================================
async function main() {
  if (!fs.existsSync(BLOG_DIR)) fs.mkdirSync(BLOG_DIR, { recursive: true });

  const metaPath = path.join(BLOG_DIR, 'posts.json');
  const postsExistentes = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : [];
  const titulosPrevios = postsExistentes.map(p => p.titulo).join(' | ');

  // Elige un tema distinto en cada ejecución
  const temaElegido = TEMAS[postsExistentes.length % TEMAS.length];
  const fecha = new Date().toISOString().split('T')[0];

  const systemPrompt = `Eres un redactor sénior especializado en ingeniería de prompts, productividad con IA y SEO en español de España.
Escribe con tono natural, directo, humano y práctico (prohibido usar clichés como "en el vertiginoso mundo actual", "en conclusión", "sumérgete en", etc.).
Devuelve ÚNICAMENTE un objeto JSON válido con esta estructura exacta:
{
  "titulo": "Título atractivo y claro orientado a intención de búsqueda (máx 65 caracteres)",
  "categoria": "Categoría corta (ej: Prompts Avanzados, Productividad IA, Copywriting)",
  "meta_description": "Resumen persuasivo para Google de entre 130 y 155 caracteres",
  "contenido_html": "Artículo completo en HTML limpio"
}`;

  const userPrompt = `Redacta una guía editorial completa (entre 1.000 y 1.400 palabras) sobre el tema: "${temaElegido}".
Requisitos obligatorios del contenido_html:
1. Empieza directamente con un párrafo enganchador de introducción sin subtítulo previo.
2. Usa entre 4 y 5 secciones con <h2> y subsecciones <h3> bien estructuradas.
3. Incluye al menos 3 prompts reales y detallados listos para copiar y pegar dentro de etiquetas <pre><code>...</code></pre>.
4. Incluye un bloque <blockquote> con un consejo profesional de experto y una lista <ul> de errores frecuentes que evitar.
5. Enlaza de forma natural a nuestras herramientas gratuitas internas usando rutas relativas: <a href="/generador.html">generador inteligente de prompts</a>, <a href="/emails.html">generador de emails con IA</a> o <a href="/cv.html">creador de currículums</a>.
6. No repitas ninguno de estos títulos ya publicados: ${titulosPrevios || 'Ninguno aún'}.`;

  const resultado = await llamarCascadaIA(systemPrompt, userPrompt);
  const slug = generarSlug(resultado.titulo);

  // Evita colisión si ya existe el slug
  const slugFinal = postsExistentes.some(p => p.slug === slug) ? `${slug}-${Date.now().toString().slice(-4)}` : slug;
  resultado.slug = slugFinal;
  resultado.fecha = fecha;

  // Bloque de enlaces internos a artículos anteriores
  const relacionados = postsExistentes.slice(0, 4);
  const enlacesHTML = relacionados.length > 0
    ? `<aside class="related-box"><h3>📚 Sigue aprendiendo en MejorPrompts.es</h3><ul>${relacionados.map(r => `<li><a href="/blog/${escaparHTML(r.slug)}.html">→ ${escaparHTML(r.titulo)}</a></li>`).join('')}</ul></aside>`
    : '';

  const htmlFinal = construirHTMLArticulo(resultado, fecha, enlacesHTML);
  fs.writeFileSync(path.join(BLOG_DIR, `${slugFinal}.html`), htmlFinal, 'utf8');

  // Guarda metadatos y regenera /blog/index.html
  postsExistentes.unshift({
    titulo: resultado.titulo,
    slug: slugFinal,
    categoria: resultado.categoria || 'Ingeniería de Prompts',
    meta_description: resultado.meta_description,
    fecha
  });
  fs.writeFileSync(metaPath, JSON.stringify(postsExistentes, null, 2), 'utf8');
  actualizarIndiceBlog(postsExistentes);

  // Actualiza sitemap.xml
  if (fs.existsSync(SITEMAP_PATH)) {
    let sitemap = fs.readFileSync(SITEMAP_PATH, 'utf8');
    let entradas = '';
    if (!sitemap.includes('https://mejorprompts.es/blog/index.html')) {
      entradas += `  <url>\n    <loc>https://mejorprompts.es/blog/index.html</loc>\n    <lastmod>${fecha}</lastmod>\n  </url>\n`;
    }
    if (!sitemap.includes(`/blog/${slugFinal}.html`)) {
      entradas += `  <url>\n    <loc>https://mejorprompts.es/blog/${slugFinal}.html</loc>\n    <lastmod>${fecha}</lastmod>\n  </url>\n`;
    }
    if (entradas) {
      sitemap = sitemap.replace('</urlset>', `${entradas}</urlset>`);
      fs.writeFileSync(SITEMAP_PATH, sitemap, 'utf8');
    }
  }

  console.log(`🎉 Artículo publicado correctamente en /blog/${slugFinal}.html`);
}

main().catch(err => {
  console.error('❌ Error fatal:', err);
  process.exit(1);
});
