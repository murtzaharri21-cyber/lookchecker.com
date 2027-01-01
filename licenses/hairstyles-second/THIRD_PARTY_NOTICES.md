# Asset Licensing & Third-Party Notices

This document clarifies the reuse rights for every category of code and asset included in this repository.

---

## 1. Repository Source Code — MIT License

All original application code, scripts, database schemas, procedural eyewear rendering code, and documentation (`src/`, `scripts/*.mjs`, and root configuration files) are licensed under the **MIT License** (see [`LICENSE`](./LICENSE)).

---

## 2. Original & AI-Generated Visual Assets — MIT License / CC0 1.0

The following visual assets and derived files were created specifically for this project:

- Custom vector artwork: `src/app/icon.svg`
- AI-generated studio portraits & style contact sheets:
  - `public/images/demo-portrait.jpg`
  - `public/images/demo-portrait-woman.jpg`
  - `public/images/woman-portrait.jpg`
  - `public/images/hairstyles.jpg`
  - `public/images/hairstyles-men-2.jpg`
  - `public/images/hairstyles-women-1.jpg`
  - `public/images/hairstyles-women-2.jpg`
  - `public/images/beards.jpg`
  - `public/images/beards-2.jpg`
  - `public/images/combo-men-3.jpg`
- Derived transparent overlays, thumbnails, and landmark metadata extracted from the sheets above:
  - `public/images/overlays/{m1,m2,m3,w1,w2,b1,b2,b3,bd}-*.png`
  - `public/images/thumbs/{m1,m2,m3,w1,w2,b1,b2,b3,bd}-*.jpg`
  - `public/images/overlays/meta.json`

**Reuse Rights:** To the extent copyright subsists in these original and AI-generated assets or their selection, arrangement, and post-processing, the repository authors license them under the **MIT License** ([`LICENSE`](./LICENSE)). To the extent copyright does not attach to AI-generated imagery in a given jurisdiction, the authors waive any related rights and dedicate those assets to the public domain under **[CC0 1.0 Universal (CC0-1.0)](https://creativecommons.org/publicdomain/zero/1.0/)**, granting downstream users explicit permission to copy, modify, use commercially, and redistribute them.

---

## 3. Pexels Reference Portraits & Stock-Derived Overlays — Pexels License

Thirteen stock portraits in `scripts/stock/` are included as build-time inputs for `scripts/build-overlays.mjs` and are used to extract hair-silhouette overlays (`public/images/overlays/{ms,ws}-*.png`) and composite thumbnails (`public/images/thumbs/{ms,ws}-*.jpg`).

These stock photographs and the hair cut-outs derived from them are **not** relicensed under the MIT License; they remain governed by the **[Pexels License](https://www.pexels.com/license/)**:

- Modified works (such as extracted hair overlays composited onto studio portraits inside an application) are free for personal and commercial use under the Pexels License.
- Unaltered source photographs in `scripts/stock/*.jpg` may **not** be sold standalone or redistributed as a competing stock photo collection. If you redistribute this repository as a commercial stock asset pack, remove `scripts/stock/` and regenerate or exclude the `{ms,ws}-*` overlays.

| File in `scripts/stock/` | Overlay Key | Photographer | Pexels Photo ID |
| ------------------------ | ----------- | ------------ | --------------- |
| `space-buns.jpg` | `ws-0` | Pegah Sharifi | `19896417` |
| `side-ponytail.jpg` | `ws-2` | Lê Đức Khánh | `34094289` |
| `messy-bun.jpg` | `ws-3` | Pamungkas Leader | `15262960` |
| `glam-curls.jpg` | `ws-4` | Fred Gonzales | `13328567` |
| `tousled-bob.jpg` | `ws-5` | Anna Shvets | `6283527` |
| `wispy-bob.jpg` | `ws-7` | Anna Tarazevich | `4927360` |
| `long-braids.jpg` | `ws-9` | Speak Media Uganda | `37600591` |
| `afro.jpg` | `ms-1` | Eric Moura | `20607376` |
| `short-locs.jpg` | `ms-2` | Tochukwu Ekeh | `33838425` |
| `dreads.jpg` | `ms-3` | Ron Lach | `9254556` |
| `blonde-lob.jpg` | `ws-10` | Néo Rioux | `6364028` |
| `blonde-pixie.jpg` | `ws-11` | pedro furtado | `28969181` |
| `blonde-curls.jpg` | `ws-12` | Mauricio Casas | `20167922` |

---

## 4. Machine Learning Models & WebAssembly Runtime — Apache License 2.0

Files in `public/models/` originate from Google's **[MediaPipe](https://github.com/google-ai-edge/mediapipe)** project (`@mediapipe/tasks-vision`) and are distributed under the **[Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)**:

- `public/models/face_landmarker.task` — MediaPipe Face Landmarker model bundle
- `public/models/selfie_multiclass_256x256.tflite` — MediaPipe Selfie Multiclass Segmentation model
- `public/models/vision_wasm_internal.{js,wasm}` and `public/models/vision_wasm_nosimd_internal.{js,wasm}` — MediaPipe Tasks Vision WebAssembly runtime

---

## 5. Bundled Web Fonts — SIL Open Font License 1.1

Font files in `public/fonts/` are distributed under the **[SIL Open Font License 1.1 (OFL-1.1)](https://openfontlicense.org/)**:

- `inter-variable.woff2` — Inter by Rasmus Andersson / The Inter Project Authors
- `newsreader-variable.woff2` — Newsreader by Production Type
- `manrope-{regular,medium,semibold,bold,extrabold}.ttf` — Manrope by Mikhail Sharanda / The Manrope Project Authors
