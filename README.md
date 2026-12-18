# He Wang's homepage

An English-language homepage with selected research and engineering work. Site copy lives in `docs/index.html` and is edited here as its own publication.

## Preview locally

From the repository root, run:

```sh
python3 -m http.server 4173 --bind 127.0.0.1 --directory docs
```

Open [localhost:4173](http://127.0.0.1:4173/). Python 3 is only used for the preview. The site uses static HTML and CSS.

## Repository structure

- `docs/index.html` holds the homepage content and search metadata.
- `docs/assets/site.css` holds the layout and styles.
- `docs/assets/images/` holds the site icon.
- `docs/robots.txt` and `docs/sitemap.xml` describe the planned public site for crawlers.

## Publish when ready

After confirming that the account can use the `herbit2004.github.io` repository name, publish the `main` branch's `/docs` folder in GitHub Pages. The homepage, social metadata and sitemap already use `https://herbit2004.github.io/` as the planned public address. Change those URLs together if the address changes.

After deployment, confirm that the page and sitemap load publicly. Add the homepage URL to the public GitHub profile and, if desired, verify the site and inspect its URL in Search Console.

[GitHub Pages publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [Google URL Inspection and crawl requests](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl)
