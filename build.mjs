// Turns articles/*.md into a static site in dist/. Skips drafts and articles dated in the future.
import fs from 'node:fs';
import {marked} from 'marked';
import hljs from 'highlight.js';
import YAML from 'yaml';

const site = JSON.parse(fs.readFileSync('blog.json', 'utf8'));
const url = (process.env.SITE_URL || 'http://localhost:8080').replace(/\/$/, '');
const base = new URL(url + '/').pathname;
const today = new Date().toISOString().slice(0, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nice = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-US', {timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric'});

marked.use({renderer: {
  code({text, lang}) {
    if (lang === 'mermaid') return `<div class="flow"><pre class="mermaid">${esc(text)}</pre></div>`;
    const html = lang && hljs.getLanguage(lang) ? hljs.highlight(text, {language: lang}).value : esc(text);
    return `<pre tabindex="0"><code>${html}</code></pre>`;
  }
}});

const seen = new Set(), articles = [];
for (const file of fs.readdirSync('articles').filter(f => f.endsWith('.md')).sort()) {
  const m = fs.readFileSync('articles/' + file, 'utf8').replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: no front matter`);
  const a = YAML.parse(m[1]);
  for (const k of ['title', 'slug', 'date', 'category', 'summary']) if (!a[k]) throw new Error(`${file}: "${k}" is missing`);
  a.date = String(a.date);
  if (!/^\d{4}-\d\d-\d\d$/.test(a.date)) throw new Error(`${file}: date must be YYYY-MM-DD`);
  if (!/^[a-z0-9-]+$/.test(a.slug) || seen.has(a.slug)) throw new Error(`${file}: slug is invalid or already used`);
  seen.add(a.slug);
  if (a.draft || a.date > today) { console.log(`skipped ${file} (${a.draft ? 'draft' : 'dated ' + a.date})`); continue; }
  a.html = marked.parse(m[2]).replace(/<table>/g, '<div class="scroll"><table>').replace(/<\/table>/g, '</table></div>');
  a.url = `${url}/articles/${a.slug}/`;
  a.text = [a.title, a.summary, a.category, ...(a.tags || [])].join(' ').toLowerCase();
  articles.push(a);
}
articles.sort((a, b) => b.date.localeCompare(a.date));

const preview = topic => ({AI: 'preview-ai', Automation: 'preview-automation', Architecture: 'preview-architecture'})[topic] || 'preview';
const page = ({title, desc, link, body, type = 'website', extra = '', topic}) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(desc)}"><link rel="canonical" href="${link}">
<meta property="og:type" content="${type}"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${link}"><meta property="og:site_name" content="${esc(site.name)}"><meta property="og:image" content="${url}/assets/${preview(topic)}.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta name="twitter:card" content="summary_large_image">${extra}
<link rel="alternate" type="application/rss+xml" title="${esc(site.name)}" href="${url}/feed.xml">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:ital,wght@0,400;0,600;1,400&display=swap"><link rel="stylesheet" href="${base}assets/style.css">
</head><body><header><div class="wrap"><a id="brand" href="${base}">${esc(site.name)}</a><a class="nav" href="${base}#about">About</a><a class="nav" href="${base}feed.xml">RSS</a></div></header>
<main>${body}</main><footer><div class="wrap">Copyright ${today.slice(0, 4)} ${esc(site.author)}</div></footer></body></html>`;
const write = (p, s) => { fs.mkdirSync('dist/' + p.split('/').slice(0, -1).join('/'), {recursive: true}); fs.writeFileSync('dist/' + p, s); };

fs.rmSync('dist', {recursive: true, force: true});
fs.cpSync('assets', 'dist/assets', {recursive: true});
const topics = [...new Set(articles.map(a => a.category))];
const list = articles.map(a => `<a class="item" data-topic="${esc(a.category)}" data-text="${esc(a.text)}" href="${base}articles/${a.slug}/"><div><h2>${esc(a.title)}</h2><p>${esc(a.summary)}</p></div><div class="meta"><b>${esc(a.category)}</b>${nice(a.date)}</div></a>`).join('');
write('index.html', page({title: site.name, desc: site.headline, link: url + '/', body: `<div class="wrap intro"><h1>${esc(site.headline)}</h1></div>${fs.readFileSync('figures/opening.html', 'utf8')}
<div class="wrap">${articles.length ? `<div class="tools"><div class="chips">${['All', ...topics].map((t, i) => `<button data-t="${esc(t)}" aria-pressed="${!i}">${esc(t)}</button>`).join('')}</div><input id="q" type="search" placeholder="Search articles" aria-label="Search articles"></div>${list}<p id="none" class="empty" hidden>Nothing matches. Try another word or topic.</p>` : '<div class="empty"><h2>First article coming soon</h2></div>'}</div>
${fs.readFileSync('figures/plates.html', 'utf8')}
<section id="about"><div class="wrap"><div><h2>About</h2><p>${esc(site.about)}</p></div></div></section>
<script>{const q=document.getElementById('q'),b=[...document.querySelectorAll('[data-t]')];let t='All';const go=()=>{let n=0;for(const i of document.querySelectorAll('.item')){i.hidden=!((t==='All'||i.dataset.topic===t)&&i.dataset.text.includes(q.value.trim().toLowerCase()));n+=!i.hidden}document.getElementById('none').hidden=n>0};if(q){q.oninput=go;b.forEach(x=>x.onclick=()=>{t=x.dataset.t;b.forEach(y=>y.setAttribute('aria-pressed',y===x));go()})}}</script>`}));

for (const a of articles) write(`articles/${a.slug}/index.html`, page({title: a.title, desc: a.summary, link: a.url, type: 'article', topic: a.category,
  extra: `<meta property="article:published_time" content="${a.date}"><meta name="author" content="${esc(site.author)}">`,
  body: `<article><a href="${base}">All articles</a><h1>${esc(a.title)}</h1><p class="lede">${esc(a.summary)}</p><div class="by"><span>${esc(site.author)}</span><span>${nice(a.date)}</span><span>${esc(a.category)}</span></div><div class="prose">${a.html}</div>
<p style="margin-top:40px"><a class="btn" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(a.url)}">Share on LinkedIn</a></p></article>${a.html.includes('class="mermaid"') ? `
<script src="https://cdn.jsdelivr.net/npm/mermaid@11.17.2/dist/mermaid.min.js"></script><script>mermaid.initialize({startOnLoad:false,securityLevel:'strict',theme:'base',flowchart:{useMaxWidth:false},sequence:{useMaxWidth:false},themeVariables: {fontFamily: '"EB Garamond", Garamond, serif', fontSize: '19px', primaryColor: '#ffffff', primaryBorderColor: '#1d1d1f', primaryTextColor: '#1d1d1f', lineColor: '#1d1d1f', edgeLabelBackground: '#ffffff', secondaryColor: '#f5f5f7', tertiaryColor: '#f5f5f7', clusterBkg: '#f5f5f7', clusterBorder: '#f5f5f7'}});document.fonts.load('19px "EB Garamond"').catch(()=>{}).then(()=>mermaid.run())</script>` : ''}`}));
write('404.html', page({title: 'Page not found', desc: site.headline, link: url + '/', body: `<article><h1>This page is not here</h1><p><a href="${base}">See all articles</a></p></article>`}));
write('feed.xml', `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(site.name)}</title><link>${url}/</link><description>${esc(site.headline)}</description>${articles.map(a => `<item><title>${esc(a.title)}</title><link>${a.url}</link><guid>${a.url}</guid><pubDate>${new Date(a.date + 'T00:00:00Z').toUTCString()}</pubDate><description>${esc(a.summary)}</description></item>`).join('')}</channel></rss>`);
write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[url + '/', ...articles.map(a => a.url)].map(u => `<url><loc>${u}</loc></url>`).join('')}</urlset>`);
console.log(`built ${articles.length} articles for ${url}`);
