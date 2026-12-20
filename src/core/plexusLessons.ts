// Learn mode for the nerve plexuses, written for this project. Three parts per plexus:
//   build  – the plexus level by level (roots → trunks → divisions → cords → branches)
//   nerves – each major nerve's course (its roots, muscles and skin come from the plexus data)
//   injury – classic lesions: cause, what's lost, the sign
// `show` lists structure ids to highlight on the diagram; `focus` is the one the step is about.
import type { PlexusId } from "./plexus";

export type LessonPart = "build" | "nerves" | "injury";

export interface PlexusLessonStep {
  part: LessonPart;
  title: string;
  show: string[];
  /** nerve steps: the structure described (its details panel and 3D view) */
  focus?: string;
  text?: string;
  /** injury steps */
  cause?: string;
  lost?: string;
  sign?: string;
}

export const PART_LABEL: Record<LessonPart, string> = { build: "Building the plexus", nerves: "Major nerves", injury: "Classic injuries" };

const BP_ROOTS = ["bp_c5", "bp_c6", "bp_c7", "bp_c8", "bp_t1"];
const BP_TRUNKS = ["bp_superior_trunk", "bp_middle_trunk", "bp_inferior_trunk"];
const BP_DIVS = ["bp_sup_ant_div", "bp_sup_post_div", "bp_mid_ant_div", "bp_mid_post_div", "bp_inf_ant_div", "bp_inf_post_div"];
const BP_CORDS = ["bp_lateral_cord", "bp_posterior_cord", "bp_medial_cord"];
const LS_ROOTS = ["ls_t12", "ls_l1", "ls_l2", "ls_l3", "ls_l4", "ls_l5", "ls_s1", "ls_s2", "ls_s3", "ls_s4"];
const CP_ROOTS = ["cp_c1", "cp_c2", "cp_c3", "cp_c4", "cp_c5"];

