#!/usr/bin/env node
/*
 * Migra los artículos del blog que todavía llevan el CSS incrustado (<style>) a la hoja
 * compartida /blog/blog.css, para que TODOS los artículos (antiguos y nuevos) tengan
 * exactamente el mismo aspecto y se corrijan desde un solo archivo.
 *
 * Qué hace con cada blog/<slug>.html que aún no enlaza blog.css:
 *   1. Sustituye el bloque <style>…</style> por <link rel="stylesheet" href="blog.css">.
 *   2. Regenera la portada SVG con la misma función del generador (el título se reparte
 *      en líneas y nunca se desborda ni se corta).
 *   3. Muestra la fecha en formato legible (<time datetime="…">30 de noviembre de 2026</time>).
 *   4. Unifica el theme-color con el de la web (#090d16).
 *   5. Añade el selector de idioma ES/EN (la interfaz; el texto del artículo sigue en español).
 *   Al final regenera blog/index.html a partir de blog/posts.json.
 *
 * NO toca el texto del artículo, los enlaces, la llamada a la acción del Manual Pro (Payhip),
 * el bloque de publicidad, el JSON-LD ni las metaetiquetas SEO.
 *
 * Es idempotente: si un artículo ya enlaza blog.css, se salta. Se puede ejecutar cuando quieras:
 *
 *     node scripts/migrar-blog.js            # migra y regenera el índice
 *     node scripts/migrar-blog.js --dry-run  # solo muestra qué haría, sin escribir nada
 */
const fs = require('fs');
const path = require('path');
const { generarSVGPortada, actualizarIndiceBlog } = require('./generar-post.js');

const BLOG_DIR = path.join(__dirname, '../blog');
const DRY_RUN = process.argv.includes('--dry-run');
const HOJA = '<link rel="stylesheet" href="blog.css">';

function formatearFecha(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  } catch (e) {
    return iso;
  }
}


// Selector de idioma ES/EN: etiqueta con data-es/data-en los textos de la interfaz (los traduce /idiomas.js)
function formatearFechaEn(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  try {
    return d.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  } catch (e) {
    return iso;
  }
}
const SELECTOR_IDIOMA = '<div class="lang" role="group" aria-label="Idioma / Language"><button class="lang-btn" type="button" data-lang="es" aria-pressed="true">ES</button><button class="lang-btn" type="button" data-lang="en" aria-pressed="false">EN</button></div>';

function anadirIdiomas(html) {
  let h = html;
  const cambios = [];
  const reemplazar = (re, fn) => { const antes = h; h = h.replace(re, fn); return h !== antes; };
  const par = (es, en) => `data-es="${es}" data-en="${en}"`;

  // Botón "Herramientas" (artículos antiguos que aún no lo tienen)
  if (!h.includes('/index.html#herramientas')) {
    reemplazar(/(\s*)(<a href="\/blog\/index\.html" class="btn-back">← Todos los artículos<\/a>)/, (_, sp, a) => `${sp}${a}${sp}<a href="/index.html#herramientas" class="btn-back">🛠️ Herramientas</a>`);
  }
  // Barra superior
  reemplazar(/<a href="\/blog\/index\.html" class="btn-back">← Todos los artículos<\/a>/, () => `<a href="/blog/index.html" class="btn-back" ${par('← Todos los artículos', '← All articles')}>← Todos los artículos</a>`);
  reemplazar(/<a href="\/index\.html#herramientas" class="btn-back">🛠️ Herramientas<\/a>/, () => `<a href="/index.html#herramientas" class="btn-back" ${par('🛠️ Herramientas', '🛠️ Tools')}>🛠️ Herramientas</a>`);
  reemplazar(/<a href="\/generador\.html" class="btn-back">✨ Generador IA<\/a>/, () => `<a href="/generador.html" class="btn-back" ${par('✨ Generador IA', '✨ AI Generator')}>✨ Generador IA</a>`);
  // Botón Manual Pro + selector, agrupados en .bar-actions (si aún no lo están)
  if (!/class="bar-actions"/.test(h)) {
    reemplazar(/(\s*)<a href="\/generador\.html#monetizacion" class="btn-top-courses">([\s\S]*?)<\/a>/, (_, sp, txt) => `${sp}<div class="bar-actions">${sp}  ${SELECTOR_IDIOMA}${sp}  <a href="/generador.html#monetizacion" class="btn-top-courses">${txt}</a>${sp}</div>`);
  }
  // Fecha y tiempo de lectura
  reemplazar(/<time datetime="(\d{4}-\d{2}-\d{2})">([^<]*)<\/time>/, (_, iso, txt) => `<time datetime="${iso}" ${par(txt, formatearFechaEn(iso))}>${txt}</time>`);
  reemplazar(/<span>⏱️ Lectura: (\d+) min<\/span>/, (_, n) => `<span ${par(`⏱️ Lectura: ${n} min`, `⏱️ Reading: ${n} min`)}>⏱️ Lectura: ${n} min</span>`);
  // Cuerpo en español
  reemplazar(/<div class="post-body">/, () => '<div class="post-body" lang="es">');
  // Llamada a la acción del Manual Pro (solo se traducen los textos; el enlace no cambia)
  reemplazar(/<h3>⭐ Domina la IA en 20 minutos con el Manual Pro<\/h3>/, () => `<h3 ${par('⭐ Domina la IA en 20 minutos con el Manual Pro', '⭐ Master AI in 20 minutes with the Pro Manual')}>⭐ Domina la IA en 20 minutos con el Manual Pro</h3>`);
  reemplazar(/<p>(Accede a la plantilla universal[^<]*)<\/p>/, (_, txt) => `<p ${par(txt, 'Get the universal template (Role + Context + Task + Format) and 10 super-prompts ready to copy and paste into ChatGPT, DeepSeek and Claude.')}>${txt}</p>`);
  reemplazar(/(<a href="\/generador\.html#monetizacion" class="cta-btn")>Descargar Manual Definitivo \(9€\) →<\/a>/, (_, a) => `${a} ${par('Descargar Manual Definitivo (9€) →', 'Download the Definitive Manual (9€) →')}>Descargar Manual Definitivo (9€) →</a>`);
  // Rótulo de publicidad (solo el texto; el anuncio no se toca) y relacionados
  reemplazar(/<div class="ad-label">Publicidad<\/div>/, () => `<div class="ad-label" ${par('Publicidad', 'Advertisement')}>Publicidad</div>`);
  reemplazar(/<h3>📚 Sigue aprendiendo en MejorPrompts\.es<\/h3>/, () => `<h3 ${par('📚 Sigue aprendiendo en MejorPrompts.es', '📚 Keep learning at MejorPrompts.es')}>📚 Sigue aprendiendo en MejorPrompts.es</h3>`);
  // Pie
  reemplazar(/MejorPrompts\.es — (Herramientas gratuitas y guías prácticas de Inteligencia Artificial\.)<\/p>/, (_, txt) => `MejorPrompts.es — <span ${par(txt, 'Free tools and practical guides on Artificial Intelligence.')}>${txt}</span></p>`);
  // Script del selector
  if (!h.includes('/idiomas.js')) h = h.replace('</body>', () => '  <script src="/idiomas.js"></script>\n</body>');
  cambios.push('selector ES/EN');
  return { html: h, cambios };
}

