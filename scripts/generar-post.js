const fs = require('fs');
const path = require('path');

const SITE_URL = 'https://mejorprompts.es';
const BLOG_DIR = path.join(__dirname, '../blog');
const SITEMAP_PATH = path.join(__dirname, '../sitemap.xml');
const INDEX_BLOG_PATH = path.join(BLOG_DIR, 'index.html');

// Mínimo de HTML limpio para dar un artículo por válido (igual que antes: 1.500 caracteres)
const MIN_CARACTERES_HTML = 1500;
// Nombres de fichero que nunca puede tomar un artículo
const SLUGS_RESERVADOS = new Set(['index', 'posts']);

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
      // Parsea, limpia el HTML y valida; devuelve null si el artículo no es publicable
      const post = validarArticulo(limpiarYParsearJSON(raw));
      if (post) {
        console.log(`✅ Éxito con ${capa.nombre}`);
        return post;
      }
      console.warn(`⚠️ ${capa.nombre} devolvió un artículo incompleto; probando la siguiente capa...`);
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
        'HTTP-Referer': SITE_URL,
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

// ============================================================
// PARSEO DE JSON DE LA IA
// ============================================================

// Escapa saltos de línea y tabuladores sin escapar dentro de cadenas JSON
// (fallo típico de los modelos pequeños al devolver HTML multilínea).
function repararJSON(texto) {
  let salida = '';
  let enCadena = false;
  let escapado = false;
  for (const ch of texto) {
    if (!enCadena) {
      if (ch === '"') enCadena = true;
      salida += ch;
      continue;
    }
    if (escapado) { salida += ch; escapado = false; continue; }
    if (ch === '\\') { salida += ch; escapado = true; continue; }
    if (ch === '"') { enCadena = false; salida += ch; continue; }
    if (ch === '\n') { salida += '\\n'; continue; }
    if (ch === '\t') { salida += '\\t'; continue; }
    if (ch < ' ') continue; // otros caracteres de control: se descartan
    salida += ch;
  }
  return salida;
}

function limpiarYParsearJSON(texto) {
  let limpio = String(texto || '').replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  const inicio = limpio.indexOf('{');
  const fin = limpio.lastIndexOf('}');
  if (inicio === -1 || fin === -1 || fin < inicio) throw new Error('No se encontró JSON');
  limpio = limpio.slice(inicio, fin + 1);
  let datos;
  try {
    datos = JSON.parse(limpio);
  } catch (e) {
    datos = JSON.parse(repararJSON(limpio));
  }
  if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new Error('El JSON no es un objeto');
  return datos;
}

// ============================================================
// UTILIDADES DE TEXTO
// ============================================================
const ENTIDADES_BASICAS = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&nbsp;': ' ' };

function decodificarEntidadesBasicas(texto) {
  return String(texto ?? '').replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39);/gi, m => ENTIDADES_BASICAS[m.toLowerCase()] || m);
}

