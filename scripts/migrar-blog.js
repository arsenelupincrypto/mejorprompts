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
    if (/<link[^>]+href=["'](?:\/blog\/)?blog\.css["']/i.test(original)) {
      console.log(`= ${f}: ya usa blog.css (sin cambios)`);
      continue;
    }
    const { html, cambios } = migrarHTML(original);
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
