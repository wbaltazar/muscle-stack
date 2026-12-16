# Step 4: Anatomy asset and license report

> **Update (2026-12-15, approved): Z-Anatomy downloaded** to the git-ignored cache (`.cache/z-anatomy/`, see SOURCE.md there: commit 9a4ec0a5, SHA-256 `e0296885…d9da736`). Z-LICENSE now says the NonCommercial terms cover only material "shared from 2027", so this pre-2027 copy is CC BY-SA 4.0. It has real meshes for the facial, chewing, abdominal-wall and several back/foot muscles BodyParts3D lacks, but not the perineal pouch, ear, intrinsic tongue or middle-ear muscles. It is now used (2026-12-16) for the face, jaw, abdomen, back and foot close-up views, muscle and bone objects only; credits and license are on the Credits page.
>
> **Update (step 5, approved):** BodyParts3D 4.0 `isa_BP3D_4.0_obj_99.zip` (SHA-256 `ac7d9ab0…504793`) is now used to generate the upper-limb maps. The 4.0 OBJ headers point to the current license page rather than stating CC BY-SA. Credits are in the app (Home → Credits & licenses). Z-Anatomy, OpenStax and the others are not used.

_Researched 2026-12-15. **At the time of this report, no asset had been downloaded into the project or used.** The only downloads were BodyParts3D's two parts-list text files (≈184 KB), which you approved, saved to a scratch folder for the coverage count. Not legal advice. Licenses were read from each publisher's own pages, cited below._

## Bottom line

1. **BodyParts3D is now CC BY 4.0**, not CC BY-SA as commonly cited. The change is dated 2025-02-27. Assets we generate from it can be released under any license we choose, with attribution and no share-alike. It's the best base for both the 2D SVGs and the 3D viewer.
2. **It is not complete.** It covers about **160 of the 213** quiz muscles (≈75%). Coverage is excellent for the limbs, neck, back and thorax. It is poor for the **head** (no facial, mastication, middle-ear or intrinsic tongue muscles), the **abdominal wall** (only external oblique) and the **perineum**.
3. **Upper limb (step 5) is covered: 39 of 40 muscles.** Only palmaris brevis is missing. Step 5 can go ahead on BodyParts3D alone.
4. **Z-Anatomy** might fill the gaps, but I couldn't confirm it. Its object list is only inside an 86.7 MB Blender file. Its license is CC BY-SA 4.0, with a stated switch to **NonCommercial from 2027**.
5. **OpenStax is NOT usable as assumed.** Its art is **CC BY-NC-SA 4.0**, not CC BY.
6. The **1918 Gray's plates are public domain** and are the cleanest legal fallback for hand-built 2D diagrams of the gaps.

## Source by source

