// Builds landing/learn/ (hub, ten module pages and one static page per lesson) from tools/learn/modules.json,
// and refreshes the /learn/ entries in sitemap.xml, llms.txt and llms-full.txt.
// Run from the repo root:  node tools/learn/build-learn.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const out = path.join(root, "landing", "learn");
const SITE = "https://stellartimelock.com";
const PLAY = "https://play.google.com/store/apps/details?id=com.stellartimelock.v2";
const LASTMOD = "2026-12-14";
const data = JSON.parse(fs.readFileSync(path.join(here, "modules.json"), "utf8"));
const headerTpl = fs.readFileSync(path.join(here, "header.tpl.html"), "utf8");
const footerTpl = fs.readFileSync(path.join(here, "footer.tpl.html"), "utf8");

function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
function fmt(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
}
function plain(s) { return String(s).replace(/\*\*/g, "").replace(/\[([^\]]+)\]\([^)]+\)/g, "$1"); }
function fill(tpl, vars) { return tpl.replace(/\{\{(\w+)\}\}/g, function (_, k) { if (!(k in vars)) throw new Error("missing var " + k); return vars[k]; }); }
function header(up) { return fill(headerTpl, { up: up }); }
function ld(obj) { return '<script type="application/ld+json">\n' + JSON.stringify(obj, null, 1).replace(/</g, "\\u003c") + "\n<\/script>"; }

/* ---------- validation ---------- */
const BAD = [/audit the contracts/i, /fully open[- ]source/i, /open-source app/i, /coming soon/i, /\bsoon\b/i, /built-in stake lockups?/i, /native stake lockups?/i, /guaranteed? (profit|return)/i, /get rich/i, /to the moon/i];
const problems = [];
if (data.modules.length !== 10) problems.push("expected 10 modules");
const taken = new Set(data.modules.map(function (m) { return m.id; })), titles = new Set(), descs = new Set();
let totalPages = 0, totalQ = 0;
data.modules.forEach(function (m) {
  totalPages += m.pages.length; totalQ += m.quiz.length;
  if (m.quiz.length < 4 || m.quiz.length > 8) problems.push(m.id + ": quiz should have 4 to 8 questions");
  if (m.pages.length < 6) problems.push(m.id + ": fewer than 6 pages");
  m.pages.forEach(function (p, i) {
    var key = m.id + " p" + (i + 1);
    if (!p.slug || !/^[a-z0-9-]+$/.test(p.slug)) problems.push(key + ": bad slug");
    else if (taken.has(p.slug)) problems.push(key + ": duplicate slug " + p.slug); else taken.add(p.slug);
    if (!p.seoTitle || p.seoTitle.length > 62) problems.push(key + ": seoTitle missing or over 62 chars");
    else if (titles.has(p.seoTitle)) problems.push(key + ": duplicate title"); else titles.add(p.seoTitle);
    if (!p.seoDescription || p.seoDescription.length < 90 || p.seoDescription.length > 160) problems.push(key + ": description length " + (p.seoDescription || "").length);
    else if (descs.has(p.seoDescription)) problems.push(key + ": duplicate description"); else descs.add(p.seoDescription);
    if (!p.takeaway) problems.push(key + ": no takeaway");
    var words = JSON.stringify([p.body, p.facts, p.compare]).split(/\s+/).length;
    if (words > 150) problems.push(key + ": page too long for a short page (" + words + " words)");
  });
  m.quiz.forEach(function (q, i) {
    if (!(q.page >= 1 && q.page <= m.pages.length)) problems.push(m.id + " q" + (i + 1) + ": review page out of range");
    if (!(q.answer >= 0 && q.answer < q.options.length)) problems.push(m.id + " q" + (i + 1) + ": bad answer index");
    if (!q.why) problems.push(m.id + " q" + (i + 1) + ": no explanation");
  });
  JSON.stringify(m).split(/(?<=[.!?])\s+/).forEach(function (s) { BAD.forEach(function (re) { if (re.test(s)) problems.push(m.id + ": forbidden phrase " + re + " in: " + s.slice(0, 80)); }); });
  if (/lock and earn|lock & earn/i.test(JSON.stringify(m))) problems.push(m.id + ": mentions Lock and earn");
});
if (problems.length) { console.error("VALIDATION FAILED\n- " + problems.join("\n- ")); process.exit(1); }

