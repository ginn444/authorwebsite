#!/usr/bin/env node
// Builds the static site from data/site.json.
// Run:  node build.mjs
// Output: index.html, 404.html, sitemap.xml and books/<slug>/index.html
// No dependencies. GitHub Pages serves the generated files as-is.

import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const { site, books } = JSON.parse(readFileSync(join(root, 'data/site.json'), 'utf8'));

const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const bySlug = Object.fromEntries(books.map((b) => [b.slug, b]));
const year = new Date().getFullYear();
const amazonUrl = (b) => (b.asin ? `https://www.amazon.com/dp/${b.asin}` : null);
const isSoon = (b) => b.status === 'coming-soon';
const hasCover = (b) => b.cover !== null;
const coverPath = (b) => `assets/covers/${b.slug}.jpg`;
const hasPage = (b) => !isSoon(b) || (b.blurb && b.blurb.length > 0);
const byline = (b) => b.byline || site.name;
const seriesLine = (b) => (b.series ? b.series + (b.seriesNumber ? ` · Book ${b.seriesNumber}` : '') : '');
const groups = site.upcomingGroups || [];
const upcoming = () => books.filter(isSoon);
const ext = 'target="_blank" rel="noopener"';

/* ---------- shared pieces ---------- */

const flourish = `<svg class="flourish" viewBox="0 0 240 24" aria-hidden="true" focusable="false"><path d="M2 12h78c10 0 14-9 24-9s12 9 16 9 6-9 16-9 14 9 24 9h78" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M120 4l3.2 8-3.2 8-3.2-8z" fill="currentColor"/></svg>`;

function head({ title, description, path, base, image, jsonld }) {
  const url = `${site.url}/${path}`;
  const img = image ? `${site.url}/${image}` : `${site.url}/assets/img/jr-whitney.jpg`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(site.name)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#2e0a18">
<link rel="icon" href="${base}assets/img/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Mulish:wght@400;600;700&family=Pinyon+Script&family=Playfair+Display:ital,wght@0,500;0,700;0,900;1,500;1,700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${base}assets/css/style.css">
${jsonld ? `<script type="application/ld+json">${JSON.stringify(jsonld).replace(/</g, '\\u003c')}</script>` : ''}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>`;
}

function nav(base) {
  return `<header class="nav">
  <div class="wrap nav__inner">
    <a class="nav__brand" href="${base || './'}"><span>JR</span> Whitney</a>
    <nav class="nav__links" aria-label="Main">
      <a href="${base}#books">Books</a>
      <a href="${base}coming-soon/">Coming Soon</a>
      <a href="${base}#about">About</a>
      <a class="nav__cta" href="${esc(site.amazonAuthor)}" ${ext}>Amazon</a>
    </nav>
  </div>
</header>`;
}

function footer(base) {
  return `<footer class="footer">
  <div class="wrap footer__inner">
    ${flourish}
    <p class="footer__name">JR Whitney</p>
    <p class="footer__role">${esc(site.role)}</p>
    <p class="footer__links">
      <a href="${base}#books">Books</a>
      <a href="${base}coming-soon/">Coming Soon</a>
      <a href="${base}#about">About</a>
      <a href="${esc(site.amazonAuthor)}" ${ext}>Amazon Author Page</a>
    </p>
    <p class="footer__legal">&copy; ${year} JR Whitney. All rights reserved.</p>
  </div>
</footer>
</body>
</html>
`;
}

function cover(b, base, { size = 'card', eager = false } = {}) {
  if (!hasCover(b)) {
    return `<div class="cover cover--type cover--${size}" role="img" aria-label="${esc(b.title)} — cover coming soon">
      <span class="cover__type-by">${esc(byline(b))}</span>
      <span class="cover__type-title">${esc(b.title)}</span>
      <span class="cover__type-note">Cover reveal coming soon</span>
    </div>`;
  }
  return `<img class="cover cover--${size}" src="${base}${coverPath(b)}" width="640" height="960" alt="${esc(b.title)} by ${esc(byline(b))} — book cover" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
}