export const PLEXUS_LESSONS: Record<PlexusId, PlexusLessonStep[]> = {
  brachial: [
    {
      part: "build", title: "Roots: anterior rami of C5–T1", show: BP_ROOTS,
      text: "The brachial plexus forms from the anterior rami of C5–T1, which emerge between the anterior and middle scalenes. It is built in five levels: Roots, Trunks, Divisions, Cords, Branches (“Randy Travis Drinks Cold Beer”).",
    },
    {
      part: "build", title: "Branches from the roots", show: [...BP_ROOTS, "dorsal_scapular", "long_thoracic"],
      text: "Two nerves leave the roots directly: the dorsal scapular nerve (C5) to the rhomboids and levator scapulae, and the long thoracic nerve (C5–C7) to serratus anterior.",
    },
    {
      part: "build", title: "Trunks", show: [...BP_ROOTS, ...BP_TRUNKS, "suprascapular", "nerve_to_subclavius"],
      text: "In the posterior triangle of the neck, C5 and C6 join as the superior trunk, C7 continues alone as the middle trunk, and C8 and T1 join as the inferior trunk. The superior trunk gives the suprascapular nerve and the nerve to subclavius.",
    },
    {
      part: "build", title: "Divisions", show: [...BP_TRUNKS, ...BP_DIVS],
      text: "Behind the clavicle each trunk splits into an anterior division, for the flexor compartments, and a posterior division, for the extensor compartments. No nerves branch from the divisions.",
    },
    {
      part: "build", title: "Cords", show: [...BP_DIVS, ...BP_CORDS],
      text: "The cords are named by their position around the axillary artery. Lateral cord: anterior divisions of the superior and middle trunks (C5–C7). Medial cord: anterior division of the inferior trunk (C8–T1). Posterior cord: all three posterior divisions (C5–T1).",
    },
    {
      part: "build", title: "Branches of the cords",
      show: [...BP_CORDS, "lateral_pectoral", "medial_pectoral", "medial_cutaneous_arm", "medial_cutaneous_forearm", "upper_subscapular", "thoracodorsal", "lower_subscapular"],
      text: "Lateral cord: lateral pectoral nerve. Medial cord: medial pectoral nerve and the medial cutaneous nerves of the arm and forearm. Posterior cord: upper subscapular, thoracodorsal and lower subscapular nerves (posterior cord branches: STAR – subscapulars, thoracodorsal, axillary, radial).",
    },
    {
      part: "build", title: "Terminal branches",
      show: [...BP_CORDS, "musculocutaneous", "median_lateral_root", "median_medial_root", "median", "ulnar", "axillary", "radial"],
      text: "The cords end as five terminal nerves: musculocutaneous (lateral cord), median (lateral and medial roots meet in front of the axillary artery, forming the “M”), ulnar (medial cord), and axillary and radial (posterior cord).",
    },
    {
      part: "nerves", title: "Musculocutaneous nerve", show: ["musculocutaneous"], focus: "musculocutaneous",
      text: "Pierces coracobrachialis, then runs between biceps and brachialis, supplying all three flexors of the arm. Past the elbow it continues as the lateral cutaneous nerve of the forearm.",
    },
    {
      part: "nerves", title: "Axillary nerve", show: ["axillary"], focus: "axillary",
      text: "Leaves the axilla through the quadrangular space with the posterior circumflex humeral artery and wraps around the surgical neck of the humerus to supply deltoid and teres minor.",
    },
    {
      part: "nerves", title: "Radial nerve", show: ["radial", "deep_radial", "superficial_radial"], focus: "radial",
      text: "The largest branch of the plexus. It runs with the profunda brachii artery in the radial (spiral) groove of the humerus, supplying triceps, then divides in front of the lateral epicondyle into a deep motor branch (the posterior interosseous nerve, through supinator) and a superficial sensory branch.",
    },
    {
      part: "nerves", title: "Median nerve", show: ["median_lateral_root", "median_medial_root", "median", "anterior_interosseous", "recurrent_median"], focus: "median",
      text: "Runs down the arm with the brachial artery without branching, passes between the heads of pronator teres and between the superficial and deep finger flexors, and enters the hand through the carpal tunnel. It gives the anterior interosseous nerve in the forearm and the recurrent (thenar) branch in the hand.",
    },
    {
      part: "nerves", title: "Ulnar nerve", show: ["ulnar", "deep_ulnar", "superficial_ulnar"], focus: "ulnar",
      text: "Runs down the medial arm without branching, behind the medial epicondyle (the “funny bone”), between the heads of flexor carpi ulnaris, and into the hand through Guyon's canal, superficial to the flexor retinaculum.",
    },
    {
      part: "nerves", title: "Long thoracic nerve", show: ["long_thoracic"], focus: "long_thoracic",
      text: "From the C5–C7 roots, it runs down the outside of serratus anterior on the lateral chest wall, where it is exposed in axillary surgery.",
    },
    {
      part: "nerves", title: "Suprascapular nerve", show: ["suprascapular"], focus: "suprascapular",
      text: "From the superior trunk, it passes through the suprascapular notch beneath the superior transverse scapular ligament to supply supraspinatus and then infraspinatus.",
    },
    {
      part: "injury", title: "Erb's palsy (upper trunk, C5–C6)", show: ["bp_c5", "bp_c6", "bp_superior_trunk"],
      cause: "Forceful widening of the angle between head and shoulder: a difficult birth (shoulder dystocia) or a fall onto the shoulder.",
      lost: "Shoulder abductors and lateral rotators, elbow flexors and supinator.",
      sign: "“Waiter's tip”: arm adducted and medially rotated, elbow extended, forearm pronated.",
    },
    {
      part: "injury", title: "Klumpke's palsy (lower trunk, C8–T1)", show: ["bp_c8", "bp_t1", "bp_inferior_trunk"],
      cause: "Sudden upward pull of the arm (grabbing something while falling, a breech delivery), or a cervical rib or apical lung (Pancoast) tumour.",
      lost: "The intrinsic muscles of the hand.",
      sign: "Claw hand; Horner syndrome if the T1 sympathetic fibres are also hit.",
    },
    {
      part: "injury", title: "Long thoracic nerve", show: ["long_thoracic"],
      cause: "Axillary surgery (mastectomy, node clearance), a stab wound, or heavy loads carried on the shoulder.",
      lost: "Serratus anterior.",
      sign: "Winged scapula when pushing against a wall; difficulty raising the arm above the head.",
    },
    {
      part: "injury", title: "Axillary nerve", show: ["axillary"],
      cause: "Fracture of the surgical neck of the humerus or anterior dislocation of the shoulder.",
      lost: "Deltoid (abduction beyond the first 15°) and teres minor.",
      sign: "Flattened shoulder contour; numbness over the lower deltoid (the “regimental badge” area).",
    },
    {
      part: "injury", title: "Radial nerve in the spiral groove", show: ["radial", "deep_radial", "superficial_radial"],
      cause: "Midshaft fracture of the humerus, or pressure on the arm (“Saturday night palsy”). Crutches pressing in the axilla injure it higher, weakening triceps too.",
      lost: "Extensors of the wrist and fingers; triceps is usually spared at the spiral groove.",
      sign: "Wrist drop; numbness over the back of the hand at the first web space.",
    },
    {
      part: "injury", title: "Median nerve at the wrist", show: ["median", "recurrent_median"],
      cause: "Carpal tunnel syndrome, or a cut across the front of the wrist.",
      lost: "Thenar muscles (opposition of the thumb) and the lateral two lumbricals.",
      sign: "Thenar wasting (“ape hand”) and tingling in the lateral 3½ digits; the palm keeps its sensation because the palmar branch passes over the carpal tunnel.",
    },
    {
      part: "injury", title: "Median nerve at the elbow", show: ["median", "anterior_interosseous", "recurrent_median"],
      cause: "Supracondylar fracture of the humerus.",
      lost: "The forearm flexors and pronators it supplies, as well as the hand muscles.",
      sign: "“Hand of benediction” when trying to make a fist: index and middle fingers stay straight.",
    },
    {
      part: "injury", title: "Ulnar nerve at the elbow", show: ["ulnar", "deep_ulnar", "superficial_ulnar"],
      cause: "Fracture of the medial epicondyle, or long pressure on the elbow.",
      lost: "Most intrinsic hand muscles, flexor carpi ulnaris and the medial half of flexor digitorum profundus.",
      sign: "Claw of the ring and little fingers (milder than with a lesion at the wrist: the “ulnar paradox”), numb medial 1½ digits, positive Froment's sign.",
    },
  ],

  lumbosacral: [
    {
      part: "build", title: "Roots: anterior rami of T12–S4", show: LS_ROOTS,
      text: "The lumbar plexus (T12–L4) forms inside psoas major; the sacral plexus (L4–S4) lies on piriformis on the back wall of the pelvis.",
    },
    {
      part: "build", title: "Lumbosacral trunk", show: ["ls_l4", "ls_l5", "lumbosacral_trunk"],
      text: "Part of L4 and all of L5 join as the lumbosacral trunk, which carries lumbar fibres down over the pelvic brim to the sacral plexus.",
    },
    {
      part: "build", title: "Branches of the lumbar plexus",
      show: ["ls_t12", "ls_l1", "ls_l2", "ls_l3", "ls_l4", "iliohypogastric", "ilioinguinal", "genitofemoral", "lateral_femoral_cutaneous", "femoral", "obturator"],
      text: "Iliohypogastric and ilioinguinal (L1), genitofemoral (L1–L2), lateral femoral cutaneous (L2–L3), then the two big nerves from L2–L4: femoral (posterior divisions, emerging lateral to psoas) and obturator (anterior divisions, emerging medial to psoas). Mnemonic: “I, I Get Lunch On Fridays.”",
    },
    {
      part: "build", title: "Branches of the sacral plexus",
      show: ["lumbosacral_trunk", "ls_s1", "ls_s2", "ls_s3", "ls_s4", "superior_gluteal", "inferior_gluteal", "nerve_to_piriformis", "nerve_to_quadratus_femoris", "nerve_to_obturator_internus", "posterior_femoral_cutaneous", "pudendal", "nerve_to_levator_ani", "sciatic"],
      text: "Superior gluteal (L4–S1) and inferior gluteal (L5–S2) nerves, the nerves to the short hip rotators, the posterior femoral cutaneous nerve, the pudendal nerve (S2–S4), and the largest nerve in the body, the sciatic (L4–S3).",
    },
    {
      part: "build", title: "Sciatic nerve and its divisions",
      show: ["sciatic", "tibial", "common_fibular", "deep_fibular", "superficial_fibular", "medial_plantar", "lateral_plantar"],
      text: "The sciatic nerve is two nerves in one sheath. Usually above the popliteal fossa it separates into the tibial nerve (ending as the medial and lateral plantar nerves) and the common fibular nerve (ending as the deep and superficial fibular nerves).",
    },
    {
      part: "nerves", title: "Femoral nerve", show: ["femoral", "saphenous"], focus: "femoral",
      text: "Emerges at the lateral border of psoas and passes under the inguinal ligament lateral to the femoral artery (NAVEL, lateral to medial: Nerve, Artery, Vein, Empty space, Lymphatics), then fans out in the femoral triangle. Its long sensory branch, the saphenous nerve, reaches the medial leg and foot.",
    },
    {
      part: "nerves", title: "Obturator nerve", show: ["obturator"], focus: "obturator",
      text: "Emerges at the medial border of psoas, runs along the side wall of the pelvis and through the obturator canal into the medial thigh, where it divides into anterior and posterior branches around adductor brevis.",
    },
    {
      part: "nerves", title: "Superior gluteal nerve", show: ["superior_gluteal"], focus: "superior_gluteal",
      text: "Leaves the pelvis through the greater sciatic foramen above piriformis and runs between gluteus medius and minimus, supplying both and tensor fasciae latae.",
    },
    {
      part: "nerves", title: "Inferior gluteal nerve", show: ["inferior_gluteal"], focus: "inferior_gluteal",
      text: "Leaves the pelvis through the greater sciatic foramen below piriformis and supplies gluteus maximus alone.",
    },
    {
      part: "nerves", title: "Sciatic nerve", show: ["sciatic"], focus: "sciatic",
      text: "Leaves through the greater sciatic foramen below piriformis, runs down the back of the thigh deep to the long head of biceps femoris, and supplies the hamstrings. Gluteal injections go in the upper outer quadrant to stay clear of it.",
    },
    {
      part: "nerves", title: "Tibial nerve", show: ["tibial", "medial_plantar", "lateral_plantar"], focus: "tibial",
      text: "Continues straight down through the popliteal fossa and deep to soleus, supplying the posterior leg, then passes behind the medial malleolus through the tarsal tunnel and divides into the medial and lateral plantar nerves.",
    },
    {
      part: "nerves", title: "Common fibular nerve", show: ["common_fibular", "deep_fibular", "superficial_fibular"], focus: "common_fibular",
      text: "Follows the biceps femoris tendon out of the popliteal fossa and winds around the neck of the fibula, where it lies just under the skin, then divides into the deep fibular nerve (anterior compartment) and the superficial fibular nerve (lateral compartment).",
    },
    {
      part: "nerves", title: "Pudendal nerve", show: ["pudendal"], focus: "pudendal",
      text: "Leaves the pelvis through the greater sciatic foramen, hooks around the ischial spine and sacrospinous ligament, and re-enters the perineum through the lesser sciatic foramen in the pudendal canal. The ischial spine is the landmark for a pudendal block.",
    },
    {
      part: "injury", title: "Superior gluteal nerve", show: ["superior_gluteal"],
      cause: "A misplaced gluteal injection, or hip surgery.",
      lost: "Gluteus medius and minimus (hip abduction).",
      sign: "Positive Trendelenburg sign: standing on the affected leg, the pelvis drops on the opposite side; waddling gait.",
    },
    {
      part: "injury", title: "Inferior gluteal nerve", show: ["inferior_gluteal"],
      cause: "Hip surgery or a posterior approach to the hip.",
      lost: "Gluteus maximus.",
      sign: "Difficulty rising from a chair or climbing stairs; the trunk lurches backward when walking.",
    },
    {
      part: "injury", title: "Femoral nerve", show: ["femoral", "saphenous"],
      cause: "Trauma or surgery around the hip and femoral triangle, or bleeding behind the peritoneum.",
      lost: "Quadriceps (knee extension), with weaker hip flexion.",
      sign: "Knee gives way; absent patellar reflex; numb front of the thigh and medial leg.",
    },
    {
      part: "injury", title: "Obturator nerve", show: ["obturator"],
      cause: "Pelvic surgery, childbirth, or an obturator hernia.",
      lost: "Adductors of the thigh.",
      sign: "The leg swings outward when walking; a numb patch on the medial thigh.",
    },
    {
      part: "injury", title: "Common fibular nerve", show: ["common_fibular", "deep_fibular", "superficial_fibular"],
      cause: "Fracture of the fibular neck, a tight cast, or habitual leg crossing. The most commonly injured nerve in the lower limb.",
      lost: "Dorsiflexion and eversion of the foot.",
      sign: "Foot drop with a high-stepping gait; numb lateral leg and dorsum of the foot.",
    },
    {
      part: "injury", title: "Tibial nerve", show: ["tibial", "medial_plantar", "lateral_plantar"],
      cause: "Deep injury in the popliteal fossa; compressed lower down in tarsal tunnel syndrome.",
      lost: "Plantarflexion, toe flexion and the intrinsic muscles of the sole.",
      sign: "Can't stand on tiptoe; numb sole of the foot.",
    },
    {
      part: "injury", title: "Meralgia paresthetica", show: ["lateral_femoral_cutaneous"],
      cause: "Compression of the lateral femoral cutaneous nerve under the inguinal ligament: tight belts, obesity, pregnancy.",
      lost: "No muscles: it's a purely sensory nerve.",
      sign: "Burning, tingling or numbness on the outer thigh.",
    },
  ],

  cervical: [
    {
      part: "build", title: "Roots: anterior rami of C1–C4", show: CP_ROOTS,
      text: "The cervical plexus forms from the anterior rami of C1–C4 (with a C5 contribution to the phrenic nerve), deep to sternocleidomastoid. Its branches are motor (a loop and the phrenic nerve) or cutaneous.",
    },
    {
      part: "build", title: "Ansa cervicalis", show: ["cp_c1", "cp_c2", "cp_c3", "c1_hypoglossal", "ansa_superior_root", "ansa_inferior_root", "ansa_cervicalis"],
      text: "C1 fibres ride with the hypoglossal nerve and leave it as the superior root; C2–C3 form the inferior root. The two meet in a loop on the carotid sheath that supplies the infrahyoid muscles; thyrohyoid and geniohyoid get C1 directly from the hypoglossal.",
    },
    {
      part: "build", title: "Cutaneous branches", show: ["cp_c2", "cp_c3", "cp_c4", "lesser_occipital", "great_auricular", "transverse_cervical_nerve", "supraclavicular_nerves"],
      text: "Four sensory nerves emerge together at the middle of the posterior border of sternocleidomastoid (the nerve point of the neck): lesser occipital (C2), great auricular (C2–C3), transverse cervical (C2–C3) and supraclavicular (C3–C4). A superficial cervical plexus block is injected here.",
    },
    {
      part: "build", title: "Phrenic nerve", show: ["cp_c3", "cp_c4", "cp_c5", "phrenic"],
      text: "From C3–C5, mostly C4. It is the only motor nerve of the diaphragm: “C3, 4, 5 keeps the diaphragm alive.”",
    },
    {
      part: "nerves", title: "Phrenic nerve", show: ["phrenic"], focus: "phrenic",
      text: "Runs down on the front of anterior scalene, enters the thorax behind the subclavian vein, and descends between the fibrous pericardium and mediastinal pleura to the diaphragm. It also carries sensation from the central diaphragm, pericardium and pleura, so irritation there is felt in the shoulder (C4 dermatome).",
    },
    {
      part: "nerves", title: "Ansa cervicalis", show: ["ansa_superior_root", "ansa_inferior_root", "ansa_cervicalis"], focus: "ansa_cervicalis",
      text: "Lies on or in the carotid sheath and sends branches to sternohyoid, sternothyroid and both bellies of omohyoid.",
    },
    {
      part: "nerves", title: "Great auricular nerve", show: ["great_auricular"], focus: "great_auricular",
      text: "The largest cutaneous branch: it climbs over sternocleidomastoid toward the ear, supplying skin over the angle of the jaw, the parotid and the auricle. It can be damaged in parotid surgery.",
    },
    {
      part: "injury", title: "Phrenic nerve injury", show: ["phrenic"],
      cause: "Spinal cord injury at or above C3–C5, or surgery, trauma or tumour in the neck or mediastinum.",
      lost: "The diaphragm on that side (both sides with a high cord injury).",
      sign: "Paradoxical movement: the paralysed dome rises on inspiration and sits high on chest X-ray. A complete lesion above C3 stops breathing without a ventilator.",
    },
    {
      part: "injury", title: "Ansa cervicalis in thyroid surgery", show: ["ansa_cervicalis"],
      cause: "Cutting the strap muscles to reach the thyroid.",
      lost: "Infrahyoid muscle function if their nerve supply is cut.",
      sign: "Surgeons divide the strap muscles high, near their upper ends, to spare the ansa branches that enter them low.",
    },
  ],
};