/* ---------- shared bits ---------- */
const WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
function metaBlock(o) {
  return [
    '<meta name="description" content="' + esc(o.description) + '" />',
    '<meta name="author" content="StellarTimeLock, LLC" />',
    '<meta name="robots" content="index, follow, max-image-preview:large" />',
    '<meta name="theme-color" content="#05070d" />',
    '<link rel="canonical" href="' + o.url + '" />',
    '<meta property="og:type" content="' + o.ogType + '" />',
    '<meta property="og:site_name" content="StellarTimeLock" />',
    '<meta property="og:locale" content="en_US" />',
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
const HEADSCRIPT_LESSON = '<script>document.documentElement.classList.add("nav-js");<\/script>';
function head(o, up, ldBlock, lesson) {
  return [
    '<!doctype html>', '<html lang="en">', '<head>', '  <meta charset="utf-8" />',
    '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
    '  <title>' + esc(o.title) + '</title>',
    '  ' + metaBlock(o),
    '  <link rel="icon" href="' + up + 'assets/logo.png" />',
    '  <link rel="stylesheet" href="' + up + 'assets/style.css" />',
    '  <link rel="stylesheet" href="' + up + 'learn/learn.css" />',
    '  ' + (lesson ? HEADSCRIPT_LESSON : HEADSCRIPT), '  ' + NOSCRIPT,
    '  ' + ldBlock.replace(/\n/g, "\n  "), '</head>'
  ].join("\n");
}
function pill(m) { return m.pages.length + " pages &middot; " + m.quiz.length + "-Q quiz &middot; " + m.minutes + " min"; }
const ORBIT = '<svg class="orbit" viewBox="0 0 150 96" aria-hidden="true"><ellipse cx="75" cy="48" rx="68" ry="24" fill="none" stroke="#d4af37" stroke-opacity=".45" stroke-width="1.4" stroke-dasharray="3 5" transform="rotate(-18 75 48)"/><ellipse cx="75" cy="48" rx="44" ry="15" fill="none" stroke="#14b8a6" stroke-opacity=".5" stroke-width="1.2" transform="rotate(-18 75 48)"/><circle cx="75" cy="48" r="7" fill="#0d1525" stroke="#14b8a6" stroke-width="1.5"/><circle cx="128" cy="34" r="3.4" fill="#d4af37"/><circle cx="30" cy="58" r="2.4" fill="#e7ebf3"/></svg>';
// Optional per-module (or per-page) "lockLink": true in modules.json adds a small link to the site's lock features section.
const LOCKLINK = '<p class="locklink"><a href="../../#features">See how locks work in Stellar TimeLock &rarr;</a></p>';
const CTA = '<aside class="cta-play" aria-label="Get the app"><p><b>Put it into practice.</b> StellarTimeLock is a non-custodial Android wallet for locking XLM and other Stellar assets until a date you choose.</p><a class="btn gold" href="' + PLAY + '" target="_blank" rel="noopener">Get it on Google Play</a></aside>';
const org = { "@type": "Organization", name: "StellarTimeLock, LLC", url: SITE + "/" };
const lessonUrl = function (p) { return SITE + "/learn/" + p.slug + "/"; };
const FLAT = [];
data.modules.forEach(function (m) { m.pages.forEach(function (p, i) { FLAT.push({ m: m, p: p, i: i }); }); });
function faqOf(items) {
  return { "@type": "FAQPage", mainEntity: items.map(function (q) {
    return { "@type": "Question", name: q.q, acceptedAnswer: { "@type": "Answer", text: q.options[q.answer] + ". " + q.why } };
  }) };
}

/* ---------- hub ---------- */
function hubPage() {
  const s = data.seo, url = SITE + "/learn/";
  const title = s.hubTitle + " | StellarTimeLock";
  const course = {
    "@context": "https://schema.org", "@type": "Course", name: "Crypto Learning Modules", description: s.hubDescription, url: url,
    inLanguage: "en", educationalLevel: "Beginner", provider: org,
    hasCourseInstance: { "@type": "CourseInstance", courseMode: "online", courseWorkload: "PT" + data.modules.reduce(function (a, m) { return a + m.minutes; }, 0) + "M" },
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
  const all = data.modules.map(function (m) {
    return '<section class="alllessons-mod" style="--accent:' + m.accent + '"><h3><a href="' + m.id + '/">Module ' + m.num + ": " + esc(m.title) + '</a></h3><ul>' +
      m.pages.map(function (p) { return '<li><a href="' + p.slug + '/">' + esc(p.seoTitle) + '</a></li>'; }).join("") + '</ul></section>';
  }).join("\n      ");
  return [
    head({ title: title, description: s.hubDescription, url: url, ogType: "website", ogTitle: title, image: SITE + "/assets/og/learn-hub.png", imageAlt: "StellarTimeLock Learn: " + WORDS[data.modules.length] + " plain-English crypto courses" }, "../", ld([course, list, crumbs])),
    '<body class="learn learn-hubview">', header("../"),
    '<div class="lrn lrn-hub">',
    '  <main class="wrap" id="learn-hub">',
    '    <nav class="crumbs" aria-label="Breadcrumb"><a href="../">Home</a> &rsaquo; <span aria-current="page">Learn</span></nav>',
    '    <div class="hub-head">' + ORBIT + '<h1>Crypto Learning Modules</h1><p class="lrn-lede">' + data.modules.length + ' short courses, ' + totalPages + ' quick lessons. Start from the basics, then take a quiz after every module. General education, not financial advice.</p></div>',
    '    <div class="hubtop"><div class="overall"><span id="lrn-overall">0 of ' + data.modules.length + ' done</span><span class="bar"><i id="lrn-overall-bar" style="width:0%"></i></span></div>',
    '      <a class="btn teal block continue" id="lrn-continue" href="' + data.modules[0].id + '/">&#9654; Start &middot; Module 1, Page 1</a></div>',
    '    <h2 class="hub-h2">Courses</h2>',
    '    <ol class="grid">', '      ' + cards, '    </ol>',
    '    <p class="hub-intro">New to crypto? ' + esc(s.hubDescription) + ' Start with what money is, then what a coin is and how Bitcoin, XLM and stablecoins differ, then wallets, seed phrases, exchanges and fees. After that come blockchain, the Stellar network, time-lock vaults, sending safely, swaps and how to avoid scams.</p>',
    '    <section class="alllessons" aria-labelledby="alllessons-title"><h2 id="alllessons-title" class="hub-h2">All lessons</h2>',
    '      ' + all, '    </section>',
    '    ' + CTA,
    '    <p class="hub-foot">General education, not financial advice. Progress is saved on this device.</p>',
    '  </main>', '</div>', fill(footerTpl, { up: "../" }), '</body>', '</html>', ''
  ].join("\n");
}

/* ---------- module page ---------- */
function pageHtml(p, i, m, lesson) {
  var h = '<section class="lpage" id="page-' + (i + 1) + '" data-page="' + (i + 1) + '" aria-labelledby="page-' + (i + 1) + '-title">';
  var tag = lesson ? "h2" : "h2";
  h += '<div class="card-title"><span class="em" aria-hidden="true">' + p.emoji + '</span><' + tag + ' id="page-' + (i + 1) + '-title">' + esc(p.title) + '</' + tag + '></div>';
  (p.body || []).forEach(function (b) { h += '<p class="lead">' + fmt(b) + '</p>'; });
  if (p.compare) {
    h += '<table class="cmp"><thead><tr>' + p.compare.cols.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join("") + '</tr></thead><tbody>';
    p.compare.rows.forEach(function (r) { h += '<tr>' + r.map(function (c, k) { return k === 0 ? '<th scope="row">' + esc(c) + '</th>' : '<td>' + esc(c) + '</td>'; }).join("") + '</tr>'; });
    h += '</tbody></table>';
  }
  if (p.facts && p.facts.length) h += '<ul class="facts">' + p.facts.map(function (f) { return '<li><span>' + fmt(f) + '</span></li>'; }).join("") + '</ul>';
  h += '<div class="take"><small>Key takeaway</small>' + fmt(p.takeaway) + '</div>';
  if (p.lockLink || m.lockLink) h += LOCKLINK;
  h += '</section>';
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
      learningResourceType: "Lesson with quiz", teaches: [m.seo.primary].concat(m.seo.secondary).join(", "), dateModified: LASTMOD,
      isPartOf: { "@type": "Course", name: "Crypto Learning Modules", url: SITE + "/learn/" }, provider: org, image: m.seo.ogImage,
      hasPart: m.pages.map(function (p) { return { "@type": "LearningResource", name: p.seoTitle, url: lessonUrl(p) }; }) },
    faqOf(m.quiz),
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: "Learn", item: SITE + "/learn/" }, { "@type": "ListItem", position: 3, name: m.title, item: m.url } ] } ] };
  const rail = data.modules.map(function (x) {
    return '<a class="rl' + (x.id === m.id ? " cur" : "") + '" data-slug="' + x.id + '" style="--accent:' + x.accent + '" href="../' + x.id + '/"' + (x.id === m.id ? ' aria-current="page"' : "") + '><span class="e" aria-hidden="true">' + x.icon + '</span><span>' + esc(x.title) + '</span><span class="st">' + x.num + '</span></a>';
  }).join("\n      ");
  const attrs = ' data-slug="' + m.id + '" data-num="' + m.num + '" data-total="' + data.modules.length + '" data-title="' + esc(m.title) + '" data-icon="' + m.icon + '" data-accent="' + m.accent + '" data-url="' + m.url + '"' +
    (next ? ' data-next-slug="' + next.id + '" data-next-title="' + esc(next.title) + '" data-next-icon="' + next.icon + '"' : "");
  const modnav = '<nav class="modnav" aria-label="Modules">' + (prev ? '<a class="btn" href="../' + prev.id + '/">&larr; Module ' + prev.num + ": " + esc(prev.title) + '</a>' : '<a class="btn" href="../">&larr; All modules</a>') +
    (next ? '<a class="btn teal" href="../' + next.id + '/">Module ' + next.num + ": " + esc(next.title) + ' &rarr;</a>' : '<a class="btn gold" href="../">All modules &rarr;</a>') + '</nav>';
  const lessons = '<section class="modlinks" aria-labelledby="modlinks-title"><h2 id="modlinks-title" class="qsec-title">Lessons in this module</h2><ol>' +
    m.pages.map(function (p) { return '<li><a href="../' + p.slug + '/">' + esc(p.seoTitle) + '</a></li>'; }).join("") + '</ol></section>';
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
    m.pages.map(function (p, i) { return pageHtml(p, i, m, false); }).join("\n"),
    '      <section class="qsec" id="quiz" aria-labelledby="quiz-title"><h2 id="quiz-title" class="qsec-title">Module quiz: ' + m.quiz.length + ' questions</h2><div class="qlist">', quizHtml(m), '</div><div class="qbody" id="lrn-qbody" hidden></div></section>',
    '      <section class="donesec stage done" id="done" hidden></section>',
    '      ' + lessons,
    '      ' + CTA,
    '      ' + modnav,
    '      <p class="disc">General education, not financial advice.</p>',
    '    </main>',
    '    <div class="pager" id="lrn-pager" hidden></div>',
    '  </div>', '</div>',
    '<div id="toast" class="toast" role="status" aria-live="polite" hidden></div>',
    '</div>', fill(footerTpl, { up: "../../" }), '</body>', '</html>', ''
  ].join("\n");
}

