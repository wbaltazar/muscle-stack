// 3D views of plexus nerves: which Z-Anatomy nerve curves draw each structure of the schematic
// plexuses (src/core/plexusData.ts). scripts/assets/build-maps.ts exports these curves, as tubes,
// with the limb's bones into public/3d/<model>.json/.bin (one part per curve, named as here).
//
// Only structures Z-Anatomy models get a 3D view. It has no separate roots (one object for all of
// C5–T1), no lateral or medial cord, no lumbosacral trunk, inferior gluteal nerve, nerve to
// obturator internus or levator ani, and no cervical plexus at all; those stay diagram-only.
import type { PlexusId } from "./plexus";

export interface Plexus3D {
  /** model name in public/3d */
  model: string;
  /** plexus structure id -> Z-Anatomy curve names (right side, without ".r"); a nerve's own
   *  unnamed-in-the-schematic branches (muscular, cutaneous, digital) are drawn with it */
  nerves: Record<string, string[]>;
}

const BP = "of brachial plexus";
export const PLEXUS_3D: Partial<Record<PlexusId, Plexus3D>> = {
  brachial: {
    model: "nv-brachial",
    nerves: {
      dorsal_scapular: ["Dorsal scapular nerve"],
      long_thoracic: ["Long thoracic nerve"],
      bp_superior_trunk: [`Superior trunk ${BP}`],
      bp_middle_trunk: [`Middle trunk ${BP}`],
      bp_inferior_trunk: [`Inferior trunk ${BP}`],
      suprascapular: ["Suprascapular nerve"],
      nerve_to_subclavius: ["Subclavian nerve"],
      bp_sup_ant_div: [`Anterior division of superior trunk ${BP}`],
      bp_sup_post_div: [`Posterior division of superior trunk ${BP}`],
      bp_mid_ant_div: [`Anterior division of middle trunk ${BP}`],
      bp_mid_post_div: [`Posterior division of middle trunk ${BP}`],
      bp_inf_ant_div: [`Anterior division of inferior trunk ${BP}`],
      bp_inf_post_div: [`Posterior division of inferior trunk ${BP}`],
      bp_posterior_cord: [`Posterior cord ${BP}`],
      lateral_pectoral: ["Lateral pectoral nerve"],
      medial_pectoral: ["Medial pectoral nerve"],
      musculocutaneous: ["Musculocutaneous nerve", "Lateral antebrachial cutaneous nerve"],
      medial_cutaneous_arm: ["Medial brachial cutaneous nerve"],
      medial_cutaneous_forearm: [
        "Medial antebrachial cutaneous nerve", "Anterior branch of medial antebrachial cutaneous nerve",
        "Posterior branch of medial antebrachial cutaneous nerve",
      ],
      ulnar: [
        "Ulnar nerve", "Muscular branches of ulnar nerve", "Dorsal branch of ulnar nerve", "Palmar branch of ulnar nerve",
        "Dorsal digital branches of ulnar nerve",
      ],
      deep_ulnar: ["Deep branch of ulnar nerve"],
      superficial_ulnar: ["Superficial branch of ulnar nerve", "Common palmar digital branches of ulnar nerve", "Proper palmar digital branches of ulnar nerve"],
      median: [
        "Median nerve", "Muscular branches of median nerve", "Palmar branch of median nerve",
        "Common palmar digital branches of median nerve", "Proper palmar digital branches of median nerve",
        "(Communicating branch of median nerve with ulnar nerve)",
      ],
      anterior_interosseous: ["Anterior interosseous nerve of forearm"],
      upper_subscapular: ["Superior subscapular nerve"],
      lower_subscapular: ["Inferior subscapular nerve"],
      thoracodorsal: ["Thoracodorsal nerve"],
      axillary: ["Axillary nerve", "Muscular branches of axillary nerve", "Superior lateral brachial cutaneous nerve"],
      radial: ["Radial nerve", "Muscular branches of radial nerve", "Inferior lateral brachial cutaneous nerve", "Posterior antebrachial cutaneous nerve"],
      deep_radial: ["Deep branch of radial nerve", "Posterior interosseous nerve of forearm"],
      superficial_radial: ["Superficial branch of radial nerve", "Dorsal digital branches of radial nerve"],
    },
  },
  lumbosacral: {
    model: "nv-lumbosacral",
    nerves: {
      iliohypogastric: ["Iliohypogastric nerve"],
      ilioinguinal: ["Ilio-inguinal nerve"],
      genitofemoral: ["Genitofemoral nerve", "Femoral branch of genitofemoral nerve", "Genital branch of genitofemoral nerve"],
      lateral_femoral_cutaneous: ["Lateral femoral cutaneous nerve"],
      femoral: ["Femoral nerve", "Anterior cutaneous branches of femoral nerve"],
      saphenous: ["Saphenous nerve", "Infrapatellar branch of saphenous nerve", "Medial crural cutaneous branches of saphenous nerve"],
      obturator: ["Obturator nerve", "Anterior branch of obturator nerve", "Posterior branch of obturator nerve"],
      superior_gluteal: ["Superior gluteal nerve"],
      nerve_to_piriformis: ["Nerve to piriformis muscle"],
      nerve_to_quadratus_femoris: ["Nerve to quadratus femoris muscle"],
      sciatic: ["Sciatic nerve"],
      common_fibular: ["Common fibular nerve", "Sural communicating branch of common fibular nerve"],
      deep_fibular: ["Deep fibular nerve", "Muscular branches of deep fibular nerve", "Dorsal digital branches of deep fibular nerve"],
      superficial_fibular: [
        "Superficial fibular nerve", "Medial dorsal cutaneous nerve of foot", "Intermediate dorsal cutaneous nerve of foot",
        "Dorsal digital branches of superficial fibular nerve",
      ],
      tibial: ["Tibial nerve", "Medial sural cutaneous nerve", "Sural nerve"],
      medial_plantar: ["Medial plantar nerve", "Proper plantar digital branches of medial plantar nerve"],
      lateral_plantar: [
        "Lateral plantar nerve", "Common plantar digital branches of lateral plantar nerve",
        "Proper plantar digital branches of lateral plantar nerve",
      ],
      posterior_femoral_cutaneous: [
        "Posterior femoral cutaneous nerve", "Anterior root of posterior femoral cutaneous nerve", "Posterior root of posterior femoral cutaneous nerve",
      ],
      pudendal: ["Pudendal nerve"],
    },
  },
};

/** curve name -> plexus structure id, for tapping a nerve in 3D */
export function curveOwners(def: Plexus3D): Map<string, string> {
  const out = new Map<string, string>();
  for (const [id, curves] of Object.entries(def.nerves)) for (const c of curves) out.set(c, id);
  return out;
}
