// Builds landing/learn/ (hub + six static module pages) from tools/learn/modules.json.
// Run from the repo root:  node tools/learn/build-learn.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const out = path.join(root, "landing", "learn");
const SITE = "https://stellartimelock.com";
const data = JSON.parse(fs.readFileSync(path.join(here, "modules.json"), "utf8"));
const headerTpl = fs.readFileSync(path.join(here, "header.tpl.html"), "utf8");
const footerTpl = fs.readFileSync(path.join(here, "footer.tpl.html"), "utf8");

function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function fmt(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}
function fill(tpl, vars) { return tpl.replace(/\{\{(\w+)\}\}/g, function (_, k) { if (!(k in vars)) throw new Error("missing var " + k); return vars[k]; }); }
function header(up, learnCurrent) {
  var h = fill(headerTpl, { up: up });
  return h.replace('<a href="' + up + 'learn/" aria-current="page">Learn</a>', '<a href="' + up + 'learn/" aria-current="page">Learn</a>');
}
function ld(obj) { return '<script type="application/ld+json">\n' + JSON.stringify(obj, null, 1).replace(/</g, "\\u003c") + "\n<\/script>"; }

/* ---------- validation ---------- */
const BAD = [/audit the contracts/i, /fully open[- ]source/i, /open-source app/i, /coming soon/i, /\bsoon\b/i, /built-in stake lockups?/i, /native stake lockups?/i];
const problems = [];
if (data.modules.length !== 6) problems.push("expected 6 modules");
let totalPages = 0, totalQ = 0;
data.modules.forEach(function (m) {
  totalPages += m.pages.length; totalQ += m.quiz.length;
  if (m.quiz.length !== m.pages.length) problems.push(m.id + ": quiz.length != pages.length");
  m.quiz.forEach(function (q, i) {
    if (q.page !== i + 1) problems.push(m.id + " q" + (i + 1) + ": page tag mismatch");
    if (!(q.answer >= 0 && q.answer < q.options.length)) problems.push(m.id + " q" + (i + 1) + ": bad answer index");
    if (!q.why) problems.push(m.id + " q" + (i + 1) + ": no explanation");
  });
  JSON.stringify(m).split(/(?<=[.!?])\s+/).forEach(function (s) { BAD.forEach(function (re) { if (re.test(s)) problems.push(m.id + ": forbidden phrase " + re + " in: " + s.slice(0, 80)); }); });
});
if (totalPages !== 19 || totalQ !== 19) problems.push("expected 19 pages and 19 questions, got " + totalPages + "/" + totalQ);
if (problems.length) { console.error("VALIDATION FAILED\n- " + problems.join("\n- ")); process.exit(1); }