function card(b, base, { inGroup = false } = {}) {
  const href = hasPage(b) ? `${base}books/${b.slug}/` : null;
  const buy = amazonUrl(b);
  const img = `${cover(b, base)}${isSoon(b) && !inGroup ? '<span class="ribbon">Coming Soon</span>' : ''}`;
  const line = inGroup ? (b.seriesNumber ? `Book ${b.seriesNumber}` : '') : seriesLine(b);
  return `<li class="card${isSoon(b) ? ' card--soon' : ''}">
    ${href ? `<a class="card__cover" href="${href}" aria-label="${esc(b.title)}">${img}</a>` : `<div class="card__cover">${img}</div>`}
    <div class="card__body">
      ${line ? `<p class="card__series">${esc(line)}</p>` : ''}
      <h3 class="card__title">${href ? `<a href="${href}">${esc(b.title)}</a>` : esc(b.title)}${b.spice ? ' <span title="Spicy" aria-label="Spicy">🌶️</span>' : ''}</h3>
      ${b.kicker ? `<p class="card__kicker">${esc(b.kicker)}</p>` : ''}
      ${b.teaser ? `<p class="card__teaser">${esc(b.teaser)}</p>` : ''}
      ${href || buy ? `<p class="card__actions">
        ${href ? `<a class="btn btn--ghost" href="${href}">Read more</a>` : ''}
        ${buy ? `<a class="btn btn--gold" href="${buy}" ${ext}>Buy on Amazon</a>` : ''}
      </p>` : ''}
    </div>
  </li>`;
}

/* ---------- home page ---------- */

function home() {
  const base = '';
  const heroBooks = site.heroCovers.map((s) => bySlug[s]);
  const featured = bySlug[site.featured];
  const published = books.filter((b) => !isSoon(b));

  const sections = site.collections
    .map((c) => {
      const list = books.filter((b) => b.collection === c.id && !isSoon(b));
      const more = upcoming().filter((b) => b.collection === c.id).length;
      return `<section class="shelf${c.dark ? ' shelf--dark' : ''}" id="${c.id}" aria-labelledby="${c.id}-title">
  <div class="wrap">
    <header class="shelf__head">
      <p class="script">${esc(c.script)}</p>
      <h2 id="${c.id}-title">${esc(c.title)}</h2>
      ${flourish}
      <p class="shelf__intro">${esc(c.intro)}</p>
    </header>
    <ul class="grid" role="list">
      ${list.map((b) => card(b, base)).join('\n      ')}
    </ul>
    ${more ? `<p class="shelf__more"><a href="coming-soon/">${more} more on the way — see what’s coming soon</a></p>` : ''}
  </div>
</section>`;
    })
    .join('\n\n');

  const liveGroups = groups.filter((g) => upcoming().some((b) => b.group === g.id));
  const soonCovers = liveGroups.map((g) => upcoming().find((b) => b.group === g.id && hasCover(b))).filter(Boolean).slice(0, 8);
  const soonTeaser = upcoming().length ? `<section class="soon" aria-labelledby="soon-title">
  <div class="wrap">
    <header class="shelf__head">
      <p class="script">On the way</p>
      <h2 id="soon-title">Coming Soon</h2>
      ${flourish}
      <p class="shelf__intro">${upcoming().length} more stories are in the works${liveGroups.length > 1 ? ` across ${liveGroups.length} series` : ''}.</p>
    </header>
    <ul class="soon__row" role="list" aria-hidden="true">
      ${soonCovers.map((b) => `<li><img class="cover" src="${coverPath(b)}" width="640" height="960" alt="" loading="lazy" decoding="async"></li>`).join('\n      ')}
    </ul>
    <p class="center"><a class="btn btn--gold btn--lg" href="coming-soon/">See what’s coming</a></p>
  </div>
</section>` : '';

  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: site.name,
    jobTitle: 'Author',
    description: site.bio[0],
    url: site.url + '/',
    image: `${site.url}/assets/img/jr-whitney.jpg`,
    sameAs: [site.amazonAuthor],
  };

  return `${head({
    title: `${site.name} — ${site.role}`,
    description: `${site.tagline} Browse ${published.length} books by JR Whitney: small-town romance, Southern comedy, fairy-tale and historical romance, memoir and more.`,
    path: '',
    base,
    jsonld,
  })}
${nav(base)}
<main id="main">

<section class="hero">
  <div class="wrap hero__inner">
    <div class="hero__copy">
      <p class="eyebrow">${esc(site.role)}</p>
      <h1 class="hero__name">JR Whitney</h1>
      <p class="hero__script">Where love gathers</p>
      <p class="hero__tagline">${esc(site.tagline)}</p>
      <p class="hero__actions">
        <a class="btn btn--gold btn--lg" href="#books">Browse the books</a>
        <a class="btn btn--outline btn--lg" href="${esc(site.amazonAuthor)}" ${ext}>Follow on Amazon</a>
      </p>
    </div>
    <div class="hero__stack" aria-hidden="true">
      ${heroBooks.map((b, i) => `<img class="hero__cover hero__cover--${i + 1}" src="${coverPath(b)}" width="640" height="960" alt="" ${i === 1 ? 'fetchpriority="high"' : ''}>`).join('\n      ')}
    </div>
  </div>
</section>
<ul class="genres" role="list" aria-label="Genres">
  ${site.genres.map((g) => `<li>${esc(g)}</li>`).join('')}
</ul>

<section class="feature" aria-labelledby="feature-title">
  <div class="wrap feature__inner">
    <a class="feature__cover" href="books/${featured.slug}/">${cover(featured, base, { size: 'feature' })}</a>
    <div class="feature__copy">
      <p class="script">Featured read</p>
      <h2 id="feature-title">${esc(featured.title)}</h2>
      <p class="feature__kicker">${esc(featured.kicker)}</p>
      <p class="feature__text">${esc(featured.blurb.find((p) => !p.startsWith('## ') && !p.startsWith('- ')) || featured.teaser)}</p>
      <p class="feature__actions">
        <a class="btn btn--wine" href="books/${featured.slug}/">Read more</a>
        ${amazonUrl(featured) ? `<a class="btn btn--gold" href="${amazonUrl(featured)}" ${ext}>Buy on Amazon</a>` : ''}
      </p>
    </div>
  </div>
</section>

<div id="books" class="anchor"></div>
${sections}

${soonTeaser}

<section class="about" id="about" aria-labelledby="about-title">
  <div class="wrap about__inner">
    <div class="about__photo">
      <img src="assets/img/jr-whitney.jpg" width="526" height="738" alt="Portrait of author JR Whitney" loading="lazy" decoding="async">
    </div>
    <div class="about__copy">
      <p class="script">Meet the author</p>
      <h2 id="about-title">About JR Whitney</h2>
      ${flourish}
      ${site.bio.map((p) => `<p>${esc(p)}</p>`).join('\n      ')}
      <p class="about__actions"><a class="btn btn--gold" href="${esc(site.amazonAuthor)}" ${ext}>Amazon Author Page</a></p>
    </div>
  </div>
</section>

<section class="follow" aria-labelledby="follow-title">
  <div class="wrap follow__inner">
    <p class="script">Never miss a love story</p>
    <h2 id="follow-title">Be the first to know about new releases</h2>
    <p>Follow JR Whitney on Amazon and you’ll get a note whenever a new book comes out.</p>
    <p><a class="btn btn--gold btn--lg" href="${esc(site.amazonAuthor)}" ${ext}>Follow on Amazon</a></p>
  </div>
</section>

</main>
${footer(base)}`;
}

