# He Wang's homepage

He Wang’s bilingual personal homepage. Edit the English and Chinese pages separately from the résumé.

## Preview locally

For a browser preview with external SVG symbols and fonts, run this command from the repository root.

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory docs
```

Open the [English](http://127.0.0.1:4173/) or [Chinese](http://127.0.0.1:4173/zh/) page. The published site is static and has no build step.

## Repository structure

- `docs/index.html` and `docs/zh/index.html` hold each language’s content and search metadata. Keep shared asset versions in sync.
- `docs/assets/site.css` holds the layout and styles.
- `docs/assets/site.js` manages the welcome sequence, navigation, theme and scroll interactions.
- **Reading tools** in `docs/assets/reading.js` and `docs/assets/reading.css` add the page index, the gallery/list switch, figure viewer and reading position on a language change.
- `docs/assets/cover-motion.js` adds optional pointer and keyboard interactions for the artwork.
- `docs/assets/particles.js` draws the interactive cover and the network behind the text.
- `docs/assets/prints.js` builds the project illustrations from SVG paths.
- `docs/assets/fonts/` contains the local Google Sans Flex Latin subset and its license.
- `docs/assets/images/` holds the portrait, site icon, and affiliation and project marks.
- `docs/robots.txt` and `docs/sitemap.xml` describe the public site for crawlers.

## Project and experience links

Each entry can omit `.entry-identities` or contain any number of `.entry-identity` items. In a project the group goes between `.project-copy` and `.project-details`. In an experience it goes inside `.work-heading`.

Use an `a` for a public link or a `span` for a plain label or mark. Both accept text, an image, or both. Give icon-only links an accessible name. A single project link sits beside the disclosure. Multiple links use their own wrapping row. The optional `.project-marks` on the illustration can also contain several marks. Links stay outside the illustration because the illustration opens the details.

## Code Sketches

Add each sketch once in the list on both language pages. Use the same order and `data-sketch` value in each language. The gallery copies, compact list, index tiles and fixed phone caption come from those entries. Draw the cover in `prints.js` and optionally register a renderer in `cover-motion.js`. The gallery and index also work with static covers.

## Assets

The affiliation icons use source vector paths for [HKUST](https://hkust.edu.hk/), [Sun Yat-sen University](https://www.sysu.edu.cn/xxg/zdjj1.htm), and [Meituan](https://www.meituan.com/media). The [HKUST brand directory](https://brand.hkust.edu.hk/hkust-marks) shows the university emblem in the Fok Ying Tung Research Institute’s lockup. The candy was traced from the [Candy City website icon](https://www.tgcday.com/). The site adjusts the original color roles to match its light and dark palettes.

Project marks use the King Armour iOS brand monogram, the graphic from the TenderAI navbar’s `KS_logo.png`, and the AutoESG web logo. The colors follow the site palette. The [Sunwah Kingsway mark](https://www.sunwahkingsway.com/apple-touch-icon.png) comes from the company’s public site.

## Publishing

The GitHub Pages source is `/docs` on `main`. For a release, verify both languages and the sitemap at [herbit2004.github.io](https://herbit2004.github.io/).

[GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Google URL Inspection and crawl requests](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)