/* ---------- lesson page (one per lesson topic) ---------- */
function relatedQs(m, i) {
  var own = m.quiz.filter(function (q) { return q.page === i + 1; });
  if (own.length) return own;
  var best = null, bd = 99;
  m.quiz.forEach(function (q) { var d = Math.abs(q.page - (i + 1)); if (d < bd) { bd = d; best = q; } });
  return best ? [best] : [];
}
function lessonPage(entry, gi) {
  const m = entry.m, p = entry.p, i = entry.i, url = lessonUrl(p);
  const prev = FLAT[gi - 1] || null, next = FLAT[gi + 1] || null;
  const qs = relatedQs(m, i);
  const title = p.seoTitle + " | StellarTimeLock";
  const graph = { "@context": "https://schema.org", "@graph": [
    { "@type": "Article", "@id": url + "#article", headline: p.seoTitle, description: p.seoDescription, url: url, mainEntityOfPage: url, inLanguage: "en", datePublished: LASTMOD, dateModified: LASTMOD,
      image: m.seo.ogImage, author: org, publisher: org, articleSection: m.title, about: m.seo.primary,
      isPartOf: { "@type": "LearningResource", name: m.title, url: m.url }, educationalLevel: "Beginner" },
    faqOf(qs),
    { "@type": "BreadcrumbList", itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: "Learn", item: SITE + "/learn/" },
      { "@type": "ListItem", position: 3, name: m.title, item: m.url }, { "@type": "ListItem", position: 4, name: p.seoTitle, item: url } ] } ] };
  const faq = '<section class="lfaq" aria-labelledby="lfaq-title"><h2 id="lfaq-title" class="qsec-title">Quick questions</h2>' + qs.map(function (q) {
    return '<article class="qitem"><h3 class="qtext">' + esc(q.q) + '</h3><ol class="qopts" type="A">' + q.options.map(function (o) { return '<li>' + esc(o) + '</li>'; }).join("") + '</ol>' +
      '<p class="qwhy"><b>Answer: ' + esc(q.options[q.answer]) + '.</b> ' + esc(q.why) + '</p></article>';
  }).join("") + '</section>';
  const siblings = m.pages.filter(function (x) { return x !== p; }).map(function (x) { return '<li><a href="../' + x.slug + '/">' + esc(x.seoTitle) + '</a></li>'; }).join("");
  const nav = '<nav class="modnav lessonnav" aria-label="Lesson navigation">' +
    (prev ? '<a class="btn" rel="prev" href="../' + prev.p.slug + '/">&larr; ' + esc(prev.p.seoTitle) + '</a>' : '<a class="btn" href="../">&larr; All modules</a>') +
    (next ? '<a class="btn teal" rel="next" href="../' + next.p.slug + '/">' + esc(next.p.seoTitle) + ' &rarr;</a>' : '<a class="btn gold" href="../">All modules &rarr;</a>') + '</nav>';
  const mod = '<section class="quizcta"><h2 class="qsec-title">Test yourself</h2><p>This lesson is part of <a href="../' + m.id + '/">Module ' + m.num + ': ' + esc(m.title) + '</a>. Work through all ' + m.pages.length + ' short pages and finish with the ' + m.quiz.length + '-question module quiz.</p>' +
    '<a class="btn teal" href="../' + m.id + '/#quiz-1">Take the Module ' + m.num + ' quiz &#9733;</a></section>';
  return [
    head({ title: title, description: p.seoDescription, url: url, ogType: "article", ogTitle: p.seoTitle, image: m.seo.ogImage, imageAlt: "StellarTimeLock Learn, Module " + m.num + ": " + m.title }, "../../", ld(graph), true),
    '<body class="learn learn-lessonview">', header("../../"),
    '<div class="lrn">',
    '<main class="stage lessonstage" style="--accent:' + m.accent + '">',
    '  <header class="modhead"><nav class="crumbs" aria-label="Breadcrumb"><a href="../../">Home</a> &rsaquo; <a href="../">Learn</a> &rsaquo; <a href="../' + m.id + '/">Module ' + m.num + '</a> &rsaquo; <span aria-current="page">Lesson ' + (i + 1) + '</span></nav>',
    '    <p class="mnum-line">Module ' + m.num + ': ' + esc(m.title) + ' &middot; Lesson ' + (i + 1) + ' of ' + m.pages.length + '</p><h1>' + esc(p.seoTitle) + '</h1></header>',
    pageHtml(p, i, m, true),
    '  ' + faq,
    '  ' + nav,
    '  ' + mod,
    '  <section class="modlinks related" aria-labelledby="rel-title"><h2 id="rel-title" class="qsec-title">More in Module ' + m.num + '</h2><ul>' + siblings + '</ul></section>',
    '  ' + CTA,
    '  <p class="disc">General education, not financial advice.</p>',
    '</main>', '</div>', fill(footerTpl, { up: "../../" }), '</body>', '</html>', ''
  ].join("\n");
}