/* ---------- shared bits ---------- */
function metaBlock(o) {
  return [
    '<meta name="description" content="' + esc(o.description) + '" />',
    '<meta name="author" content="StellarTimeLock, LLC" />',
    '<meta name="robots" content="index, follow" />',
    '<meta name="theme-color" content="#05070d" />',
    '<link rel="canonical" href="' + o.url + '" />',
    '<meta property="og:type" content="' + o.ogType + '" />',
    '<meta property="og:site_name" content="StellarTimeLock" />',
    '<meta property="og:title" content="' + esc(o.ogTitle) + '" />',
    '<meta property="og:description" content="' + esc(o.description) + '" />',
    '<meta property="og:url" content="' + o.url + '" />',
    '<meta property="og:image" content="' + o.image + '" />',
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    '<meta property="og:image:alt" content="' + esc(o.imageAlt) + '" />',
    '<meta name="twitter:card" content="summary_large_image" />',
    '<meta name="twitter:title" content="' + esc(o.ogTitle) + '" />',
    '<meta name="twitter:description" content="' + esc(o.description) + '" />',
    '<meta name="twitter:image" content="' + o.image + '" />'
  ].join("\n  ");
}
const NOSCRIPT = '<noscript><style>body.learn .nav-links-bar{display:block !important}</style></noscript>';
const HEADSCRIPT = '<script>document.documentElement.classList.add("nav-js","lrn-js");<\/script>';
function head(o, up, ldBlock) {
  return [
    '<!doctype html>', '<html lang="en">', '<head>', '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '  <title>' + esc(o.title) + '</title>',
    '  ' + metaBlock(o),
    '  <link rel="icon" href="' + up + 'assets/logo.png" />',
    '  <link rel="stylesheet" href="' + up + 'assets/style.css" />',
    '  <link rel="stylesheet" href="' + up + 'learn/learn.css" />',
    '  ' + HEADSCRIPT, '  ' + NOSCRIPT,
    '  ' + ldBlock.replace(/\n/g, "\n  "), '</head>'
  ].join("\n");
}
function pill(m) { return m.pages.length + " pages &middot; " + m.quiz.length + "-Q quiz &middot; " + m.minutes + " min"; }
const ORBIT = '<svg class="orbit" viewBox="0 0 150 96" aria-hidden="true"><ellipse cx="75" cy="48" rx="68" ry="24" fill="none" stroke="#d4af37" stroke-opacity=".45" stroke-width="1.4" stroke-dasharray="3 5" transform="rotate(-18 75 48)"/><ellipse cx="75" cy="48" rx="44" ry="15" fill="none" stroke="#14b8a6" stroke-opacity=".5" stroke-width="1.2" transform="rotate(-18 75 48)"/><circle cx="75" cy="48" r="7" fill="#0d1525" stroke="#14b8a6" stroke-width="1.5"/><circle cx="128" cy="34" r="3.4" fill="#d4af37"/><circle cx="30" cy="58" r="2.4" fill="#e7ebf3"/></svg>';

/* ---------- hub ---------- */
function hubPage() {
  const s = data.seo, url = SITE + "/learn/";
  const title = s.hubTitle + " | StellarTimeLock";
  const course = {
    "@context": "https://schema.org", "@type": "Course", name: "Crypto Learning Modules", description: s.hubDescription, url: url,
    inLanguage: "en", educationalLevel: "Beginner", provider: { "@type": "Organization", name: "StellarTimeLock, LLC", url: SITE + "/" },
    hasPart: data.modules.map(function (m) { return { "@type": "LearningResource", name: m.title, url: m.url, teaches: m.seo.secondary.slice(0, 3).join(", "), educationalLevel: "Beginner", timeRequired: "PT" + m.minutes + "M", learningResourceType: "Lesson with quiz" }; })
  };
  const list = { "@context": "https://schema.org", "@type": "ItemList", name: "Crypto Learning Modules", itemListOrder: "https://schema.org/ItemListOrderAscending", numberOfItems: data.modules.length,
    itemListElement: data.modules.map(function (m, i) { return { "@type": "ListItem", position: i + 1, name: m.title, url: m.url }; }) };
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: "Learn", item: url } ] };
  const cards = data.modules.map(function (m) {
    return '<li><a class="mcard" data-slug="' + m.id + '" data-pages="' + m.pages.length + '" data-quiz="' + m.quiz.length + '" style="--accent:' + m.accent + '" href="' + m.id + '/">' +
      '<span class="mic" aria-hidden="true">' + m.icon + '</span><span class="mbody"><span class="mtop"><span class="mnum">Module ' + m.num + '</span><span class="chip" data-chip>Start</span></span>' +
      '<strong class="mtitle">' + esc(m.title) + '</strong><span class="mmeta">' + pill(m) + '</span><span class="mblurb">' + esc(m.blurb) + '</span></span></a></li>';
  }).join("\n      ");
  return [
    head({ title: title, description: s.hubDescription, url: url, ogType: "website", ogTitle: title, image: SITE + "/assets/og/learn-hub.png", imageAlt: "StellarTimeLock Learn: six plain-English crypto lessons" }, "../", ld([course, list, crumbs])),
    '<body class="learn learn-hubview">', header("../"),
    '<div class="lrn lrn-hub">',
    '  <main class="wrap" id="learn-hub">',
    '    <nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a> &rsaquo; <span aria-current="page">Learn</span></nav>',
    '    <div class="hub-head">' + ORBIT + '<h1>Crypto Learning Modules</h1><p class="lrn-lede">' + data.modules.length + ' short lessons. Quick pages, then a quiz. General education, not financial advice.</p></div>',
    '    <div class="hubtop"><div class="overall"><span id="lrn-overall">0 of ' + data.modules.length + ' done</span><span class="bar"><i id="lrn-overall-bar" style="width:0%"></i></span></div>',
    '      <a class="btn teal block continue" id="lrn-continue" href="' + data.modules[0].id + '/">&#9654; Start &middot; Module 1, Page 1</a></div>',
    '    <ol class="grid">', '      ' + cards, '    </ol>',
    '    <p class="hub-intro">New to crypto? ' + esc(s.hubDescription) + ' Topics include blockchain basics, how a crypto wallet and seed phrase work, memos and destination tags, time-lock vaults, stablecoins and slippage, and how to avoid crypto scams.</p>',
    '    <p class="hub-foot">General education, not financial advice. Progress is saved on this device.</p>',
    '  </main>', '</div>', fill(footerTpl, { up: "../" }), '</body>', '</html>', ''
  ].join("\n");
}

