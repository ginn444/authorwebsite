# JR Whitney — author website

The official author site for JR Whitney: a home page with every published book, a page for each book, and a Coming Soon page for what's on the way.

It is a plain static site (HTML, CSS and images), so GitHub Pages can serve it as-is.

## Turning the site on (GitHub Pages)

1. On GitHub, open this repository and go to **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
3. Pick the branch that holds these files, choose the **/ (root)** folder, and press **Save**.
4. After a minute or two the site is live at `https://ginn444.github.io/authorwebsite/`.

## How the site is put together

| Path | What it is |
| --- | --- |
| `data/site.json` | **All the content**: author bio, book list, descriptions, Amazon IDs, series and Coming Soon groups. |
| `assets/covers/` | Book covers, one per book, named `<slug>.jpg` (the slug is the book's `slug` in `site.json`). |
| `assets/img/` | Author photo and site icon. |
| `assets/css/style.css` | The look of the site (colors, fonts, layout). |
| `build.mjs` | Turns `site.json` into the pages. |
| `index.html`, `books/`, `coming-soon/`, `404.html`, `sitemap.xml` | The generated pages. Don't edit these by hand — they are rewritten on every build. |

## Changing something

Edit `data/site.json` (and add a cover image if it's a new book), then rebuild:

```bash
node build.mjs
```

Commit the result and push; GitHub Pages updates on its own. The build needs Node.js 18 or newer and nothing else.

### Add a published book

Add an entry to `books` in `data/site.json`:

```json
{
  "slug": "my-new-book",
  "title": "My New Book",
  "kicker": "A short line under the title",
  "collection": "romance",
  "published": "March 1, 2027",
  "pages": 250,
  "asin": "B0XXXXXXXX",
  "teaser": "One sentence for the book's card.",
  "tags": ["Small-Town Romance"],
  "blurb": ["First paragraph.", "Second paragraph."]
}
```

- `collection` is the shelf on the home page; it must match an `id` in `site.collections`.
- `asin` is the ten-character ID in the book's Amazon link (`amazon.com/dp/B0XXXXXXXX`). It makes the **Buy on Amazon** button. Leave it out and the button points to the Amazon author page instead.
- Save the cover as `assets/covers/my-new-book.jpg` (about 640 × 960 pixels works well). If there is no cover yet, add `"cover": null` and the site draws a title card in its place.
- In `blurb`, start a line with `## ` to make it a small heading and with `- ` to make it a bullet.
- For a book in a series, add `"series": "Series Name"` and `"seriesNumber": 2`.
- For a book published under another name, add `"byline": "Name on the cover"`. It replaces “by JR Whitney” on that book’s page. Add `"bylineNote": "Written as …"` if you want different wording for that line.

### Add a Coming Soon book

Same as above, plus `"status": "coming-soon"` and a `"group"` that matches an `id` in `site.upcomingGroups` (that decides which series heading it sits under on the Coming Soon page). When the book is released, delete those two lines and add its `published` date and `asin`.

On the Coming Soon page a book gets a full card if it has a cover or a `teaser`. A book with neither (`"cover": null` and no teaser) is listed by title under “Also on the way”. A book only gets its own page once it has a `blurb`.

Each entry in `site.upcomingGroups` is one series heading on that page: `title`, a short `script` line above it, an `intro`, and optionally `outNow` (`book` is the slug of a published book to link to, `label` is the link text).

### Change the featured book or the covers at the top

In `data/site.json`, `site.featured` is the slug of the featured book and `site.heroCovers` lists the three covers fanned out at the top of the home page.

### Use your own web address

If you later point a custom domain at the site, change `site.url` in `data/site.json` to that address and rebuild, so links shared on social media and the sitemap use it.
