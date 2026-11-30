# A Little Island — flowers of the Maldives

Pick flowers from an island garden, arrange them in a vase, and share the bouquet as a link.
Plain HTML, CSS and JavaScript. No build step, no account needed to view it.

## Put it online with GitHub Pages (free)

1. Create a **public** repository on GitHub (for example `little-island`).
2. Upload everything in this folder: `index.html`, `dc-lite.js`, `.nojekyll`, `README.md` and the `assets` folder.
3. In the repository, open **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then **Save**.
4. After a minute your site is live at `https://YOUR-USERNAME.github.io/little-island/`.

Bouquet share links (`…/#b=…`) work from that address, so anyone can open them.

## Swapping in your own flower photos

Each flower is a file in `assets/` (for example `finifenmaa.svg`). Add a photo with a transparent background
(PNG or WebP) to `assets/`, then change that flower's `src` entry in the script at the bottom of `index.html`.
