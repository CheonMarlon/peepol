# Peepol Studio for Figma

A free Figma Design plugin based on the web Studio. It includes all six poses, all three skin tones, and the complete public wardrobe: clothing, hair, faces, makeup, accessories, and backgrounds. It uses the same fit rules, recoloring controls, and artwork as the website. The artwork is bundled and the plugin needs no network access.

## Build and open in Figma Desktop

From this folder, using Node.js 22 or newer:

```sh
npm ci
npm run build
```

1. Open a Figma Design file in the desktop app. From **Plugins → Development → New plugin**, create a Design plugin to get a Figma-assigned plugin ID. For the Community release, do this under the creator's Figma account.
2. Copy only the `id` from Figma's generated manifest into this folder's `manifest.json`, replacing the all-zero placeholder. Keep the rest of this project's manifest.
3. In **Plugins → Development → Import plugin from manifest**, select `figma-plugin/manifest.json`. Run **Peepol Studio** from the Development menu. For subsequent changes, rebuild and rerun the plugin.
4. Dress a doll and click **Add to Figma**. This inserts a selected 828 × 1296 PNG image on the current page. To include a backdrop, pick one in **Backgrounds** and check **Include background**. Use Figma's Export panel to save the inserted image to disk.

## Verify and publish

Run `npm test` (requires Microsoft Edge, or set `BROWSER_CHANNEL` to another installed Playwright browser channel). It exercises the offline interface and tests the insertion bridge against a mock Figma API. Before submitting to Community, run the built plugin in Figma Desktop and check that artwork loads, the window fits, and **Add to Figma** inserts both a transparent doll and a doll with an illustrated backdrop. Publish the tested plugin from the creator's Development menu as a free Community plugin.

The Gumroad Premium Wardrobe is a separate Figma Design file. This build bundles the public catalog in `data/assets.json` and the Studio artwork it references.

Original illustrations by Jaynie Claire Q. Correa; see the [Peepol Artwork License](../ARTWORK-LICENSE.md).
