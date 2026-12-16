# Muscle Stack

A free browser game for learning every named human skeletal muscle (TA2 names, deep layers included).
See [PLAN.md](PLAN.md) for the roadmap and [DATA_REVIEW.md](DATA_REVIEW.md) for the data decisions.

## Run it

Needs Node 20+. On this machine Node lives in `~/.local/node/bin`.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: matcher, quiz logic, data checks
npm run validate   # check data/muscles.json (add -- --verbose for every warning)
npm run build      # validate + typecheck + static build into dist/
npm run maps       # regenerate the muscle maps (needs the BodyParts3D cache, below)
```

## Games

- **Name 'em all**: type every muscle in a region against the clock.
- **Locate**: a muscle is named; tap it. Switch views (front, back, side, palm, back of hand) and layers.
- **Identify**: a muscle is highlighted; type its name.
- **Facts**: a muscle is shown and named; pick its origin, insertion, action or innervation from four choices (choose which of the four on the home screen). Wrong options come from nearby muscles and skip anything that overlaps the right answer (`src/core/factsQuiz.ts`).

After answering in any of these, tap a muscle to load its facts in the side panel (the **Facts** chip turns this off); Locate also names it in the top line.

The facts live in `data/muscles.json` (`origin`, `insertion`, `action`, `innervation`; a part without its own value uses its muscle's). They are drafted in `scripts/facts/<region>.py` and written in with `python3 -I scripts/facts/merge.py`. Until a reviewer sets `factsReviewed: true` on an entry, the app labels its facts as a draft.

### Nerve plexuses

Brachial, lumbosacral and cervical plexus schematics (roots → trunks → divisions → cords → branches), drawn for this project in `src/core/plexusData.ts`. Four games: **Study** (labelled; tap any structure for its roots, origin, branches, muscles supplied and skin area), **Locate**, **Identify** (typed; forgives "nerve", typos and AIN/PIN/MCN/LFCN) and **Quiz** (which nerve supplies a muscle, what a nerve supplies, spinal roots, what it comes from).

The muscles each nerve supplies are not listed by hand: each nerve has regexes matched against the muscles' innervation facts (`src/core/plexus.ts`), and the most specific nerve wins (a branch beats its parent). A muscle with two nerves (FDP, subscapularis) is listed under both but never asked as "which nerve supplies…". Fixing an innervation fact updates the plexus too. Posterior (deep) structures are drawn underneath so crossings read as over/under.

Locate and Identify cover every region. Most views come from BodyParts3D (CC BY 4.0); the face, jaw, abdomen, back and foot close-up views come from Z-Anatomy (CC BY-SA 4.0, a copy taken before its 2027 license change). Muscles neither source models (buccinator, ear, intrinsic tongue, middle ear, cremaster, perineal pouch and a few others) stay in Name 'em all.

## Muscle maps

The maps in `public/maps/` (one JSON of SVG paths plus a grayscale shading PNG per view) and `data/map-index.json` are generated from BodyParts3D (CC BY 4.0, see [ASSETS_REPORT.md](ASSETS_REPORT.md)) and committed, so the app never needs the 3D models. To regenerate them, put these files from https://dbarchive.biosciencedbc.jp/data/bodyparts3d/LATEST/ in `.cache/bodyparts3d/` (git-ignored): `isa_BP3D_4.0_obj_99.zip`, `isa_element_parts.txt`, `isa_parts_list_e.txt`. Then run `npm run maps`.

Views marked `source: "za"` use Z-Anatomy instead. Put `Z-Anatomy.zip` from https://github.com/Z-Anatomy/Models-of-human-anatomy in `.cache/z-anatomy/` (the provenance of the copy used, commit 9a4ec0a5 from before 2027-01-01, is in `SOURCE.md` there; later releases are CC BY-NC-SA and must not be used). A view never mixes the two sources, because Z-Anatomy reposed some bones.

- `scripts/assets/map-bp3d.ts` links each muscles.json entry to a right-side BodyParts3D concept by name (`data/bp3d-map.json`).
- The same script writes a 3D model per distinct view (`public/3d/<name>.json` + `.bin`: per-muscle parts plus one bone part, simplified by vertex clustering, int16 positions). After answering, the 3D button opens it in a small WebGL viewer (`src/ui/gl3d.ts`, no 3D library), loaded only when first used, with Others: Solid / See-through / Hidden and Bone toggles; tap a muscle to name it.
- `scripts/assets/map-za.ts` links entries to Z-Anatomy object names (`data/za-map.json`); `blend.ts` is a small read-only .blend reader (nothing in the file is executed) and `za.ts` picks mesh objects only. `curveTube` turns Z-Anatomy's nerve curves into tubes, both for the 3D nerve views in the brachial and lumbosacral games (`build-maps.ts --nerves`, mapping in `src/core/plexus3d.ts`) and for the Nerve plexuses menu backgrounds (`build-maps.ts --decor`, written to `public/decor/`).
- `scripts/assets/build-maps.ts` holds one scene per region (camera, bones, crop, cut-away plane, layers). It renders each view with a small z-buffer rasterizer (`raster.ts`) and traces every muscle's visible region into a path whose id is the muscles.json id. Limbs use the right side; trunk and head use both sides under one id. A muscle drawn only as its heads (biceps) is found through its parts. Deeper layers are kept only when they reveal something. `npm run maps -- neck head` rebuilds just those regions (pass the args to build-maps).

## Layout

- `data/muscles.json`: the single source of truth for muscle content
- `src/core/`: pure game logic with unit tests (no React)
  - `normalize.ts`, `distance.ts`: text normalization and edit distance
  - `matcher.ts`: forgiving answer matching (synonyms, word order, guarded typos)
  - `quiz.ts`: Name 'em all state (scope, slots, crediting, timer)
  - `maps.ts`, `locate.ts`: map views and the Locate/Identify rounds
  - `dataChecks.ts`: the validator's checks
- `src/ui/`: React screens
- `scripts/validate-data.ts`: validator CLI
- `scripts/assets/`: map generator (build time only)

## How answers are matched

1. Normalize: case, accents, punctuation, hyphens, a "muscle"/"m." anywhere, "of"/"the", and number forms (1st = first = 1).
2. An exact name, Latin name or synonym from the data, including word-order variants. Parts also accept their parent's synonyms ("long head of triceps").
3. A typo: up to 1 edit for answers of 5–8 letters, 2 for longer ones, if the match is unique. A typed word never swaps for its rival word: the data's own minimal pairs (major/minor, abductor/adductor, biceps/triceps, stylohyoid/mylohyoid…) are learned automatically.

While you type, only exact answers auto-fill, and an answer waits for Enter if it's the start of another open answer ("biceps" while "biceps femoris" is still open). Enter applies typo tolerance.
