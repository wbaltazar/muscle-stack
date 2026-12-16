# Step 1 review: muscles.json

This is what to check before I move on. Run `npm run validate -- --verbose` for the live numbers.

## Counts (default settings: inconstant and extended entries excluded)

| Region | Entries | Whole muscles | Every part | Inconstant | Extended |
|---|---:|---:|---:|---:|---:|
| Head | 95 | 59 | 71 | 2 | 9 |
| Neck | 25 | 17 | 20 | 2 | 0 |
| Back | 53 | 22 | 41 | 0 | 0 |
| Thorax | 19 | 10 | 15 | 1 | 0 |
| Abdomen | 7 | 6 | 6 | 1 | 0 |
| Pelvis & perineum | 20 | 10 | 14 | 0 | 4 |
| Upper limb | 71 | 40 | 58 | 1 | 1 |
| Lower limb | 80 | 49 | 63 | 4 | 1 |
| **Total** | **370** | **213** | **288** | 11 | 15 |

Regional quizzes also include cross-listed (`alsoIn`) muscles, so for example the upper-limb quiz has 40 + 9 axio-appendicular = 49.

**Validator result:** 0 errors. 24 warnings, all `latin: null`. 33 near-collisions.

### Near-collisions that matter for the matcher (step 3)
The validator found pairs of *different* muscles within 2 edits of each other. Most differ by a qualifier word (major/minor, internus/externus, maximus/minimus). Three pairs don't, and they matter most:
- **abductor hallucis ↔ adductor hallucis: 1 edit apart**
- stylohyoid ↔ mylohyoid, and sternohyoid ↔ sternothyroid: 2 edits apart
- biceps brachii ↔ triceps brachii: 2 edits apart

Because of these, the matcher guard in step 3 will be **token-based** rather than a fixed qualifier list. Any typed word that is itself a real word in the muscle vocabulary (*adductor*, *minor*, *triceps*…) must match exactly, and only misspelled words get typo tolerance. On top of that, a fuzzy match must be unique. Every pair above becomes a test case.

- **Entries**: every row in the file (groups, muscles, parts, and inconstant/extended ones).
- **Whole muscles**: the default Name 'em all slots. A whole muscle is a `muscle` entry with no `muscle` above it.
- **Every part**: the slots in "every part" mode. These are the leaf entries.

## How to review quickly

1. Skim each region in `data/muscles.json`. Muscles are listed in subregion order, superficial to deep.
2. Look for anything **missing** or **wrongly included**. That's the most important check.
3. Then check the judgment calls below. Each one is a single field to change if you disagree.

## Judgment calls (change any of them)

### Naming
- Display names use **TA2 English** where I'm confident of it: *Fibularis*, *Anterior scalene*, *Ischiococcygeus*, *Urethrovaginal sphincter*, *Smallest scalene*. TA98, Latin and older forms are all accepted as synonyms: *peroneus*, *scalenus anterior*, *coccygeus*, *scalenus minimus*.
- Hand and foot muscles with the same name get a suffix: *Abductor digiti minimi (hand)* and *(foot)*. Lumbricals and dorsal interossei are handled the same way. The bare name, e.g. "abductor digiti minimi", is a **shared name** that the quiz resolves by region. In a whole-body quiz it fills whichever one you haven't found yet.
- Common abbreviations are accepted as exact matches only, with no typo tolerance: FDS, FDP, FPL, ECRL, ECRB, EDC, EDM, ECU, APL, EPB, EPL, EIP, APB, FPB, TFL, EHL, EDL, FHL, FDL, EDB, EHB, FDB, FHB, SCM, QL, LPS, VMO. Delete them if you want them strict.
- `latin: null` is used where I couldn't confirm an official TA Latin form. Examples: the adductor magnus "adductor part" and "hamstring part", and the numbered lumbricals and interossei. I left them blank rather than guess, and the validator lists every one as a warning.

