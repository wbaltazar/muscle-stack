# Muscle Stack: Project Plan

A free, static, phone-friendly game for learning every named skeletal muscle at the level of a medical anatomy course. It uses Terminologia Anatomica names and includes the deep layers.

This is a plan only. No code has been written. There are review gates after **Step 1** (data and validator) and **Step 4** (asset and license research).

---

## 0. Decisions I've made (change any of them)

| Topic | Decision | Why |
|---|---|---|
| Canonical names | **TA2 (FIPAT, 2019) English** is the display name. TA98 English, Latin (`Musculus …`), older forms and eponyms go in `synonyms[]`. | TA2 is current. Many students still learn TA98 forms, so both have to be accepted. |
| Paired muscles | Stored once (`bilateral: true`). There are no left or right entries. | Per your spec. |
| Inconstant muscles | Included, with `inconstant: true` (palmaris longus, plantaris, pyramidalis, psoas minor, fibularis tertius, sternalis, scalenus minimus, levator glandulae thyroideae, etc.). They're **off by default** in scoring and can be turned on in settings. | Without this, "57/57" would be impossible to reach for a reason you can't fix by studying. |
| Smooth muscle | Excluded (suspensory muscle of the duodenum, rectococcygeus, arrector pili, tarsal muscles, etc.). | You asked for skeletal muscle only. Striated muscles that don't attach to bone are **included**: extraocular, tongue, larynx, pharynx, perineal sphincters, cremaster, diaphragm. |
| Muscles that belong to two regions | Each has one home `region`, plus `alsoIn: [{region, subregion}]` (e.g., piriformis and obturator internus: pelvis wall + gluteal; psoas major: posterior abdominal wall + hip; palatoglossus: palate + tongue). | It counts once in a whole-body quiz and still appears in both regional quizzes. |
| Attachments, innervation, actions | The schema has fields for them, but they're **left empty in Step 1**. | I'd rather not ship unchecked attachments to a med student. They can be filled in later, per region, with a `sources` field. |
| TA numeric IDs | I won't include them unless you want me to source them. | I can't reliably produce TA2 ID numbers from memory, and I won't make them up. |
| Code license | MIT for code. Art assets keep their own licenses (likely CC BY-SA; see §6). | Code and assets stay in separate folders so the share-alike terms don't spread to the code. |

---

## 1. Data schema (`data/muscles.json`)

One file is the source of truth. It contains the region and subregion tables as well as the muscles, so the validator can check every reference.

```ts
// src/core/types.ts
type RegionId = "head" | "neck" | "back" | "thorax" | "abdomen"
              | "pelvis_perineum" | "upper_limb" | "lower_limb";
type Layer = "superficial" | "intermediate" | "deep";
type Kind  = "muscle"  // a standalone muscle (it may also have parts, e.g. biceps femoris)
           | "group"   // a collective TA name only (erector spinae, levator ani, quadriceps femoris, triceps surae)
           | "part";   // a head, belly, part or column (long head of biceps femoris, iliocostalis lumborum)

interface MuscleFile {
  version: string;               // data version, bumped on edits
  nomenclature: "TA2-2019";
  regions: { id: RegionId; name: string;
             subregions: { id: string; name: string; order: number }[] }[];
  muscles: Muscle[];
}

interface Muscle {
  id: string;                    // snake_case, stable, never reused: "biceps_femoris_long_head"
  name: string;                  // TA2 English display name
  latin: string;                 // "Musculus biceps femoris, caput longum"
  synonyms: string[];            // TA98, eponyms, common forms: ["peroneus longus"]
  region: RegionId;
  subregion: string;             // must exist in regions[].subregions
  layer: Layer;
  kind: Kind;
  parent: string | null;         // id of a group/muscle; any depth (erector spinae → iliocostalis → iliocostalis lumborum)
  bilateral: boolean;
  inconstant?: boolean;
  alsoIn?: { region: RegionId; subregion: string }[];
  tags?: string[];               // non-TA teaching groupings: "rotator_cuff", "hamstrings", "thenar", "pes_anserinus"
  // optional, filled in later:
  origin?: string; insertion?: string; innervation?: string;
  action?: string; bloodSupply?: string; sources?: string[];
}
```