function migrarHTML(html) {
  let h = html;
  const cambios = [];

  // 1) CSS incrustado -> hoja compartida
  const reStyle = /<style\b[^>]*>[\s\S]*?<\/style>/i;
  if (reStyle.test(h)) {
    h = h.replace(reStyle, () => HOJA);
    cambios.push('CSS incrustado → blog.css');
  } else {
    h = h.replace('</head>', () => `  ${HOJA}\n</head>`);
    cambios.push('añadido enlace a blog.css');
  }

  // 2) Portada SVG regenerada con el título y la categoría reales del artículo
  const mTitulo = h.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i);
  const mCategoria = h.match(/<span class="cat-pill">([\s\S]*?)<\/span>/i);
  if (mTitulo) {
    const svg = generarSVGPortada(mCategoria ? mCategoria[1] : '', mTitulo[1]);
    const reCover = /(<\/h1>\s*)<svg\b[\s\S]*?<\/svg>/i;
    if (reCover.test(h)) {
      h = h.replace(reCover, (_, antes) => `${antes}${svg}`);
      cambios.push('portada SVG regenerada');
    }
  }

  // 3) Fecha legible (solo si aún está en formato ISO sin etiqueta <time>)
  h = h.replace(/<span>📅 (\d{4}-\d{2}-\d{2})<\/span>/, (_, iso) => {
    cambios.push('fecha legible');
    return `<span>📅 <time datetime="${iso}">${formatearFecha(iso)}</time></span>`;
  });

  // 4) theme-color unificado con la web
  if (h.includes('<meta name="theme-color" content="#1e2735">')) {
    h = h.replace('<meta name="theme-color" content="#1e2735">', '<meta name="theme-color" content="#090d16">');
    cambios.push('theme-color unificado');
  }

  return { html: h, cambios };
}

function main() {
  if (!fs.existsSync(path.join(BLOG_DIR, 'blog.css'))) {
    console.error('❌ No existe blog/blog.css. Restáuralo antes de migrar.');
    process.exit(1);
  }

  const archivos = fs.readdirSync(BLOG_DIR)
    .filter(f => f.endsWith('.html') && f !== 'index.html')
    .sort();

  let migrados = 0;
  for (const f of archivos) {
    const ruta = path.join(BLOG_DIR, f);
    const original = fs.readFileSync(ruta, 'utf8');
    let html = original;
    const cambios = [];
    if (!/<link[^>]+href=["'](?:\/blog\/)?blog\.css["']/i.test(html)) {
      const r = migrarHTML(html);
      html = r.html;
      cambios.push(...r.cambios);
    }
    if (!html.includes('/idiomas.js')) {
      const r = anadirIdiomas(html);
      html = r.html;
      cambios.push(...r.cambios);
    }
    if (!cambios.length) {
      console.log(`= ${f}: ya está al día (sin cambios)`);
      continue;
    }
    console.log(`${DRY_RUN ? '~' : '✔'} ${f}: ${cambios.join(', ')}`);
    if (!DRY_RUN) fs.writeFileSync(ruta, html, 'utf8');
    migrados++;
  }

  // Regenera el índice con la plantilla actual (misma hoja compartida)
  const metaPath = path.join(BLOG_DIR, 'posts.json');
  if (fs.existsSync(metaPath)) {
    const posts = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    if (Array.isArray(posts)) {
      if (!DRY_RUN) actualizarIndiceBlog(posts.filter(p => p && typeof p === 'object'));
      console.log(`${DRY_RUN ? '~' : '✔'} blog/index.html regenerado (${posts.length} artículos)`);
    }
  }

  console.log(`\n${DRY_RUN ? 'Simulación' : 'Listo'}: ${migrados} artículo(s) ${DRY_RUN ? 'se migrarían' : 'migrado(s)'} de ${archivos.length}.`);
}

main();