### Structure (group → muscle → part)
- **Groups** (never a slot themselves; typing the name gets "name its members"): epicranius, arytenoid, spinotransversales (synonym "splenius"), erector spinae, transversospinales, iliopsoas, quadriceps femoris, triceps surae.
- **Erector spinae**: 3 columns (iliocostalis, longissimus, spinalis) are whole muscles, and each has 3 regional parts (lumborum/thoracis/cervicis or thoracis/cervicis/capitis).
- **Levator ani** is a whole muscle with parts pubococcygeus, puborectalis and iliococcygeus. The TA2 subdivisions of pubococcygeus (puboperinealis, puboprostaticus, pubovaginalis, puboanalis) are `extended`, so they're off by default.
- **Aryepiglottic** and **thyroepiglottic** are parts of oblique arytenoid and thyroarytenoid, as in TA98. Typing "aryepiglotticus" in whole-muscle mode credits oblique arytenoid.
- **Diaphragm**: sternal, costal and lumbar parts, with the right and left crura as sub-parts of the lumbar part.
- **Adductor minimus** is an `extended` sub-part of the adductor part of adductor magnus.
- **Chondroglossus** is a separate muscle but marked `extended`, because many texts treat it as part of hyoglossus.
- **Rotatores, interspinales, intertransversarii, levatores costarum** are whole muscles with regional parts. Multifidus has no parts.

### Placement (home region, plus `alsoIn` cross-listing)
- Trapezius, latissimus dorsi, levator scapulae and the rhomboids are in **Back**. Pectoralis major and minor, subclavius and serratus anterior are in **Thorax**. All eight are also listed in Upper limb under "Axio-appendicular."
- Psoas major and minor and iliacus are in **Lower limb**, also listed in Abdomen (posterior wall). Quadratus lumborum is in **Abdomen**.
- Piriformis and obturator internus are in **Lower limb (gluteal)**, also listed in Pelvis (pelvic wall).
- Obturator externus is in **medial thigh**, also listed in gluteal. Pectineus is in **medial thigh**.
- Levatores costarum are in **Back**, also listed in Thorax (wall). Cremaster is in **Abdomen**, also listed in Pelvis.
- Anconeus is in **posterior arm**, also listed in posterior forearm.
- Palatoglossus is in **palate**, also listed in tongue. Palatopharyngeus is in **palate**, also listed in pharynx.
- Adductor pollicis is in **Hand: central**. It's not tagged `thenar`.
- Platysma is in **Neck**.

### Layers (anatomical depth within the region)
Layers are assigned by dissection depth. Campaign stages will be built from subregions and layers together, so an odd layer label won't break progression. Points to check:
- Back: trapezius and latissimus are superficial. Rhomboids, levator scapulae and serratus posteriors are intermediate. All intrinsic back muscles are deep.
- Thorax: pectoralis major is superficial. Pectoralis minor, subclavius, serratus anterior and the external intercostals are intermediate. The rest are deep.
- Sole: layer 1 is superficial, layers 2–3 are intermediate, layer 4 is deep. Subregions `sole_1`…`sole_4` preserve the exact layer.

### Default exclusions
- **Inconstant** (off by default): transversus menti, ceratocricoid, levator glandulae thyroideae, smallest scalene, sternalis, pyramidalis, palmaris longus, psoas minor, fibularis tertius, plantaris, opponens digiti minimi (foot).
- **Extended** (off by default): the 6 intrinsic auricular muscles, incisivus labii superioris/inferioris, chondroglossus, articularis cubiti, the TA2 levator ani subdivisions, and adductor minimus.
- **Sex-specific**: compressor urethrae and urethrovaginal sphincter are `sex: "female"`, and puboprostaticus is `male`. These are included by default.

### Deliberately excluded (smooth muscle or not a TA muscle)
Superior and inferior tarsal muscles, orbitalis, suspensory muscle of duodenum, rectococcygeus, rectourethralis, internal anal and urethral sphincters, arrector pili, dartos. Also excluded: non-TA groupings such as "hamstrings", "rotator cuff", "pes anserinus" and "deep lateral rotators". These are **tags** you can quiz on, not entries.

## Not done yet (by design)
- Origin, insertion, innervation, action and blood supply are empty. I'd fill them per region with sources once the names are signed off.
- TA numeric IDs are not included.