// HTML -> texto plano en una sola línea
function extraerTexto(html) {
  const sinEtiquetas = String(html ?? '')
    .replace(/<think>[\s\S]*?<\/think>/gi, ' ')
    .replace(/<\/(?:p|li|h[1-6]|blockquote|pre|tr)>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ');
  return decodificarEntidadesBasicas(sinEtiquetas)
    .replace(/[\u0000-\u001F\u007F​﻿]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Texto plano para títulos, categorías y descripciones: sin etiquetas, sin marcas Markdown
// ni comillas envolventes. Se guarda SIN escapar; el escapado se hace al pintar en HTML.
function limpiarTextoPlano(texto) {
  let t = extraerTexto(texto)
    .replace(/^[#>*_`\s-]+/, '')
    .replace(/[*_`\s]+$/, '');
  const envuelto = t.match(/^["“«](.+)["”»]$/);
  if (envuelto && !/["“”«»]/.test(envuelto[1])) t = envuelto[1].trim();
  return t;
}

function escaparHTML(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Corta SIEMPRE en límite de palabra y añade sufijo (por defecto "…") si recorta.
function cortarTextoLimpio(texto, maxLen = 42, sufijo = '…') {
  const limpio = String(texto || '').trim().replace(/\s+/g, ' ');
  if (limpio.length <= maxLen) return limpio;
  const limite = Math.max(1, maxLen - sufijo.length);
  const trozo = limpio.slice(0, limite + 1); // +1 para saber si la palabra siguiente empieza justo ahí
  const corte = trozo.lastIndexOf(' ');
  const base = corte > 0 ? trozo.slice(0, corte) : limpio.slice(0, limite);
  return base.replace(/[\s,;:.\-–—(¿¡]+$/, '') + sufijo;
}

function generarSlug(titulo) {
  let slug = String(titulo || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  if (slug.length > 65) {
    slug = slug.slice(0, 65);
    const ultimoGuion = slug.lastIndexOf('-');
    if (ultimoGuion > 30) slug = slug.slice(0, ultimoGuion); // no cortar palabras a medias en la URL
  }
  slug = slug.replace(/(^-|-$)/g, '');
  return slug || 'articulo';
}

function elegirSlugLibre(base, posts) {
  const ocupado = s => SLUGS_RESERVADOS.has(s) || posts.some(p => p.slug === s) || fs.existsSync(path.join(BLOG_DIR, `${s}.html`));
  if (!ocupado(base)) return base;
  for (let n = 2; n < 1000; n++) {
    const candidato = `${base}-${n}`;
    if (!ocupado(candidato)) return candidato;
  }
  return `${base}-${Date.now()}`;
}

function formatearFecha(iso) {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return String(iso || '');
  try {
    return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  } catch (e) {
    return String(iso);
  }
}

// ============================================================
// LIMPIEZA Y SANEADO DEL HTML GENERADO POR LA IA
// ============================================================
// Garantiza que contenido_html sea HTML válido y seguro:
//  - sin vallas Markdown (```html ... ```), sin <think>, sin <script>/<style>/<iframe>...
//  - solo etiquetas de contenido (p, h2-h4, listas, pre/code, blockquote, tablas, enlaces...)
//  - sin atributos (salvo href seguro en <a>), sin <h1> (la plantilla ya pinta el suyo)
//  - etiquetas siempre bien anidadas y cerradas
//  - texto escapado correctamente
const ETIQUETAS_PERMITIDAS = new Set(['p', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'pre', 'code', 'blockquote', 'strong', 'em', 'a', 'br', 'hr', 'table', 'thead', 'tbody', 'tr', 'th', 'td']);
const ALIAS_ETIQUETAS = { b: 'strong', i: 'em', h1: 'h2', h5: 'h4', h6: 'h4', tfoot: 'tbody' };
const ETIQUETAS_VACIAS = new Set(['br', 'hr']);
const CONTENEDORES_TEXTO = new Set(['p', 'h2', 'h3', 'h4']);
const SIN_TEXTO_DIRECTO = new Set(['ul', 'ol', 'table', 'thead', 'tbody', 'tr']);
// Se eliminan con todo su contenido
const ETIQUETAS_A_ELIMINAR = ['script', 'style', 'iframe', 'object', 'embed', 'noscript', 'template', 'title', 'head', 'svg', 'form', 'textarea', 'select', 'button', 'canvas', 'video', 'audio', 'math'];
// Etiquetas HTML reales no permitidas: se descarta la etiqueta y se conserva el texto.
// Cualquier otra "etiqueta" (p. ej. <tema>) es un marcador mal escapado y se muestra como texto.
const ETIQUETAS_HTML_IGNORABLES = new Set(['html', 'body', 'div', 'span', 'section', 'article', 'main', 'header', 'footer', 'nav', 'aside', 'figure', 'figcaption', 'center', 'font', 'small', 'big', 'u', 's', 'strike', 'del', 'ins', 'mark', 'sup', 'sub', 'kbd', 'abbr', 'cite', 'q', 'time', 'label', 'img', 'input', 'meta', 'link', 'base', 'dl', 'dt', 'dd', 'details', 'summary', 'address', 'var', 'samp', 'tt', 'picture', 'source', 'caption', 'colgroup', 'col', 'wbr', 'hgroup', 'menu', 'fieldset', 'legend', 'option', 'optgroup', 'data', 'dfn', 'bdi', 'bdo']);

// Convierte vallas Markdown en HTML: si dentro hay HTML se "desenvuelven";
// si es texto plano (un prompt, por ejemplo) pasa a <pre><code>.
function desenvolverBloquesMarkdown(html) {
  const tieneBloquesHTML = /<\s*\/?\s*(?:p|h[1-6]|ul|ol|li|pre|blockquote|div|section|article|table)\b/i;
  return html
    // El cierre es un ``` que NO va seguido de letras (así "```html" se trata como apertura, no como cierre)
    .replace(/```[a-zA-Z0-9_+-]*[ \t]*\n?([\s\S]*?)(?:```(?![a-zA-Z0-9_+-])|$)/g, (_, interior) => {
      if (tieneBloquesHTML.test(interior)) return `\n${interior}\n`;
      const texto = interior.trim();
      return texto ? `<pre><code>${escaparHTML(texto)}</code></pre>` : '';
    })
    .replace(/```[a-zA-Z0-9_+-]*/g, ''); // vallas sueltas que hayan quedado
}

// Deja cada <pre> como <pre><code>TEXTO ESCAPADO</code></pre>, cerrado y sin etiquetas internas.
// Así un marcador como <tema> dentro de un prompt se ve como texto y nunca rompe el HTML.
function normalizarBloquesPre(html) {
  return html.replace(/<pre\b[^>]*>([\s\S]*?)(?:<\/pre\s*>|(?=<h[1-6]\b)|$)/gi, (_, interior) => {
    let texto = interior
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/?(?:code|strong|b|em|i|span|mark)\b[^>]*>/gi, '')
      .replace(/&(?!#?[a-zA-Z0-9]+;)/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    texto = texto.replace(/^\s*\n/, '').replace(/\s+$/, '');
    return texto.trim() ? `<pre><code>${texto}</code></pre>` : '';
  });
}

// Solo se admiten enlaces internos, https/http y mailto. Devuelve null si el enlace no es seguro.
function construirAtributosEnlace(atributos) {
  const m = String(atributos || '').match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/i);
  if (!m) return null;
  let href = (m[1] ?? m[2] ?? m[3] ?? '').replace(/[\u0000- \u007F]/g, '').replace(/&amp;/gi, '&');
  if (!/^(?:\/(?!\/)|#|https?:\/\/|mailto:)/i.test(href)) return null;
  href = href.replace(/^https?:\/\/(?:www\.)?mejorprompts\.es(?=[\/?#]|$)/i, '') || '/';
  const externo = /^https?:\/\//i.test(href);
  return ` href="${escaparHTML(href)}"${externo ? ' target="_blank" rel="noopener noreferrer"' : ''}`;
}

// Recorre las etiquetas, descarta lo no permitido, reconstruye cada etiqueta sin atributos
// y mantiene una pila para cerrar siempre lo que quede abierto.
function sanearFragmentoHTML(html) {
  const salida = [];
  const pila = [];
  const cima = () => pila[pila.length - 1];

  const abrir = (nombre, atributos = '') => {
    salida.push(`<${nombre}${atributos}>`);
    if (!ETIQUETAS_VACIAS.has(nombre)) pila.push(nombre);
  };
  const cerrarCima = () => { salida.push(`</${pila.pop()}>`); };
  const cerrarHasta = nombre => {
    const i = pila.lastIndexOf(nombre);
    if (i !== -1) while (pila.length > i) cerrarCima();
  };
  // Cierra el <p>/<h2>/<h3>/<h4> abierto (y lo inline que contenga) antes de abrir un bloque
  const cerrarContenedorTexto = () => {
    for (let i = pila.length - 1; i >= 0; i--) {
      if (CONTENEDORES_TEXTO.has(pila[i])) { while (pila.length > i) cerrarCima(); return; }
    }
  };
  // Cierra el elemento más cercano de "objetivos" sin traspasar los "limites"
  const cerrarMasCercano = (objetivos, limites) => {
    for (let i = pila.length - 1; i >= 0; i--) {
      if (objetivos.includes(pila[i])) { while (pila.length > i) cerrarCima(); return; }
      if (limites.includes(pila[i])) return;
    }
  };
  const prepararBloque = () => {
    cerrarContenedorTexto();
    const top = cima();
    if (top === 'ul' || top === 'ol') abrir('li');
    else if (top === 'table' || top === 'thead' || top === 'tbody') { abrir('tr'); abrir('td'); }
    else if (top === 'tr') abrir('td');
  };
  const asegurarContexto = () => {
    if (pila.includes('pre')) return;
    const top = cima();
    if (top === undefined || top === 'blockquote') abrir('p');
    else if (SIN_TEXTO_DIRECTO.has(top)) prepararBloque();
  };
  const asegurarFila = () => {
    if (cima() === 'tr') return;
    if (!pila.includes('table')) abrir('table');
    const top = cima();
    if (top === 'table' || top === 'thead' || top === 'tbody') abrir('tr');
  };

  const procesarTexto = texto => {
    if (!texto) return;
    const dentroPre = pila.includes('pre');
    const seguro = texto
      .replace(/&(?!#?[a-zA-Z0-9]+;)/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    if (!seguro.trim()) {
      if (dentroPre) salida.push(seguro);
      else salida.push(!cima() || SIN_TEXTO_DIRECTO.has(cima()) || cima() === 'blockquote' ? '\n' : ' ');
      return;
    }
    asegurarContexto();
    salida.push(seguro);
  };

  const manejarApertura = (nombre, atributos) => {
    switch (nombre) {
      case 'br':
        if (cima() && !SIN_TEXTO_DIRECTO.has(cima()) && cima() !== 'blockquote') salida.push('<br>');
        return;
      case 'hr':
        cerrarContenedorTexto();
        if (!cima() || cima() === 'li' || cima() === 'blockquote') salida.push('<hr>');
        return;
      case 'li':
        cerrarContenedorTexto();
        cerrarMasCercano(['li'], ['ul', 'ol']);
        if (cima() !== 'ul' && cima() !== 'ol' && !pila.includes('ul') && !pila.includes('ol')) abrir('ul');
        abrir('li');
        return;
      case 'thead':
      case 'tbody':
        cerrarContenedorTexto();
        cerrarMasCercano(['thead', 'tbody'], ['table']);
        if (!pila.includes('table')) abrir('table');
        abrir(nombre);
        return;
      case 'tr':
        cerrarContenedorTexto();
        cerrarMasCercano(['tr'], ['thead', 'tbody', 'table']);
        if (!pila.includes('table')) abrir('table');
        abrir('tr');
        return;
      case 'td':
      case 'th':
        cerrarContenedorTexto();
        cerrarMasCercano(['td', 'th'], ['tr', 'table']);
        asegurarFila();
        abrir(nombre);
        return;
      case 'a': {
        const attrs = construirAtributosEnlace(atributos);
        if (attrs === null) return; // enlace no seguro: se conserva el texto, sin enlace
        asegurarContexto();
        cerrarHasta('a'); // no se anidan enlaces
        abrir('a', attrs);
        return;
      }
      case 'strong':
      case 'em':
      case 'code':
        asegurarContexto();
        abrir(nombre);
        return;
      default: // p, h2, h3, h4, ul, ol, blockquote, pre, table
        prepararBloque();
        abrir(nombre);
    }
  };

  const manejarCierre = nombre => {
    if (ETIQUETAS_VACIAS.has(nombre)) return;
    cerrarHasta(nombre);
  };

  const RE_ETIQUETA = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/g;
  let ultimo = 0;
  let m;
  while ((m = RE_ETIQUETA.exec(html)) !== null) {
    procesarTexto(html.slice(ultimo, m.index));
    ultimo = RE_ETIQUETA.lastIndex;

    const original = m[2].toLowerCase();
    const nombre = ALIAS_ETIQUETAS[original] || original;
    if (ETIQUETAS_PERMITIDAS.has(nombre)) {
      if (m[1] === '/') manejarCierre(nombre);
      else manejarApertura(nombre, m[3]);
    } else if (!ETIQUETAS_HTML_IGNORABLES.has(original)) {
      procesarTexto(m[0]); // marcador tipo <tema>: se muestra como texto
    }
  }
  procesarTexto(html.slice(ultimo));
  while (pila.length) cerrarCima();
  return salida.join('');
}

function limpiarHTMLArticulo(html) {
  let h = String(html ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F​﻿]/g, '')
    .replace(/<think>[\s\S]*?(?:<\/think>|$)/gi, '');

  h = desenvolverBloquesMarkdown(h);
  h = normalizarBloquesPre(h);
  h = h
    .replace(/<!--[\s\S]*?(?:-->|$)/g, '')
    .replace(/<![^>]*>/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '');
  for (const etiqueta of ETIQUETAS_A_ELIMINAR) {
    h = h.replace(new RegExp(`<${etiqueta}\\b[^>]*>[\\s\\S]*?(?:<\\/${etiqueta}\\s*>|$)`, 'gi'), '');
  }

  h = sanearFragmentoHTML(h);

  // Limpieza final: bloques vacíos y saltos de línea sobrantes
  for (let i = 0; i < 3; i++) {
    h = h.replace(/<(p|li|h2|h3|h4|strong|em|blockquote|ul|ol)>(?:\s|&nbsp;|<br>)*<\/\1>/gi, '');
    h = h.replace(/<a\b[^>]*>(?:\s|&nbsp;|<br>)*<\/a>/gi, '');
  }
  h = h
    .replace(/\s+(<\/(?:p|li|h2|h3|h4|blockquote)>)/gi, '$1')
    .replace(/(<(?:p|li|td|th)>)\s*(?:<br>\s*)+/gi, '$1')
    .replace(/(?:\s*<br>)+\s*(<\/(?:p|li|td|th)>)/gi, '$1')
    .replace(/(?:<br>\s*){3,}/gi, '<br><br>');
  return h.trim();
}

// Valida y normaliza lo que devuelve la IA. Devuelve null si no es publicable.
function validarArticulo(json) {
  if (!json || typeof json !== 'object') return null;

  const contenido = limpiarHTMLArticulo(json.contenido_html);
  const titulo = limpiarTextoPlano(json.titulo);
  if (!titulo || contenido.length <= MIN_CARACTERES_HTML) return null;
  if ((contenido.match(/<h2>/g) || []).length < 2 || (contenido.match(/<p>/g) || []).length < 3) return null;

  let descripcion = limpiarTextoPlano(json.meta_description);
  if (descripcion.length < 70) {
    const primerParrafo = contenido.match(/<p>([\s\S]*?)<\/p>/i);
    descripcion = extraerTexto(primerParrafo ? primerParrafo[1] : contenido);
  }

  return {
    titulo: cortarTextoLimpio(titulo, 70, ''),
    categoria: cortarTextoLimpio(limpiarTextoPlano(json.categoria), 40) || 'Guía de Prompts',
    meta_description: cortarTextoLimpio(descripcion, 155),
    contenido_html: contenido
  };
}

// ============================================================
// PORTADA SVG (el título nunca se desborda ni se corta a mitad de palabra)
// ============================================================

// Reparte el texto en líneas de como máximo `maxChars` caracteres, siempre entre palabras.
// Si no cabe en `maxLineas`, recorta la última línea con "…".
function dividirEnLineas(texto, maxChars, maxLineas) {
  const palabras = String(texto || '').trim().split(/\s+/).filter(Boolean);
  const lineas = [];
  let actual = '';
  let truncado = false;

  for (const original of palabras) {
    const palabra = original.length > maxChars ? original.slice(0, maxChars - 1) + '…' : original;
    const candidata = actual ? `${actual} ${palabra}` : palabra;
    if (candidata.length <= maxChars) { actual = candidata; continue; }
    lineas.push(actual);
    if (lineas.length === maxLineas) { actual = ''; truncado = true; break; }
    actual = palabra;
  }
  if (actual) lineas.push(actual);

  if (truncado) {
    const ult = lineas[lineas.length - 1].replace(/[\s,;:.\-–—]+$/, '');
    lineas[lineas.length - 1] = ult.length + 1 <= maxChars ? `${ult}…` : cortarTextoLimpio(ult, maxChars - 1);
  }
  return { lineas, truncado };
}

function generarSVGPortada(categoria, titulo) {
  const ANCHO = 800;
  const MARGEN = 44;
  const ANCHO_UTIL = ANCHO - MARGEN * 2;

  // Categoría: píldora que se ajusta al texto
  const categoriaTxt = cortarTextoLimpio(limpiarTextoPlano(categoria) || 'Ingeniería de Prompts', 30).toUpperCase();
  const anchoPildora = Math.min(ANCHO_UTIL, Math.round(categoriaTxt.length * 9.4 + 36));

  // Título: se prueba de mayor a menor tamaño hasta que quepa en 3 líneas sin recortar.
  // 0,62 em por carácter es una estimación prudente que cubre también las fuentes serif de reserva.
  const tituloTxt = limpiarTextoPlano(titulo) || 'Guía de prompts';
  let tam = 32;
  let lineas = [];
  for (const candidato of [32, 28, 25]) {
    tam = candidato;
    const maxChars = Math.floor(ANCHO_UTIL / (tam * 0.62));
    const r = dividirEnLineas(tituloTxt, maxChars, 3);
    lineas = r.lineas;
    if (!r.truncado) break;
  }

  const interlineado = Math.round(tam * 1.28);
  const yTitulo = 118;
  const yUltima = yTitulo + (lineas.length - 1) * interlineado;
  const ySubtitulo = yUltima + 40;
  const yBarra = ySubtitulo + 26;
  const yFormula = yBarra + 48;
  const alto = Math.max(280, yFormula + 34);

  const tspans = lineas
    .map((linea, i) => `<tspan x="${MARGEN}" y="${yTitulo + i * interlineado}">${escaparHTML(linea)}</tspan>`)
    .join('');

  return `<svg class="portada" viewBox="0 0 ${ANCHO} ${alto}" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="mpFondo" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#1b2535"/>
        <stop offset="55%" stop-color="#263650"/>
        <stop offset="100%" stop-color="#1a2331"/>
      </linearGradient>
      <linearGradient id="mpAcento" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#7cc7f2"/>
        <stop offset="100%" stop-color="#f3c35b"/>
      </linearGradient>
    </defs>
    <rect width="${ANCHO}" height="${alto}" fill="url(#mpFondo)"/>
    <circle cx="710" cy="58" r="130" fill="#7cc7f2" fill-opacity="0.07"/>
    <circle cx="105" cy="${alto - 45}" r="105" fill="#f3c35b" fill-opacity="0.06"/>
    <rect x="${MARGEN}" y="34" width="${anchoPildora}" height="28" rx="14" fill="#2b3b55" stroke="#7cc7f2" stroke-width="1"/>
    <text x="${MARGEN + anchoPildora / 2}" y="53" fill="#a9dcf7" font-family="system-ui,-apple-system,'Segoe UI',sans-serif" font-size="12" font-weight="700" letter-spacing="0.6" text-anchor="middle">${escaparHTML(categoriaTxt)}</text>
    <text fill="#f1f5fa" font-family="Georgia,'Times New Roman',serif" font-size="${tam}" font-weight="700">${tspans}</text>
    <text x="${MARGEN}" y="${ySubtitulo}" fill="#a6b4c8" font-family="system-ui,-apple-system,'Segoe UI',sans-serif" font-size="17">Guía práctica paso a paso · MejorPrompts.es</text>
    <rect x="${MARGEN}" y="${yBarra}" width="210" height="4" rx="2" fill="url(#mpAcento)"/>
    <text x="${MARGEN}" y="${yFormula}" fill="#f3c35b" font-family="ui-monospace,Menlo,Consolas,monospace" font-size="13.5" font-weight="700">⚡ ROL + CONTEXTO + TAREA + FORMATO</text>
  </svg>`;
}

// ============================================================
// ESTILOS (paleta pizarra suave, pensada para lectura larga)
// ============================================================
const FAVICON = `<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ctext y='.9em' font-size='90'%3E%E2%9A%A1%3C/text%3E%3C/svg%3E">`;

const CSS_BASE = `
    :root { color-scheme: dark; --bg: #1e2735; --bg-glow: #2c3b54; --surface: #273346; --surface-2: #33445d; --border: #40536f; --accent: #7cc7f2; --gold: #f3c35b; --success: #10b981; --text: #f1f5fa; --ink: #dce4ef; --muted: #a6b4c8; --code-bg: #1c2533; --code-border: #46597a; --serif: ui-serif, Georgia, 'Times New Roman', serif; --sans: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; --mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    *, *::before, *::after { box-sizing: border-box; }
    html { -webkit-text-size-adjust: 100%; text-size-adjust: 100%; }
    body { margin: 0; font-family: var(--sans); background-color: var(--bg); background-image: radial-gradient(circle at 50% 0%, var(--bg-glow) 0%, var(--bg) 60%); background-repeat: no-repeat; color: var(--ink); line-height: 1.75; min-height: 100vh; display: flex; flex-direction: column; overflow-x: hidden; -webkit-font-smoothing: antialiased; }
    .wrap { width: 100%; max-width: 820px; margin: 0 auto; padding: 0 18px; min-width: 0; }
    .bar { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; padding: 16px 0; border-bottom: 1px solid rgba(255,255,255,0.09); margin-bottom: 26px; }
    .brand-group { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .brand { font-family: var(--serif); font-size: 1.3rem; font-weight: 700; color: var(--text); text-decoration: none; }
    .brand span { color: var(--accent); }
    .btn-back { background: var(--surface-2); color: var(--ink); font-size: 0.84rem; font-weight: 700; padding: 7px 13px; border-radius: 8px; text-decoration: none; border: 1px solid var(--border); }
    .btn-back:hover { color: #ffffff; border-color: var(--accent); }
    a:focus-visible { outline: 2px solid var(--accent); outline-offset: 3px; border-radius: 4px; }
    footer { margin-top: auto; padding: 24px 0; border-top: 1px solid rgba(255,255,255,0.09); color: var(--muted); font-size: 0.8rem; text-align: center; }
`;

const CSS_ARTICULO = `
    .btn-top-courses { background: linear-gradient(135deg, var(--gold) 0%, #d99a26 100%); color: #1c2533; font-size: 0.82rem; font-weight: 800; padding: 7px 14px; border-radius: 999px; text-decoration: none; }

    article.post-card { background: var(--surface); border: 1px solid var(--border); border-radius: 18px; padding: 36px 32px 32px; margin-bottom: 28px; box-shadow: 0 14px 30px -16px rgba(0,0,0,0.4); min-width: 0; }
    .meta-row { display: flex; gap: 8px 14px; align-items: center; flex-wrap: wrap; font-size: 0.84rem; color: var(--muted); margin-bottom: 14px; }
    .cat-pill { background: rgba(124, 199, 242, 0.14); color: #a9dcf7; border: 1px solid rgba(124, 199, 242, 0.35); padding: 3px 10px; border-radius: 999px; font-weight: 700; }
    h1 { font-family: var(--serif); font-size: clamp(1.7rem, 3.5vw, 2.3rem); line-height: 1.25; margin: 0 0 22px; color: var(--text); overflow-wrap: anywhere; text-wrap: balance; }
    .portada { display: block; width: 100%; height: auto; border-radius: 12px; border: 1px solid var(--border); margin: 0 0 30px; }

    .post-body { max-width: 68ch; margin: 0 auto; font-size: 1.0625rem; line-height: 1.8; color: var(--ink); overflow-wrap: break-word; min-width: 0; }
    .post-body > :first-child { margin-top: 0; }
    .post-body p { margin: 0 0 1.4rem; color: var(--ink); line-height: 1.8; text-wrap: pretty; }
    .post-body h2 { font-family: var(--serif); font-size: 1.5rem; color: var(--accent); margin: 3.2rem 0 1.1rem; line-height: 1.3; overflow-wrap: anywhere; text-wrap: balance; }
    .post-body h3 { font-size: 1.17rem; color: var(--text); margin: 2.3rem 0 0.8rem; line-height: 1.4; overflow-wrap: anywhere; text-wrap: balance; }
    .post-body h4 { font-size: 1.05rem; color: var(--text); margin: 1.9rem 0 0.6rem; line-height: 1.4; }
    .post-body ul, .post-body ol { margin: 0.4rem 0 1.9rem; padding-left: 1.5rem; color: var(--ink); }
    .post-body li { margin-bottom: 0.7rem; line-height: 1.75; padding-left: 0.2rem; }
    .post-body li::marker { color: var(--accent); }
    .post-body li > p { margin: 0 0 0.7rem; }
    .post-body li > ul, .post-body li > ol { margin: 0.6rem 0 0.4rem; }
    .post-body strong { color: #ffffff; }
    .post-body a { color: var(--accent); text-decoration: underline; text-underline-offset: 3px; overflow-wrap: anywhere; }
    .post-body a:hover { color: #ffffff; }
    .post-body hr { border: 0; border-top: 1px solid var(--border); margin: 2.6rem 0; }

    .post-body pre { background: var(--code-bg); border: 1px solid var(--code-border); border-left: 3px solid var(--accent); border-radius: 12px; padding: 16px 18px; margin: 1.8rem 0 2rem; font-family: var(--mono); font-size: 0.9rem; line-height: 1.65; color: #eaf0f8; white-space: pre-wrap; overflow-wrap: anywhere; word-break: break-word; overflow-x: hidden; max-width: 100%; tab-size: 2; }
    .post-body pre code { display: block; background: none; border: 0; padding: 0; margin: 0; font: inherit; color: inherit; white-space: inherit; overflow-wrap: inherit; word-break: inherit; }
    .post-body code { font-family: var(--mono); font-size: 0.92em; overflow-wrap: anywhere; word-break: break-word; }
    .post-body :not(pre) > code { background: rgba(124, 199, 242, 0.13); color: #f2f6fb; padding: 0.12em 0.4em; border-radius: 5px; }

    .post-body blockquote { border-left: 3px solid var(--gold); background: rgba(243, 195, 91, 0.09); margin: 2rem 0; padding: 14px 20px; border-radius: 0 10px 10px 0; color: #fbefd0; }
    .post-body blockquote p { color: inherit; margin: 0 0 0.8rem; }
    .post-body blockquote > :last-child { margin-bottom: 0; }

    .post-body table { width: 100%; border-collapse: collapse; table-layout: fixed; margin: 1.8rem 0; font-size: 0.95rem; line-height: 1.6; }
    .post-body th, .post-body td { border: 1px solid var(--border); padding: 9px 11px; text-align: left; vertical-align: top; overflow-wrap: anywhere; word-break: break-word; }
    .post-body th { background: var(--surface-2); color: var(--text); }

    .cta-box { background: linear-gradient(135deg, #2a3b57 0%, #212d42 100%); border: 2px solid var(--gold); border-radius: 16px; padding: 24px; margin: 3rem 0 8px; text-align: center; }
    .cta-box h3 { font-family: var(--serif); font-size: 1.4rem; margin: 0 0 8px; color: var(--gold); overflow-wrap: anywhere; }
    .cta-box p { margin: 0 auto 16px; color: var(--muted); max-width: 55ch; font-size: 0.95rem; line-height: 1.65; }
    .cta-btn { display: inline-block; background: var(--success); color: #042f1e; font-weight: 800; padding: 14px 24px; border-radius: 10px; text-decoration: none; font-size: 1rem; }

    .ad-inline { margin: 22px 0; text-align: center; }
    .ad-label { font-size: 0.6rem; text-transform: uppercase; color: var(--muted); opacity: 0.7; margin-bottom: 4px; }
    #banner-cpm { width: 100%; max-width: 728px; height: 90px; margin: 0 auto; background: rgba(39, 51, 70, 0.6); border: 1px dashed rgba(255,255,255,0.12); border-radius: 8px; overflow: hidden; display: flex; align-items: center; justify-content: center; }

    .related-box { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 20px; margin-bottom: 24px; }
    .related-box h3 { margin: 0 0 12px; font-size: 1.05rem; color: var(--accent); }
    .related-box ul { list-style: none; padding: 0; margin: 0; display: grid; gap: 10px; }
    .related-box a { color: var(--text); text-decoration: none; font-weight: 600; font-size: 0.93rem; line-height: 1.5; overflow-wrap: anywhere; }
    .related-box a:hover { color: var(--accent); }

    @media (max-width: 600px) {
      .wrap { padding: 0 14px; }
      article.post-card { padding: 24px 16px 22px; border-radius: 14px; }
      .post-body { font-size: 1.03rem; }
      .post-body h2 { font-size: 1.3rem; margin-top: 2.7rem; }
      .post-body pre { padding: 14px; font-size: 0.86rem; }
      .post-body table { font-size: 0.88rem; }
      .portada { margin-bottom: 24px; }
    }
`;

const CSS_INDICE = `
    .wrap { max-width: 960px; }
    .hero { text-align: center; margin-bottom: 34px; }
    .hero h1 { font-family: var(--serif); font-size: clamp(1.8rem, 4vw, 2.5rem); line-height: 1.25; margin: 0 0 10px; color: var(--text); overflow-wrap: anywhere; }
    .hero p { color: var(--muted); max-width: 60ch; margin: 0 auto; line-height: 1.7; }
    .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 290px), 1fr)); gap: 18px; margin-bottom: 40px; }
    .post-item { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; padding: 22px; display: flex; flex-direction: column; min-width: 0; transition: transform .2s, border-color .2s; }
    .post-item:hover { transform: translateY(-3px); border-color: var(--accent); }
    .post-meta { font-size: 0.8rem; color: #a9dcf7; font-weight: 700; margin-bottom: 8px; }
    .post-item h2 { font-family: var(--serif); font-size: 1.25rem; margin: 0 0 10px; line-height: 1.35; overflow-wrap: anywhere; }
    .post-item h2 a { color: var(--text); text-decoration: none; }
    .post-item h2 a:hover { color: var(--accent); }
    .post-item p { color: var(--muted); font-size: 0.92rem; line-height: 1.65; flex-grow: 1; margin: 0 0 16px; overflow-wrap: anywhere; }
    .read-more { color: var(--gold); font-weight: 800; text-decoration: none; font-size: 0.88rem; }
    .read-more:hover { text-decoration: underline; text-underline-offset: 3px; }
    @media (max-width: 600px) { .wrap { padding: 0 14px; } }
    @media (prefers-reduced-motion: reduce) { .post-item { transition: none; } .post-item:hover { transform: none; } }
`;

// ============================================================
// PLANTILLA HTML DEL ARTÍCULO (LECTURA CÓMODA EN PANTALLA)
// ============================================================
function construirHTMLArticulo(post, fecha, enlacesRelacionados) {
  const cuerpoLimpio = limpiarHTMLArticulo(post.contenido_html);
  const titulo = limpiarTextoPlano(post.titulo);
  const descripcion = limpiarTextoPlano(post.meta_description);
  const categoria = limpiarTextoPlano(post.categoria) || 'Guía de Prompts';

  const tituloSeguro = escaparHTML(titulo);
  const descSegura = escaparHTML(descripcion);
  const categoriaSegura = escaparHTML(categoria);
  const fechaSegura = escaparHTML(fecha);
  const urlCanonica = `${SITE_URL}/blog/${post.slug}.html`;
  const svgPortada = generarSVGPortada(categoria, titulo);

  const palabras = extraerTexto(cuerpoLimpio).split(' ').filter(Boolean).length;
  const minutos = Math.max(1, Math.round(palabras / 220));

  // Datos estructurados (los "<" se escapan para que nada pueda cerrar el <script>)
  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: titulo,
    description: descripcion,
    inLanguage: 'es-ES',
    datePublished: fecha,
    dateModified: fecha,
    mainEntityOfPage: { '@type': 'WebPage', '@id': urlCanonica },
    author: { '@type': 'Organization', name: 'MejorPrompts.es', url: SITE_URL },
    publisher: { '@type': 'Organization', name: 'MejorPrompts.es', url: SITE_URL }
  }).replace(/</g, '\\u003c');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <meta name="theme-color" content="#1e2735">
  <title>${tituloSeguro} | MejorPrompts.es</title>
  <meta name="description" content="${descSegura}">
  <link rel="canonical" href="${escaparHTML(urlCanonica)}">
  <meta property="og:title" content="${tituloSeguro}">
  <meta property="og:description" content="${descSegura}">
  <meta property="og:type" content="article">
  <meta property="og:url" content="${escaparHTML(urlCanonica)}">
  <meta property="og:site_name" content="MejorPrompts.es">
  <meta property="og:locale" content="es_ES">
  <meta property="article:published_time" content="${fechaSegura}">
  <meta name="twitter:card" content="summary">
  ${FAVICON}
  <script type="application/ld+json">${jsonLd}</script>
  <style>${CSS_BASE}${CSS_ARTICULO}  </style>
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
          <span>📅 <time datetime="${fechaSegura}">${escaparHTML(formatearFecha(fecha))}</time></span>
          <span>⏱️ Lectura: ${minutos} min</span>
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
  const tarjetasHTML = posts
    .filter(p => p && p.slug && p.titulo)
    .map(p => {
      const enlace = `/blog/${escaparHTML(p.slug)}.html`;
      return `
    <article class="post-item">
      <div class="post-meta"><span>${escaparHTML(limpiarTextoPlano(p.categoria) || 'Guía de Prompts')}</span> · <time datetime="${escaparHTML(p.fecha)}">${escaparHTML(formatearFecha(p.fecha))}</time></div>
      <h2><a href="${enlace}">${escaparHTML(limpiarTextoPlano(p.titulo))}</a></h2>
      <p>${escaparHTML(limpiarTextoPlano(p.meta_description))}</p>
      <a href="${enlace}" class="read-more">Leer guía completa →</a>
    </article>`;
    })
    .join('\n');

  const descripcionIndice = 'Guías prácticas, plantillas y trucos reales para escribir mejores prompts en ChatGPT, DeepSeek, Claude y Gemini.';
  const urlIndice = `${SITE_URL}/blog/index.html`;

  const htmlIndex = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="dark">
  <meta name="theme-color" content="#1e2735">
  <title>Blog de Ingeniería de Prompts e IA Práctica | MejorPrompts.es</title>
  <meta name="description" content="${escaparHTML(descripcionIndice)}">
  <link rel="canonical" href="${urlIndice}">
  <meta property="og:title" content="Blog de Ingeniería de Prompts e IA Práctica | MejorPrompts.es">
  <meta property="og:description" content="${escaparHTML(descripcionIndice)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${urlIndice}">
  <meta property="og:locale" content="es_ES">
  ${FAVICON}
  <style>${CSS_BASE}${CSS_INDICE}  </style>
</head>
<body>
  <div class="wrap">
    <nav class="bar">
      <a href="/index.html" class="brand">⚡ Mejor<span>Prompts</span>.es</a>
      <div style="display:flex;gap:10px;flex-wrap:wrap;">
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
// POSTS.JSON Y SITEMAP
// ============================================================
function leerPostsExistentes(metaPath) {
  if (!fs.existsSync(metaPath)) return [];
  let datos;
  try {
    datos = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  } catch (err) {
    // Abortar es mejor que empezar de cero y perder todo el historial de artículos
    throw new Error(`posts.json está corrupto (${err.message}). Corrígelo antes de volver a ejecutar el script.`);
  }
  if (!Array.isArray(datos)) throw new Error('posts.json debe contener un array de artículos.');
  return datos.filter(p => p && typeof p === 'object');
}

function actualizarSitemap(slug, fecha) {
  if (!fs.existsSync(SITEMAP_PATH)) return;
  let sitemap = fs.readFileSync(SITEMAP_PATH, 'utf8');
  const original = sitemap;
  let entradas = '';

  if (!sitemap.includes(`${SITE_URL}/blog/index.html`)) {
    entradas += `  <url>\n    <loc>${SITE_URL}/blog/index.html</loc>\n    <lastmod>${fecha}</lastmod>\n  </url>\n`;
  } else {
    // El índice cambia con cada artículo nuevo: se refresca su lastmod
    sitemap = sitemap.replace(
      /(<loc>https:\/\/mejorprompts\.es\/blog\/index\.html<\/loc>\s*<lastmod>)[^<]*(<\/lastmod>)/,
      (_, a, b) => `${a}${fecha}${b}`
    );
  }
  if (!sitemap.includes(`/blog/${slug}.html`)) {
    entradas += `  <url>\n    <loc>${SITE_URL}/blog/${slug}.html</loc>\n    <lastmod>${fecha}</lastmod>\n  </url>\n`;
  }
  if (entradas) sitemap = sitemap.replace('</urlset>', () => `${entradas}</urlset>`);
  if (sitemap !== original) fs.writeFileSync(SITEMAP_PATH, sitemap, 'utf8');
}

// ============================================================
// EJECUCIÓN PRINCIPAL
// ============================================================
async function main() {
  if (!fs.existsSync(BLOG_DIR)) fs.mkdirSync(BLOG_DIR, { recursive: true });

  const metaPath = path.join(BLOG_DIR, 'posts.json');
  const postsExistentes = leerPostsExistentes(metaPath);
  // Solo los 40 más recientes: evita que el prompt crezca sin límite con el tiempo
  const titulosPrevios = postsExistentes.slice(0, 40).map(p => p.titulo).join(' | ');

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
3. Incluye al menos 3 prompts reales y detallados listos para copiar y pegar dentro de etiquetas <pre><code>...</code></pre>. Dentro de ellos escribe los símbolos < y > como &lt; y &gt;.
4. Incluye un bloque <blockquote> con un consejo profesional de experto y una lista <ul> de errores frecuentes que evitar.
5. Enlaza de forma natural a nuestras herramientas gratuitas internas usando rutas relativas: <a href="/generador.html">generador inteligente de prompts</a>, <a href="/emails.html">generador de emails con IA</a> o <a href="/cv.html">creador de currículums</a>.
6. No repitas ninguno de estos títulos ya publicados: ${titulosPrevios || 'Ninguno aún'}.
7. Formato del contenido_html: HTML puro con las etiquetas <p>, <h2>, <h3>, <ul>, <ol>, <li>, <pre>, <code>, <blockquote>, <strong>, <em> y <a>. No uses Markdown ni bloques de código con comillas invertidas, no incluyas <h1>, <html>, <body>, <style> ni <script>, y cierra todas las etiquetas. Dentro del JSON escapa las comillas dobles (\\") y los saltos de línea (\\n).`;

  const resultado = await llamarCascadaIA(systemPrompt, userPrompt);
  const slugFinal = elegirSlugLibre(generarSlug(resultado.titulo), postsExistentes);
  resultado.slug = slugFinal;
  resultado.fecha = fecha;

  // Bloque de enlaces internos a artículos anteriores
  const relacionados = postsExistentes.filter(p => p.slug && p.titulo).slice(0, 4);
  const enlacesHTML = relacionados.length > 0
    ? `<aside class="related-box"><h3>📚 Sigue aprendiendo en MejorPrompts.es</h3><ul>${relacionados.map(r => `<li><a href="/blog/${escaparHTML(r.slug)}.html">→ ${escaparHTML(limpiarTextoPlano(r.titulo))}</a></li>`).join('')}</ul></aside>`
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
  actualizarSitemap(slugFinal, fecha);

  console.log(`🎉 Artículo publicado correctamente en /blog/${slugFinal}.html`);
}

if (require.main === module) {
  main().catch(err => {
    console.error('❌ Error fatal:', err);
    process.exit(1);
  });
}

module.exports = {
  limpiarYParsearJSON,
  limpiarHTMLArticulo,
  validarArticulo,
  generarSVGPortada,
  dividirEnLineas,
  generarSlug,
  construirHTMLArticulo,
  actualizarIndiceBlog
};
