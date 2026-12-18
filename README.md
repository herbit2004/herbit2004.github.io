# He Wang's homepage

An English-language homepage with selected research and engineering work. Site copy lives in `docs/index.html` and is edited here as its own publication.

## Preview locally

From the repository root, run:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory docs
```

Open [localhost:4173](http://127.0.0.1:4173/). Python 3 is only used for the preview. The site uses static HTML and CSS, with a small script for the scroll index and motion.

## Repository structure

- `docs/index.html` holds the homepage content and search metadata.
- `docs/assets/site.css` holds the layout and styles.
- `docs/assets/site.js` powers the scroll index and progress indicator.
- `docs/assets/images/` holds the portrait, site icon, and affiliation and project marks.
- `docs/robots.txt` and `docs/sitemap.xml` describe the planned public site for crawlers.

The affiliation icons use source vector paths for [HKUST](https://hkust.edu.hk/), [Sun Yat-sen University](https://www.sysu.edu.cn/xxg/zdjj1.htm), and [Meituan](https://www.meituan.com/media). The [HKUST brand directory](https://brand.hkust.edu.hk/hkust-marks) shows the university emblem in the Fok Ying Tung Research Institute’s lockup. The candy was traced from the [Candy City website icon](https://www.tgcday.com/). The site adjusts the original color roles to match its light and dark palettes.

Project marks use the King Armour iOS brand monogram, the graphic from the TenderAI navbar’s `KS_logo.png`, and the AutoESG web logo. The colors follow the site palette.

## Publish when ready

After confirming that the account can use the `herbit2004.github.io` repository name, publish the `main` branch's `/docs` folder in GitHub Pages. The homepage, social metadata and sitemap already use `https://herbit2004.github.io/` as the planned public address. Change those URLs together if the address changes.

After deployment, confirm that the page and sitemap load publicly. Add the homepage URL to the public GitHub profile and, if desired, verify the site and inspect its URL in Search Console.

[GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Google URL Inspection and crawl requests](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)