> **As built in step 1** (see `src/core/types.ts`), the schema also has: `latin: string | null` (null where the TA Latin wasn't confirmed), `extended` (obscure entries, off by default), `sex` (female/male-only structures), and a top-level `sharedNames` whitelist for names used by more than one entry (hand vs foot "abductor digiti minimi"), which the quiz resolves by region.

**Groups and parts can be played both ways.** Every quiz has a granularity setting:

- **Whole muscles** (default): the slots are `muscle` entries with no `muscle` above them (groups such as erector spinae or quadriceps are never slots; their members are). Typing a part name ("short head of biceps femoris") credits the muscle and shows "accepted as Biceps femoris." Typing a group name ("quadriceps") gives a nudge: "name its members."
- **Every part**: the slots are leaf entries among the included set. Typing a parent name gives a nudge ("Name its parts") and no credit.

Non-TA groupings (hamstrings, rotator cuff) are `tags`, not entries. They can still be used as quiz filters ("Rotator cuff quiz").

**Scope (estimated ~340–380 entries including groups and parts):**

| Region | Subregions |
|---|---|
| Head | scalp/epicranius, auricular (extrinsic + intrinsic\*), orbital/palpebral, nasal, oral/buccal, mastication, extraocular, middle ear, tongue (intrinsic + extrinsic), soft palate, pharynx, larynx |
| Neck | superficial (platysma, SCM), suprahyoid, infrahyoid, scalene/lateral vertebral, prevertebral |
| Back | superficial (appendicular), intermediate (serratus posteriors), deep: splenius, erector spinae (3 columns × parts), transversospinalis (semispinalis, multifidus, rotatores), short segmental, suboccipital |
| Thorax | pectoral, thoracic wall (intercostals, subcostales, transversus thoracis, levatores costarum†), diaphragm |
| Abdomen | anterolateral wall, posterior wall (quadratus lumborum; psoas is cross-listed), cremaster |
| Pelvis & perineum | pelvic diaphragm (levator ani parts per TA2, ischiococcygeus), pelvic wall (cross-listed), deep perineal pouch, superficial perineal pouch, anal sphincter |
| Upper limb | shoulder/scapular, pectoral (cross-listed), arm anterior/posterior, forearm anterior (superficial/intermediate/deep) and posterior (superficial/deep), hand: thenar, hypothenar, central (lumbricals, interossei, adductor pollicis), palmaris brevis |
| Lower limb | gluteal, iliac/hip flexors, anterior thigh, medial thigh, posterior thigh, leg anterior/lateral/posterior (superficial/deep), dorsum of foot, sole: **layers 1–4** |

\* You decide whether to include the intrinsic auricular muscles (helicis major/minor, tragicus, antitragicus, transverse and oblique auricular). See the open questions.
† TA puts levatores costarum under the back muscles. I'll follow TA and cross-list them to the thorax.

**Layers** for regions that aren't naturally layered (head, neck) are assigned by dissection depth, and the campaign stages are defined separately (§5), so the game never relies on a forced superficial/intermediate/deep split.

## 2. Validator (`scripts/validate-data.ts`, run with `npm run validate` and in CI)

It fails on:
- duplicate `id`s, or ids that aren't `^[a-z0-9_]+$`
- a `region` or `subregion` that isn't in the tables, or any region with zero muscles (so a missing region is caught)
- `parent` pointing to a missing id, parent cycles, or `kind: "part"` without a parent
- a `group` with no children
- **synonym collisions**: two different ids whose names or synonyms normalize to the same string, using the *same* `normalize()` function as the game matcher. The one allowed case is a deliberate parent/child alias, which must be whitelisted explicitly.
- missing required fields or invalid enum values

It warns on:
- **near-collisions**: forms from different ids within edit distance ≤2 (teres major/minor, rhomboid major/minor, psoas major/minor, obliquus capitis superior/inferior). These must be protected by the matcher's qualifier rule (§3), and the warning list doubles as a test fixture.
- region counts that differ a lot from the expected scope table, as a sanity check

## 3. Answer matcher (`src/core/match.ts`, pure, Vitest)

Pipeline: `normalize(input)` → exact lookup in a prebuilt index → word-order-insensitive lookup → guarded fuzzy lookup.

1. **Normalize**: Unicode NFD and strip accents, lowercase, `&` → `and`, strip punctuation and hyphens, collapse whitespace. Drop a leading `musculus`/`m`/`mm` and a trailing `muscle`/`muscles`/`m`/`mm`. Map number words and ordinals (`1st` = `first` = `i`) for lumbricals and interossei.
2. **Exact**: a hash map from every normalized name and synonym to its id, built once from the data.
3. **Word order**: compare sorted token bags with "of" and "the" removed, so "long head of biceps femoris" = "biceps femoris long head."
4. **Fuzzy** (Damerau–Levenshtein): allow 0 edits for names of ≤4 characters, 1 for 5–8, and 2 for 9 or more. The match is accepted only if:
   - **real words must match exactly**: any typed word that is itself a word in the muscle vocabulary (major/minor, abductor/adductor, internus/externus, biceps/triceps, …) must match the candidate's word exactly. Only misspelled words get typo tolerance. This stops "teres minor" being accepted as teres major, and catches pairs a fixed qualifier list would miss, such as abductor/adductor hallucis (1 edit apart) and stylohyoid/mylohyoid.
   - **the best candidate is unique**: no other id is within the same distance.
5. **Region scoping**: in a regional quiz, a valid muscle from another region returns `{status: "wrong_region"}`. The UI says "that's in the lower limb," with no credit and no penalty.
6. It returns `{status: "correct" | "typo_accepted" | "already_found" | "wrong_region" | "no_match", id?, matchedForm?}`. The UI shows the canonical name when a typo is accepted, so you see the correct spelling.

All synonyms live in `muscles.json`. The matcher contains no muscle-specific strings.

## 4. Game logic modules (all pure, all in `src/core/`, all tested)

- `quiz.ts`: builds a slot list from (region | layer | subregion | tag | ids) × granularity × includeInconstant. Handles Name 'em all state transitions: start, submit, give up, timeout → missed list.
- `leitner.ts`: 5 boxes, tracked **per muscle per skill**. "Recall" (Name 'em all, Identify) and "locate" are separate skills, because knowing a name doesn't mean you can find the muscle. A correct answer moves it up one box, a miss sends it to box 1. Review intervals: box 1 = every session, box 2 = 1 day, box 3 = 3 days, box 4 = 7 days, box 5 = 21 days. `dueItems(now)` drives **Review weak muscles**: due items first, then boxes 1–2.
- `scoring.ts`: stars per stage attempt. ★ = finished with ≥70% accuracy, ★★ = ≥90%, ★★★ = 100% and under par time (par is about 5 s per item for typing, 4 s for locate; tunable). Streak = consecutive correct answers within a run, plus a daily-play streak.
- `campaign.ts`: unlock rules. A stage unlocks when the previous stage has ≥1★ in that region. **Mastered** = ★★★ in every stage of the region in all three modes **and** every muscle in it is at Leitner box ≥4 in both skills.
- `storage.ts`: a single versioned localStorage key (`muscle-stack:v1`) with a migration hook. **Export/import progress as JSON**, since there are no accounts. The leaderboard keeps the top 10 local best times per stage and mode, with dates.

## 5. Campaign (`data/campaign.json`)

Stages are data, not code: each is `{id, title, region, filter, unlocks}`, where `filter` can be a layer, subregion or tag. This keeps the "Stack" progression independent of the anatomical schema. Proposed order: Upper limb → Back → Thorax → Abdomen → Lower limb → Neck → Head → Pelvis & perineum. Within each region the stages go superficial → intermediate → deep (for example, Lower limb ends with plantar layers 1 → 4).

## 6. Visuals and licensing (research in Step 4, then report back)

> **Update after step 4:** see [ASSETS_REPORT.md](ASSETS_REPORT.md). BodyParts3D is now **CC BY 4.0** (since 2025-02-27), so derived assets don't need to be share-alike. It covers about 75% of quiz muscles, including 39 of 40 in the upper limb, but has gaps in the head, abdominal wall and perineum. OpenStax turned out to be CC BY-NC-SA and is excluded.

Candidates to verify, reading the license text itself and the license of each individual file:
- **BodyParts3D** (DBCLS): listed as CC BY-SA 2.1 Japan. Per-structure meshes with FMA ids, which map well onto our ids.
- **Z-Anatomy**: listed as CC BY-SA 4.0. Built partly on BodyParts3D, with more complete muscle coverage.
- **Wikimedia Commons**: checked file by file. The 1918 *Gray's Anatomy* (20th US edition) plates are public domain, which is different from the modern copyrighted Gray's. Many SVG muscle diagrams are CC BY-SA. OpenStax *Anatomy & Physiology* figures are CC BY 4.0, and Servier Medical Art is CC BY 4.0. These are additional candidates I'll check.
- **Off-limits**: Netter, modern Gray's/Elsevier, Kenhub, Complete Anatomy, Visible Body, TeachMeAnatomy images, and anything without a clear license.

**Likely recommendation** (to confirm in Step 4): **generate the 2D SVGs from the 3D meshes** instead of hand-tracing pictures. A script loads the BodyParts3D or Z-Anatomy muscle meshes, renders orthographic anterior/posterior/lateral views, hides the superficial layers to produce the deep views, and writes one `<path id="<muscle_id>">` per muscle. That gives:
- clean provenance (a CC BY-SA derivative, attributed)
- ids that match `muscles.json` automatically
- consistent style across all regions, and a shared pipeline with the Phase 2 three.js viewer

Consequence: the generated SVGs (and any modified meshes) must be released **CC BY-SA** with attribution. That's fine for a free static site; it just has to be stated on the credits page.

Known risk: BodyParts3D is thin on very small structures (some laryngeal, auricular and middle-ear muscles). For those I'd use inset diagrams from verified PD or CC sources, or leave them as recall-only until an asset exists. The data gets a `hasAsset` field per view, computed at build time, so Locate and Identify only ask about muscles that can actually be drawn.

**Mobile hit-testing**: tiny paths (lumbricals, interossei, suboccipitals) get an expanded invisible hit stroke. If a tap lands within the tolerance of more than one muscle, the game zooms in instead of guessing. Pinch and pan come from a small gesture library on the SVG `viewBox`.

**Credits page**: generated from `assets/manifest.json`. Each asset records source URL, author, license, license URL and modifications, and the validator fails if any SVG lacks a manifest entry.

## 7. Tech and project layout

Vite + React + TypeScript, Vitest, ESLint/Prettier, deployed as a static site to GitHub Pages (Netlify also works). No backend.

```
muscle-stack/
  data/            muscles.json, campaign.json
  scripts/         validate-data.ts, (step 4+) build-svgs/
  assets/          svg/<region>_<view>.svg, manifest.json   ← CC BY-SA, separate LICENSE
  src/core/        types, normalize, match, quiz, leitner, scoring, campaign, storage  (pure + tests)
  src/ui/          screens: Home, CampaignMap, NameEmAll, Locate, Identify, Review, Credits, Settings
  src/ui/components/ MuscleMap (SVG + pan/zoom + hit-test), SlotList, ProgressBar, Timer
```

## 8. Build order and gates

> **Status (2026-12-16):** steps 1–5 done, plus the map half of step 7: Locate/Identify cover all eight regions (73 views; BodyParts3D, plus Z-Anatomy for face, jaw, abdomen, back and foot views). Whole muscles drawn per region with default settings: head 43, neck 15, back 22, thorax 10, abdomen 7, pelvis 5, upper limb 47, lower limb 48. Step 6 (campaign, spaced repetition) and the 3D viewer are next.

1. **Data schema, complete `muscles.json`, validator** → **STOP for your review.** I'll include a per-region count summary and a list of every judgment call (TA2 vs TA98 choices, how parts are split, layer assignments) so you can check the anatomy quickly.
2. Name 'em all mode (playable without images)
3. Matcher plus tests. I'll actually write the matcher and its tests *before* the Name 'em all UI, since the mode depends on it.
4. Asset and license research → **STOP and report** (what I found, the exact license terms, coverage gaps, and the recommended pipeline). No assets are used before you approve.
5. Upper limb Locate + Identify, end to end
6. Campaign, stars, spaced repetition, review mode
7. All regions, then the three.js 3D viewer with layer peeling

## 9. Open questions for you

1. **Intrinsic auricular muscles and other obscure TA entries** (levator glandulae thyroideae, TA2's newer levator ani subdivisions such as puboperinealis, pubo-analis, puboprostaticus/pubovaginalis): include them as normal entries, include them as `inconstant`/optional, or leave them out?
2. **Default granularity** for Name 'em all: whole muscles (my default) or every part?
3. **Sex-specific perineal muscles** (compressor urethrae, sphincter urethrovaginalis): include both sets. Is that OK?
4. **Hosting**: GitHub Pages (my default) or Netlify?