/* ---------- write pages ---------- */
fs.writeFileSync(path.join(out, "index.html"), hubPage());
const keep = new Set(["index.html", "learn.css", "learn.js", "ads"]); // ads: local brand icons for the results-screen referral cards
fs.readdirSync(out).forEach(function (n) { if (!keep.has(n) && fs.statSync(path.join(out, n)).isDirectory()) fs.rmSync(path.join(out, n), { recursive: true, force: true }); });
data.modules.forEach(function (m, i) {
  fs.mkdirSync(path.join(out, m.id), { recursive: true });
  fs.writeFileSync(path.join(out, m.id, "index.html"), modulePage(m, i));
});
FLAT.forEach(function (e, gi) {
  fs.mkdirSync(path.join(out, e.p.slug), { recursive: true });
  fs.writeFileSync(path.join(out, e.p.slug, "index.html"), lessonPage(e, gi));
});

/* ---------- sitemap ---------- */
function urlEntry(loc, pri) { return "  <url>\n    <loc>" + loc + "</loc>\n    <lastmod>" + LASTMOD + "</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>" + pri + "</priority>\n  </url>\n"; }
const smPath = path.join(root, "landing", "sitemap.xml");
let sm = fs.readFileSync(smPath, "utf8");
sm = sm.replace(/  <url>\n    <loc>https:\/\/stellartimelock\.com\/learn\/[^<]*<\/loc>[\s\S]*?<\/url>\n/g, "");
let add = urlEntry(SITE + "/learn/", "0.8");
data.modules.forEach(function (m) { add += urlEntry(m.url, "0.7"); });
FLAT.forEach(function (e) { add += urlEntry(lessonUrl(e.p), "0.6"); });
sm = sm.replace("</urlset>", add + "</urlset>");
fs.writeFileSync(smPath, sm);