/* ---------- book pages ---------- */

function renderBlurb(b) {
  const out = [];
  let list = [];
  const flush = () => {
    if (list.length) out.push(`<ul>${list.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`);
    list = [];
  };
  for (const line of b.blurb) {
    if (line.startsWith('- ')) { list.push(line.slice(2)); continue; }
    flush();
    if (line.startsWith('## ')) {
      const text = line.slice(3);
      if (text.toLowerCase() === (b.kicker || '').toLowerCase()) continue;
      out.push(`<h3>${esc(text)}</h3>`);
    } else {
      out.push(`<p>${esc(line)}</p>`);
    }
  }
  flush();
  return out.join('\n        ');
}

function bookPage(b) {
  const base = '../../';
  const buy = amazonUrl(b);
  const soon = isSoon(b);
  const col = soon
    ? { href: `${base}coming-soon/#${b.group}`, title: 'Coming Soon' }
    : { href: `${base}#${b.collection}`, title: site.collections.find((c) => c.id === b.collection).title };
  const same = books.filter((x) => x.slug !== b.slug && hasPage(x) && (b.series ? x.series === b.series : !isSoon(x) && x.collection === b.collection));
  const rest = books.filter((x) => x.slug !== b.slug && !isSoon(x) && !same.includes(x) && x.collection === b.collection);
  const filler = books.filter((x) => x.slug !== b.slug && !isSoon(x) && !same.includes(x) && !rest.includes(x));
  const others = [...same, ...rest, ...filler].slice(0, 4);

  const details = [
    b.series && ['Series', seriesLine(b)],
    b.published && ['Published', b.published],
    b.pages && ['Print length', `${b.pages} pages`],
    ['Language', 'English'],
    b.formats && ['Formats', b.formats],
    soon ? ['Status', 'Coming soon'] : ['Available', 'Amazon'],
  ].filter(Boolean);

  const jsonld = {
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: b.title,
    author: b.byline ? { '@type': 'Person', name: b.byline } : { '@type': 'Person', name: site.name, url: site.url + '/' },
    description: b.teaser || b.blurb.find((p) => !p.startsWith('## ') && !p.startsWith('- ')) || '',
    inLanguage: 'en',
    ...(hasCover(b) ? { image: `${site.url}/${coverPath(b)}` } : {}),
    ...(b.pages ? { numberOfPages: b.pages } : {}),
    ...(buy ? { url: buy } : {}),
  };

  return `${head({
    title: `${b.title} — ${site.name}`,
    description: b.teaser || `${b.title} by ${byline(b)}.`,
    path: `books/${b.slug}/`,
    base,
    image: hasCover(b) ? coverPath(b) : null,
    jsonld,
  })}
${nav(base)}
<main id="main">

<section class="book">
  <div class="wrap">
    <p class="crumbs"><a href="${base}">Home</a> <span aria-hidden="true">/</span> <a href="${col.href}">${esc(col.title)}</a></p>
    <div class="book__inner">
      <div class="book__cover">
        ${cover(b, base, { size: 'book', eager: true })}
        ${isSoon(b) ? '<span class="ribbon">Coming Soon</span>' : ''}
      </div>
      <div class="book__copy">
        <p class="eyebrow">${esc(b.series ? seriesLine(b) : col.title)}</p>
        <h1 class="book__title">${esc(b.title)}${b.spice ? ' <span title="Spicy" aria-label="Spicy">🌶️</span>' : ''}</h1>
        ${b.kicker ? `<p class="book__kicker">${esc(b.kicker)}</p>` : ''}
        <p class="book__by${b.byline ? ' book__by--plain' : ''}">${esc(b.bylineNote || `by ${byline(b)}`)}</p>
        <ul class="tags" role="list">${(b.tags || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <p class="book__actions">
          ${buy ? `<a class="btn btn--gold btn--lg" href="${buy}" ${ext}>Buy on Amazon</a>` : soon ? `<a class="btn btn--gold btn--lg" href="${esc(site.amazonAuthor)}" ${ext}>Follow on Amazon for release news</a>` : `<a class="btn btn--gold btn--lg" href="${esc(site.amazonAuthor)}" ${ext}>Find it on Amazon</a>`}
        </p>
      </div>
    </div>
  </div>
</section>

<section class="story">
  <div class="wrap story__inner">
    <article class="story__text">
      <p class="script">${isSoon(b) ? 'Coming soon' : 'About the book'}</p>
      ${flourish}
      <div class="prose">
        ${b.blurb.length ? renderBlurb(b) : `<p>${esc(b.teaser || '')}</p>${soon ? '<p>Follow JR Whitney on Amazon to hear the moment it’s released.</p>' : ''}`}
      </div>
      ${soon ? '' : `<p><a class="btn btn--wine btn--lg" href="${buy || esc(site.amazonAuthor)}" ${ext}>Get your copy on Amazon</a></p>`}
    </article>
    <aside class="details" aria-label="Book details">
      <h2>Book details</h2>
      <dl>
        ${details.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('\n        ')}
      </dl>
    </aside>
  </div>
</section>

<section class="shelf shelf--more" aria-labelledby="more-title">
  <div class="wrap">
    <header class="shelf__head">
      <p class="script">Keep reading</p>
      <h2 id="more-title">More from JR Whitney</h2>
      ${flourish}
    </header>
    <ul class="grid" role="list">
      ${others.slice(0, 4).map((x) => card(x, base)).join('\n      ')}
    </ul>
    <p class="center"><a class="btn btn--wine" href="${base}#books">See all books</a></p>
  </div>
</section>

</main>
${footer(base)}`;
}

