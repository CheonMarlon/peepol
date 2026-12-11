# Peepol

![Peepol — Mix, match & make a paper doll](assets/brand/share-cover.jpg)

**A hand-drawn paper doll studio and illustration library.** Pick one of six poses, dress up your character, and download it as a PNG or WebP. Browse Components to use individual pieces in your own designs.

## Explore the studio

- **Clothing → Bottoms:** Bottom 4 and Bottom 5 have artwork for every pose. Once selected, they switch to the matching artwork as you change poses.
- **Hair → Hair 16:** One hairstyle with a back layer behind the doll and a front layer above it. Downloading Hair 16 from Components gives you both original PNGs in a ZIP.
- **Accessories → Bonnet:** A separate piece you can mix with the hairstyles and other accessories.
- **Face → Eye contrast:** Auto matches facial ink to the Deep skin outline. Original and Lighter are available as overrides. This setting carries through to saved characters and exported images.

### Update 2 artwork

The catalog includes 49 additional PNG layers: Tops 7–10, Bottoms 6–7, Full Body 5 (six poses each), Hair 17–18, Classic/Light/Goth Makeup (complete face alternatives), Necklace, and Goth Bracelet. Clothing, hair, and compatible face/accessory layers can be selected in Studio and downloaded in Components. The new clothing and hair use selective color ramps; the Goth Bracelet is restricted to Pose 1 because it is drawn for that arm position.

## Run locally

```sh
python -m http.server 8000
```

Open [localhost:8000](http://localhost:8000). The site is static; no dependency install is required to serve it.

| To change | Start here |
| --- | --- |
| Page shell, content, and SEO | `scripts/build-pages.mjs` — then run `node scripts/build-pages.mjs` |
| Original art and its catalog | `assets/original/` and `data/assets.json` |
| Cropped thumbnails | `assets/thumbnails/` — regenerate with `python scripts/build-asset-previews.py <asset-id>` (requires Pillow) |
| Pose fitting and layer composition | `js/fitting.js` and `js/main.js` |

Run `node scripts/build-pages.mjs --check` to verify the checked-in HTML matches the template.

## Figma plugin

See [Peepol Studio for Figma](figma-plugin/README.md) for build and Figma Desktop import instructions. The plugin uses the same public artwork and Studio controls, and inserts a PNG into your Figma Design file.

## Deploy to Vercel

1. Import the repository and deploy from the project root. `vercel.json` runs the page generator and serves the static site.
2. The build uses Vercel’s production URL for canonical links, the share cover, and the sitemap. Keep Vercel’s System Environment Variables enabled, or set `SITE_URL` to your preferred HTTPS origin if you use a custom domain.
3. After deployment, open `/robots.txt` and `/sitemap.xml` on the production domain. Verify the property in [Google Search Console](https://search.google.com/search-console), submit `sitemap.xml`, and request homepage indexing via **URL Inspection**.

## Licenses

- **Code:** [MIT License](LICENSE).
- **Original illustrations by Jaynie Claire Q. Correa:** [Peepol Artwork License](ARTWORK-LICENSE.md). Personal and commercial use and modification are free; credit is optional. You may sell designs that incorporate the artwork, but you may not redistribute the original assets as a standalone pack or competing illustration library.
- **Branding and third-party material:** Neither license grants rights to the Peepol name or logos. Kalam and Nunito have their [own font license](assets/fonts/OFL.txt).