/* ---------- module page ---------- */
function pageHtml(p, i, m) {
  var h = '<section class="lpage" id="page-' + (i + 1) + '" data-page="' + (i + 1) + '" aria-labelledby="page-' + (i + 1) + '-title">';
  h += '<div class="card-title"><span class="em" aria-hidden="true">' + p.emoji + '</span><h2 id="page-' + (i + 1) + '-title">' + esc(p.title) + '</h2></div>';
  (p.body || []).forEach(function (b) { h += '<p class="lead">' + fmt(b) + '</p>'; });
  if (p.compare) {
    h += '<table class="cmp"><thead><tr>' + p.compare.cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join("") + '</tr></thead><tbody>';
    p.compare.rows.forEach(function (r) { h += '<tr>' + r.map(function (c, k) { return k === 0 ? '<th scope="row">' + esc(c) + '</th>' : '<td>' + esc(c) + '</td>'; }).join("") + '</tr>'; });
    h += '</tbody></table>';
  }
  if (p.facts && p.facts.length) h += '<ul class="facts">' + p.facts.map(function (f) { return '<li><span>' + fmt(f) + '</span></li>'; }).join("") + '</ul>';
  h += '<div class="take"><small>Key takeaway</small>' + fmt(p.takeaway) + '</div></section>';
  return h;
}
function quizHtml(m) {
  return m.quiz.map(function (q, i) {
    return '<article class="qitem" data-page="' + q.page + '" data-answer="' + q.answer + '"><span class="chip gold">From Page ' + q.page + '</span>' +
      '<h3 class="qtext">' + esc(q.q) + '</h3><ol class="qopts" type="A">' + q.options.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join("") + '</ol>' +
      '<details class="qans"><summary>Show answer</summary><p class="qwhy"><b>Answer ' + "ABCD".charAt(q.answer) + ": " + esc(q.options[q.answer]) + '.</b> <span class="qwhy-text">' + esc(q.why) + '</span></p></details></article>';
  }).join("\n");
}
function modulePage(m, idx) {
  const prev = data.modules[idx - 1] || null, next = data.modules[idx + 1] || null;
  const title = m.seo.title + " | StellarTimeLock";
  const lesson = { "@context": "https://schema.org", "@graph": [
    { "@type": "LearningResource", "@id": m.url + "#lesson", name: m.title, description: m.seo.description, url: m.url, inLanguage: "en", educationalLevel: "Beginner", timeRequired: "PT" + m.minutes + "M",
      learningResourceType: "Lesson with quiz", teaches: [m.seo.primary].concat(m.seo.secondary).join(", "),
      isPartOf: { "@type": "Course", name: "Crypto Learning Modules", url: SITE + "/learn/" }, provider: { "@type": "Organization", name: "StellarTimeLock, LLC", url: SITE + "/" }, image: m.seo.ogImage },
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: "Learn", item: SITE + "/learn/" }, { "@type": "ListItem", position: 3, name: m.title, item: m.url } ] } ] };
  const rail = data.modules.map(function (x) {
    return '<a class="rl' + (x.id === m.id ? " cur" : "") + '" data-slug="' + x.id + '" style="--accent:' + x.accent + '" href="../' + x.id + '/"' + (x.id === m.id ? ' aria-current="page"' : "") + '><span class="e" aria-hidden="true">' + x.icon + '</span><span>' + esc(x.title) + '</span><span class="st">' + x.num + '</span></a>';
  }).join("\n      ");
  const attrs = ' data-slug="' + m.id + '" data-num="' + m.num + '" data-title="' + esc(m.title) + '" data-icon="' + m.icon + '" data-accent="' + m.accent + '" data-url="' + m.url + '"' +
    (next ? ' data-next-slug="' + next.id + '" data-next-title="' + esc(next.title) + '" data-next-icon="' + next.icon + '"' : "");
  const modnav = '<nav class="modnav" aria-label="Modules">' + (prev ? '<a class="btn" href="../' + prev.id + '/">&larr; Module ' + prev.num + ": " + esc(prev.title) + '</a>' : '<a class="btn" href="../">&larr; All modules</a>') +
    (next ? '<a class="btn teal" href="../' + next.id + '/">Module ' + next.num + ": " + esc(next.title) + ' &rarr;</a>' : '<a class="btn gold" href="../">All modules &rarr;</a>') + '</nav>';
  return [
    head({ title: title, description: m.seo.description, url: m.url, ogType: "article", ogTitle: m.seo.title, image: m.seo.ogImage, imageAlt: "StellarTimeLock Learn, Module " + m.num + ": " + m.title }, "../../", ld(lesson)),
    '<body class="learn learn-readerview">', header("../../"),
    '<div class="lrn">',
    '<div class="reader" style="--accent:' + m.accent + '"' + attrs + '>',
    '  <aside class="rail" aria-label="All modules"><a class="btn block" href="../">&larr; All Modules</a><h3>Modules</h3>', '      ' + rail, '  </aside>',
    '  <div class="stagewrap">',
    '    <div class="mbar" id="lrn-mbar" hidden></div>',
    '    <main class="stage" id="lrn-stage" tabindex="-1">',
    '      <header class="modhead"><nav class="crumbs" aria-label="Breadcrumb"><a href="../../">Home</a> &rsaquo; <a href="../">Learn</a> &rsaquo; <span aria-current="page">Module ' + m.num + '</span></nav>',
    '        <p class="mnum-line">Module ' + m.num + ' of ' + data.modules.length + ' &middot; ' + pill(m) + '</p><h1>' + esc(m.title) + '</h1><p class="lrn-lede">' + esc(m.blurb) + '</p></header>',
    m.pages.map(function (p, i) { return pageHtml(p, i, m); }).join("\n"),
    '      <section class="qsec" id="quiz" aria-labelledby="quiz-title"><h2 id="quiz-title" class="qsec-title">Quick quiz: one question per page</h2><div class="qlist">', quizHtml(m), '</div><div class="qbody" id="lrn-qbody" hidden></div></section>',
    '      <section class="donesec stage done" id="done" hidden></section>',
    '      ' + modnav,
    '      <p class="disc">General education, not financial advice.</p>',
    '    </main>',
    '    <div class="pager" id="lrn-pager" hidden></div>',
    '  </div>', '</div>',
    '<div id="toast" class="toast" role="status" aria-live="polite" hidden></div>',
    '</div>', fill(footerTpl, { up: "../../" }), '</body>', '</html>', ''
  ].join("\n");
}

fs.writeFileSync(path.join(out, "index.html"), hubPage());
data.modules.forEach(function (m, i) {
  fs.mkdirSync(path.join(out, m.id), { recursive: true });
  fs.writeFileSync(path.join(out, m.id, "index.html"), modulePage(m, i));
});
console.log("built hub + " + data.modules.length + " modules (" + totalPages + " pages, " + totalQ + " questions)");