function comingSoon() {
  const base = '../';
  const sections = groups
    .map((g, i) => {
      const all = upcoming().filter((b) => b.group === g.id);
      if (!all.length) return '';
      const list = all.filter((b) => hasCover(b) || b.teaser);
      const planned = all.filter((b) => !list.includes(b));
      const out = g.outNow && bySlug[g.outNow.book];
      return `<section class="shelf ${i % 2 ? 'shelf--alt' : 'shelf--plain'}" id="${g.id}" aria-labelledby="${g.id}-title">
  <div class="wrap">
    <header class="shelf__head">
      ${g.script ? `<p class="script">${esc(g.script)}</p>` : ''}
      <h2 id="${g.id}-title">${esc(g.title)}</h2>
      ${flourish}
      ${g.intro ? `<p class="shelf__intro">${esc(g.intro)}</p>` : ''}
      ${out ? `<p class="shelf__more"><a href="${base}books/${out.slug}/">${esc(g.outNow.label)}</a></p>` : ''}
    </header>
    ${list.length ? `<ul class="grid" role="list">
      ${list.map((b) => card(b, base, { inGroup: true })).join('\n      ')}
    </ul>` : ''}
    ${planned.length ? `<div class="planned">
      <h3>${list.length ? 'Also on the way' : 'On the way'}</h3>
      <ol role="list">
        ${planned.map((b) => `<li>${b.seriesNumber ? `<span>Book ${b.seriesNumber}</span> ` : ''}${esc(b.title)}</li>`).join('\n        ')}
      </ol>
    </div>` : ''}
  </div>
</section>`;
    })
    .join('\n\n');
  return `${head({
    title: `Coming Soon — ${site.name}`,
    description: `${upcoming().length} upcoming books from JR Whitney, series by series.`,
    path: 'coming-soon/',
    base,
  })}
${nav(base)}
<main id="main">
<section class="follow follow--page">
  <div class="wrap follow__inner">
    <p class="script">On the way</p>
    <h1>Coming Soon</h1>
    <p>${upcoming().length} more stories are in the works. Follow JR Whitney on Amazon to hear the moment each one is released.</p>
    <p><a class="btn btn--gold btn--lg" href="${esc(site.amazonAuthor)}" ${ext}>Follow on Amazon</a></p>
    <ul class="jump" role="list">
      ${groups.filter((g) => upcoming().some((b) => b.group === g.id)).map((g) => `<li><a href="#${g.id}">${esc(g.title)}</a></li>`).join('')}
    </ul>
  </div>
</section>
${sections}
</main>
${footer(base)}`;
}