| Source | License (verified) | Share-alike | Non-commercial | Format | Muscle coverage | Verdict |
|---|---|---|---|---|---|---|
| **BodyParts3D 4.0** (DBCLS) | **CC BY 4.0**, license section updated 2025-02-27 | No | No | OBJ, one file per element; FMA-named parts lists | ≈75% of our quiz muscles (table below) | ✅ **Primary source** |
| **Z-Anatomy** | CC BY-SA 4.0 "before 2027"; CC BY-NC-SA 4.0 "from 2027" | Yes | From 2027 | Blender template only (Z-Anatomy.zip, 86.7 MB) | Unverified | ⚠️ Possible gap-filler; needs inspection |
| **Gray's Anatomy 1918 plates** (Wikimedia Commons) | Public domain (US: published before 1931; author died over 100 years ago) | No | No | Scans: 281 muscle plates, 140 with SVG versions | Broad, including face and perineum, but 2D and not split per muscle | ✅ Fallback for 2D gaps; check each file |
| Häggström muscle diagrams (Commons) | Public domain (based on Gray's 1918) | No | No | PNG only, not split per muscle | Overview only | ➖ Reference only |
| Other Commons SVGs | Mostly CC BY-SA 3.0/4.0 (per file) | Yes | No | SVG, per-muscle structure unverified | Scattered | ➖ Case by case; some are redrawn from OpenStax ⇒ NC risk |
| **OpenStax A&P 2e** | **CC BY-NC-SA 4.0** for OpenStax-owned figures | Yes | **Yes** | Raster figures | Overview figures | ❌ Avoid: NC and SA, plus a no-AI-training clause |
| **Servier Medical Art** | CC BY 4.0 | No | No (but the terms add a vague "no commercial purposes" line) | PNG and PPTX; no SVG | Generic muscle and fiber illustrations, not a per-muscle atlas | ➖ Icons or decoration only; the terms forbid scraping |
| Human Reference Atlas, AnatomyTOOL | Couldn't verify (page only renders with JavaScript / 404) | – | – | – | – | ❔ Not pursued |
| Netter, modern Gray's/Elsevier, Kenhub, Visible Body, etc. | Copyrighted | – | – | – | – | 🚫 Excluded per your instruction |

### BodyParts3D details
- **License text** (official README and license page): CC Attribution 4.0 International, with the credit line *"BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International"*. The update history says the license section was updated **2025/02/27**.
- **Caveat:** older releases and OBJ file headers state **CC BY-SA 2.1 Japan**, and the official pages don't say whether the change is retroactive. **Mitigation:** download only the current LATEST package, record its URL, date and checksum in `assets/manifest.json`, and cite CC BY 4.0. If you'd rather be conservative, we could release our derived SVGs as CC BY-SA anyway. That's compatible either way.
- **Archive terms of service** (NBDC/JST, 2025-10-27; read in full): it defers to each dataset's CC license and adds only generic rules (no attacks on the service, no excessive load). Japanese law governs. **No extra restrictions.**
- **Data:** release 4.0 (2013-06-19), an adult male. OBJ zips are `isa_BP3D_4.0_obj_99.zip` (136 MB) and `partof_BP3D_4.0_obj_99.zip` (62 MB), both with 99% polygon reduction. Parts lists map FMA IDs to English names. Left and right sides are separate meshes.

### BodyParts3D coverage of our default quiz (213 whole-muscle slots)

Computed by matching every name, Latin name and synonym in `muscles.json` to the FMA names, then hand-checking each miss.

| Region | Slots | Covered | Missing |
|---|---:|---:|---|
| Neck | 17 | **17** | – |
| Upper limb | 40 | **39** | palmaris brevis |
| Lower limb | 49 | **46** | articularis genus, extensor digitorum brevis, dorsal interossei (foot) |
| Back | 22 | **20** | latissimus dorsi, multifidus |
| Thorax | 10 | **9** | subcostales |
| Pelvis & perineum | 10 | **3** | all superficial/deep pouch muscles (bulbospongiosus, ischiocavernosus, superficial and deep transverse perineal, external urethral sphincter, compressor urethrae, urethrovaginal sphincter). Present: levator ani parts, coccygeus, external anal sphincter |
| Abdomen | 6 | **1** | rectus abdominis, internal oblique, transversus abdominis, cremaster, quadratus lumborum |
| Head | 59 | **25** | every facial-expression muscle, masseter, temporalis, both pterygoids, tensor tympani, stapedius, styloglossus, palatoglossus, the 4 intrinsic tongue muscles |
| **Total** | **213** | **≈160 (75%)** | ≈53 |

Covered head muscles include the extra-ocular muscles, the larynx, the pharyngeal constrictors, the palate (except palatoglossus), genioglossus and hyoglossus.

### Z-Anatomy details
- **License:** the README says CC BY-SA 4.0. The project's own license document (Z-LICENSE) says *CC-BY-SA 4.0 (Before 2027) or CC-BY-NC-SA 4.0 (From 2027)*. It doesn't say whether material already released changes. **If we use it, we should take the current release before 2027-01-01 and record the date.**
- **NonCommercial parts:** the inner ear (CC BY-NC-SA) and kidney (CC BY-NC) reference models. These are not muscles, but **we must not take the file wholesale**. We'd export only the muscle objects.
- **Source:** "models derived from BodyParts3D". Nothing I could read says whether it remodeled or added the muscles BodyParts3D lacks. Its attribution text is also inconsistent: the README credits BodyParts3D as CC BY-SA 2.1 JP, but the license document says CC BY 4.0.
- **Consequence if used:** any asset derived from Z-Anatomy must be **CC BY-SA 4.0**. That's fine for a free site, but the SVG/mesh folder would carry that license.

## Recommended plan

1. **Step 5 (upper limb): BodyParts3D only.** Write a build script that loads the upper-limb OBJ meshes and renders orthographic anterior, posterior and lateral views. A layer view is made by removing the more superficial muscles. The script traces each muscle's visible outline into one `<path id="<muscle_id>">` per muscle and writes the SVG plus `assets/manifest.json` (source, URL, date, checksum, license, changes made). Palmaris brevis stays recall-only (Name 'em all and Identify-by-name) until there's an asset for it.
2. **Gaps (head, abdominal wall, perineum, and the few limb/back muscles), in order of preference:**
   - a. **Check Z-Anatomy.** Download Z-Anatomy.zip (86.7 MB), list its objects and see whether the missing muscles exist as separate meshes. If they do, use them under CC BY-SA 4.0, but only the muscle objects, and only before 2027.
   - b. **Build 2D diagrams from the public-domain 1918 Gray's plates.** Split them into per-muscle paths. This is legally clean, but slower, and the drawing style won't match the rendered views.
   - c. Leave them **recall-only** until an asset exists. The game already handles this per muscle.
3. **The credits page** is generated from the manifest. It includes the BodyParts3D credit line above, and the Z-Anatomy / Gray's credits if used.

## Sources
- BodyParts3D README (LATEST): https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/README_e.html
- BodyParts3D download / license: https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html · https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html
- BodyParts3D 2011 README (comparison): https://dbarchive.biosciencedbc.jp/data/bodyparts3d/20110915/README_e.html
- NBDC Terms of Service: https://dbarchive.biosciencedbc.jp/files/nbdc_riyou_kiyaku_en.pdf
- BodyParts3D parts lists: …/LATEST/isa_parts_list_e.txt, …/LATEST/partof_parts_list_e.txt
- Z-Anatomy models repo and license pointer: https://github.com/Z-Anatomy/Models-of-human-anatomy (Readme.md, License.txt → Z-LICENSE Google Doc)
- OpenStax A&P 2e, chapter 11.2 (license footer): https://openstax.org/books/anatomy-and-physiology-2e/pages/11-2-naming-skeletal-muscles
- Servier Medical Art terms: https://smart.servier.com/terms-of-use/
- Commons: https://commons.wikimedia.org/wiki/Template:PD-Gray%27s_Anatomy_plate · https://commons.wikimedia.org/wiki/Category:Gray%27s_Anatomy_plates · https://commons.wikimedia.org/wiki/File:Muscles_anterior_labeled.png