/* ---------- llms.txt / llms-full.txt ---------- */
function llmsBlock(full) {
  var t = "## Crypto Learning Modules\n\n" + WORDS[data.modules.length].replace(/^./, function (c) { return c.toUpperCase(); }) + " plain-English courses for everyday users, " + totalPages + " short lessons, each module ending in a quiz: " + SITE + "/learn/\n";
  data.modules.forEach(function (m) {
    t += "- Module " + m.num + ", " + m.title + ": " + m.url + " (" + m.blurb + ")\n";
    if (full) m.pages.forEach(function (p) { t += "  - " + p.seoTitle + ": " + lessonUrl(p) + "\n"; });
  });
  return t;
}
["llms.txt", "llms-full.txt"].forEach(function (name) {
  var fp = path.join(root, "landing", name), txt = fs.readFileSync(fp, "utf8");
  var re = /## Crypto Learning Modules[\s\S]*?(?=\n## |$)/;
  if (!re.test(txt)) throw new Error("no learn block in " + name);
  txt = txt.replace(re, function () { return llmsBlock(name === "llms-full.txt").replace(/\n$/, "") + "\n"; });
  fs.writeFileSync(fp, txt);
});
console.log("built hub + " + data.modules.length + " modules + " + FLAT.length + " lesson pages (" + totalPages + " pages, " + totalQ + " quiz questions)");