function notFound() {
  // Absolute paths so the page works from any missing URL under the project site.
  const base = new URL(site.url).pathname.replace(/\/?$/, '/');
  return `${head({ title: `Page not found — ${site.name}`, description: 'That page has wandered off.', path: '404.html', base })}
${nav(base)}
<main id="main">
<section class="follow follow--tall">
  <div class="wrap follow__inner">
    <p class="script">Well, bless your heart</p>
    <h1>That page has wandered off.</h1>
    <p>Let’s get you back to the books.</p>
    <p><a class="btn btn--gold btn--lg" href="${base}">Back to the home page</a></p>
  </div>
</section>
</main>
${footer(base)}`;
}

/* ---------- write files ---------- */

const write = (rel, content) => {
  const file = join(root, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, content);
};

for (const b of books) {
  if (hasCover(b) && !existsSync(join(root, coverPath(b)))) {
    throw new Error(`Missing cover image: ${coverPath(b)} (add the file, or set "cover": null for ${b.slug})`);
  }
}

rmSync(join(root, 'books'), { recursive: true, force: true });
write('index.html', home());
write('404.html', notFound());
rmSync(join(root, 'coming-soon'), { recursive: true, force: true });
if (upcoming().length) write('coming-soon/index.html', comingSoon());
for (const b of books) {
  if (isSoon(b) && !groups.some((g) => g.id === b.group)) throw new Error(`Coming-soon book "${b.slug}" needs a "group" that matches an id in site.upcomingGroups`);
  if (hasPage(b)) write(`books/${b.slug}/index.html`, bookPage(b));
}
write(
  'sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    ['', ...(upcoming().length ? ['coming-soon/'] : []), ...books.filter(hasPage).map((b) => `books/${b.slug}/`)].map((p) => `  <url><loc>${site.url}/${p}</loc></url>`).join('\n') +
    `\n</urlset>\n`,
);
write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${site.url}/sitemap.xml\n`);

console.log(`Built home page, coming-soon page, 404 page and ${books.filter(hasPage).length} book pages (${books.length} books, ${upcoming().length} coming soon).`);
