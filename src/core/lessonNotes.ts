// Learn mode: a title and a short teaching note for each muscle group (subregion of muscles.json),
// written for this project: what the group does, its nerve, and the high-yield point.

export interface GroupNote {
  title: string;
  note: string;
}

export const GROUP_NOTES: Record<string, GroupNote> = {
  // ── head ──
  scalp: {
    title: "Scalp",
    note: "Epicranius (occipitofrontalis) moves the scalp and raises the eyebrows. Facial nerve (CN VII): temporal branch to the frontal belly, posterior auricular branch to the occipital belly.",
  },
  auricular: {
    title: "Muscles of the ear",
    note: "Extrinsic and intrinsic muscles of the auricle, small and largely vestigial in humans. Facial nerve (CN VII).",
  },
  orbital: {
    title: "Muscles around the eye",
    note: "Orbicularis oculi closes the eyelids, gently (palpebral part) or tightly (orbital part); corrugator and depressor supercilii draw the brow down and in. Facial nerve (CN VII): with facial palsy the eye can't close.",
  },
  nasal: {
    title: "Muscles of the nose",
    note: "Nasalis flares and compresses the nostrils; procerus wrinkles the skin between the eyebrows. Facial nerve (CN VII).",
  },
  oral: {
    title: "Muscles around the mouth",
    note: "Arranged around orbicularis oris, they raise, lower and widen the lips. Facial nerve (CN VII). Buccinator keeps food between the teeth while chewing.",
  },
  mastication: {
    title: "Muscles of mastication",
    note: "All from the first pharyngeal arch, all supplied by the mandibular nerve (CN V3). Masseter, temporalis and medial pterygoid close the jaw; the lateral pterygoid opens and protrudes it.",
  },
  extraocular: {
    title: "Extra-ocular muscles",
    note: "Move the eye and raise the upper lid. “LR6 SO4, rest 3”: lateral rectus – abducens (CN VI), superior oblique – trochlear (CN IV), the rest (and levator palpebrae superioris) – oculomotor (CN III).",
  },
  middle_ear: {
    title: "Middle ear",
    note: "Damp loud sounds by limiting movement of the ossicles. Tensor tympani – mandibular nerve (V3); stapedius – facial nerve (VII), so facial palsy can cause hyperacusis.",
  },
  tongue: {
    title: "Tongue",
    note: "Intrinsic muscles change the tongue's shape; extrinsic ones (genio-, hyo-, stylo- and palatoglossus) move it. All hypoglossal nerve (CN XII) except palatoglossus (vagus, CN X). With a XII lesion the protruded tongue deviates toward the weak side.",
  },
  palate: {
    title: "Soft palate",
    note: "Raise and tense the soft palate to seal off the nasopharynx when swallowing. All vagus (CN X, via the pharyngeal plexus) except tensor veli palatini (mandibular nerve, V3).",
  },
  pharynx: {
    title: "Pharynx",
    note: "Three overlapping constrictors squeeze food downward; the longitudinal muscles (stylo-, palato- and salpingopharyngeus) raise the pharynx. All vagus (CN X) except stylopharyngeus (glossopharyngeal, CN IX).",
  },
  larynx: {
    title: "Larynx",
    note: "Open, close and tense the vocal folds. All recurrent laryngeal nerve except cricothyroid (external laryngeal nerve). Posterior cricoarytenoid is the only muscle that abducts the vocal folds.",
  },
  // ── neck ──
  neck_superficial: {
    title: "Superficial neck",
    note: "Platysma (facial nerve, CN VII) tenses the skin of the neck. Sternocleidomastoid (accessory nerve, CN XI) turns the face to the opposite side and divides the neck into anterior and posterior triangles.",
  },
  suprahyoid: {
    title: "Suprahyoid muscles",
    note: "Raise the hyoid when swallowing and help open the jaw. Nerves follow embryology: mylohyoid and anterior digastric – V3; posterior digastric and stylohyoid – VII; geniohyoid – C1 travelling with the hypoglossal nerve.",
  },
  infrahyoid: {
    title: "Infrahyoid (strap) muscles",
    note: "Pull the hyoid and larynx down after swallowing and in speech. Ansa cervicalis (C1–C3), except thyrohyoid (C1 via the hypoglossal nerve).",
  },
  scalene: {
    title: "Scalenes",
    note: "From the cervical transverse processes to ribs 1–2: bend the neck sideways and raise the upper ribs. Anterior rami of cervical nerves. The brachial plexus and subclavian artery pass between anterior and middle scalene.",
  },
  prevertebral: {
    title: "Prevertebral muscles",
    note: "Lie in front of the cervical spine and flex the head and neck. Anterior rami of cervical nerves.",
  },
  // ── back ──
  back_superficial: {
    title: "Superficial (extrinsic) back",
    note: "Attach the upper limb to the trunk and move the scapula and humerus. Trapezius – accessory nerve (CN XI); latissimus dorsi – thoracodorsal; levator scapulae and rhomboids – dorsal scapular nerve.",
  },
  back_intermediate: {
    title: "Intermediate (extrinsic) back",
    note: "Thin respiratory muscles over the ribs: serratus posterior superior raises ribs, serratus posterior inferior lowers them. Intercostal nerves (anterior rami).",
  },
  spinotransversales: {
    title: "Deep back: splenius",
    note: "Splenius capitis and cervicis wrap the deep neck muscles like a bandage; they extend the head and turn it to the same side. Posterior rami, like every intrinsic back muscle.",
  },
  erector_spinae: {
    title: "Deep back: erector spinae",
    note: "Three columns, lateral to medial: iliocostalis, longissimus, spinalis (“I Love Spaghetti”). Extend and bend the spine sideways. Posterior rami of spinal nerves.",
  },
  transversospinales: {
    title: "Deep back: transversospinales",
    note: "Deep to erector spinae, from transverse processes up to spinous processes: semispinalis, multifidus and rotatores stabilise and rotate the spine. Posterior rami.",
  },
  back_segmental: {
    title: "Deep back: short segmental",
    note: "Small muscles between neighbouring vertebrae (interspinales, intertransversarii) and levatores costarum; mainly postural. Posterior rami.",
  },
  suboccipital: {
    title: "Suboccipital muscles",
    note: "Four small muscles under the occiput that rock and turn the head on C1–C2; three of them bound the suboccipital triangle, which holds the vertebral artery. Suboccipital nerve (posterior ramus of C1).",
  },
  // ── thorax ──
  pectoral: {
    title: "Pectoral region",
    note: "Anterior muscles linking the chest wall to the upper limb. Pectoralis major – lateral and medial pectoral nerves; pectoralis minor – medial pectoral; subclavius – nerve to subclavius; serratus anterior – long thoracic nerve (injury: winged scapula).",
  },
  thoracic_wall: {
    title: "Thoracic wall",
    note: "Intercostals fill the spaces between ribs in three layers (external, internal, innermost) and move the ribs when breathing. Intercostal nerves; the neurovascular bundle runs between the internal and innermost layers, under each rib.",
  },
  diaphragm: {
    title: "Diaphragm",
    note: "The main muscle of inspiration: contracting flattens its domes and enlarges the thorax. Phrenic nerve (C3–C5): “C3, 4, 5 keeps the diaphragm alive.”",
  },
  // ── abdomen ──
  anterolateral_abdominal_wall: {
    title: "Anterolateral abdominal wall",
    note: "Three flat layers (external oblique, internal oblique, transversus abdominis) plus rectus abdominis in its sheath. Compress the abdomen and flex and rotate the trunk. Thoracoabdominal (T7–T11), subcostal (T12) and L1 nerves.",
  },
  posterior_abdominal_wall: {
    title: "Posterior abdominal wall",
    note: "Quadratus lumborum steadies rib 12 and bends the trunk sideways (anterior rami T12–L4). Psoas minor, absent in about half of people, weakly flexes the trunk (L1). Psoas major is taught with iliacus, as iliopsoas, in the lower limb.",
  },
  // ── pelvis & perineum ──
  pelvic_wall: {
    title: "Pelvic wall",
    note: "Obturator internus and piriformis line the pelvic walls, then leave the pelvis to rotate the hip laterally. Nerve to obturator internus (L5–S2) and nerve to piriformis (S1–S2).",
  },
  pelvic_diaphragm: {
    title: "Pelvic diaphragm",
    note: "Levator ani and ischiococcygeus form the funnel-shaped pelvic floor that holds up the pelvic organs. Nerve to levator ani (S4) and branches of the pudendal nerve.",
  },
  deep_perineal_pouch: {
    title: "Deep perineal pouch",
    note: "Includes the external urethral sphincter, which gives voluntary urinary continence. Pudendal nerve (S2–S4).",
  },
  superficial_perineal_pouch: {
    title: "Superficial perineal pouch",
    note: "Lie over the erectile tissue: ischiocavernosus and bulbospongiosus help maintain erection and expel the last of the urine or semen. Perineal branch of the pudendal nerve.",
  },
  anal_sphincter: {
    title: "External anal sphincter",
    note: "Voluntary closure of the anal canal. Inferior rectal nerve (from the pudendal, S2–S4).",
  },
  // ── upper limb ──
  ul_axioappendicular: {
    title: "Axio-appendicular muscles",
    note: "Connect the axial skeleton to the shoulder girdle and humerus: a posterior group (trapezius, latissimus dorsi, levator scapulae, rhomboids) and an anterior group (pectorals, subclavius, serratus anterior). Brachial plexus branches, except trapezius (accessory nerve, CN XI).",
  },
  shoulder: {
    title: "Scapulohumeral (shoulder) muscles",
    note: "Deltoid (axillary nerve) abducts the arm. The rotator cuff, SITS (supraspinatus, infraspinatus, teres minor, subscapularis), holds the humeral head in the glenoid. Teres major is not part of the cuff.",
  },
  arm_anterior: {
    title: "Anterior compartment of the arm",
    note: "Flexors: biceps, brachialis and coracobrachialis. They flex the elbow (biceps is also the strongest supinator). Musculocutaneous nerve; brachialis also gets a small radial-nerve twig.",
  },
  arm_posterior: {
    title: "Posterior compartment of the arm",
    note: "Extensors: triceps (with anconeus) extends the elbow. Radial nerve, which runs in the spiral groove between the heads of triceps.",
  },
  forearm_anterior: {
    title: "Anterior compartment of the forearm",
    note: "Flexor–pronator group, many from the medial epicondyle (common flexor origin), in superficial, intermediate and deep layers. Median nerve, except flexor carpi ulnaris and the medial half of flexor digitorum profundus (ulnar nerve).",
  },
  forearm_posterior: {
    title: "Posterior compartment of the forearm",
    note: "Extensor–supinator group, many from the lateral epicondyle (common extensor origin), in superficial and deep layers. All radial nerve, most through its deep branch (posterior interosseous nerve). Brachioradialis sits here even though it flexes the elbow.",
  },
  hand_thenar: {
    title: "Thenar eminence",
    note: "Abductor pollicis brevis, flexor pollicis brevis and opponens pollicis move the thumb, above all in opposition. Recurrent (thenar) branch of the median nerve.",
  },
  hand_hypothenar: {
    title: "Hypothenar eminence",
    note: "Abductor, flexor and opponens digiti minimi move the little finger; palmaris brevis wrinkles the skin. Ulnar nerve (deep branch; palmaris brevis from the superficial branch).",
  },
  hand_central: {
    title: "Central hand",
    note: "Adductor pollicis, lumbricals and interossei. Interossei: PAD (palmar adduct) and DAB (dorsal abduct). All ulnar nerve except the lateral two lumbricals (median nerve).",
  },
  // ── lower limb ──
  gluteal: {
    title: "Gluteal region",
    note: "Gluteus maximus extends the hip (inferior gluteal nerve). Gluteus medius, minimus and tensor fasciae latae abduct and medially rotate it (superior gluteal nerve); weakness gives a Trendelenburg sign. The deep short muscles laterally rotate the hip.",
  },
  iliopsoas_region: {
    title: "Iliopsoas",
    note: "Psoas major and iliacus join as iliopsoas, the chief flexor of the hip. Psoas – anterior rami of L1–L3; iliacus – femoral nerve.",
  },
  thigh_anterior: {
    title: "Anterior compartment of the thigh",
    note: "Extensors of the knee: quadriceps femoris; sartorius flexes both hip and knee. Femoral nerve.",
  },
  thigh_medial: {
    title: "Medial compartment of the thigh",
    note: "Adductors of the thigh. Obturator nerve, except pectineus (femoral nerve) and the hamstring part of adductor magnus (tibial part of the sciatic nerve).",
  },
  thigh_posterior: {
    title: "Posterior compartment of the thigh",
    note: "Hamstrings: extend the hip and flex the knee. Tibial part of the sciatic nerve, except the short head of biceps femoris (common fibular part).",
  },
  leg_anterior: {
    title: "Anterior compartment of the leg",
    note: "Dorsiflex the ankle and extend the toes. Deep fibular nerve; injury causes foot drop.",
  },
  leg_lateral: {
    title: "Lateral compartment of the leg",
    note: "Fibularis longus and brevis evert the foot. Superficial fibular nerve.",
  },
  leg_posterior: {
    title: "Posterior compartment of the leg",
    note: "Plantarflexors and toe flexors in a superficial layer (triceps surae, plantaris) and a deep layer (popliteus, flexor hallucis longus, flexor digitorum longus, tibialis posterior). Tibial nerve. Behind the medial malleolus: “Tom, Dick And Very Nervous Harry.”",
  },
  foot_dorsum: {
    title: "Dorsum of the foot",
    note: "Extensor digitorum brevis and extensor hallucis brevis extend the toes. Deep fibular nerve.",
  },
  sole_1: {
    title: "Sole: layer 1",
    note: "The most superficial layer: abductor hallucis, flexor digitorum brevis, abductor digiti minimi. Medial plantar nerve for the first two, lateral plantar for abductor digiti minimi.",
  },
  sole_2: {
    title: "Sole: layer 2",
    note: "Quadratus plantae and the lumbricals, both attached to the flexor digitorum longus tendons that cross this layer. Lateral plantar nerve, except the first lumbrical (medial plantar).",
  },
  sole_3: {
    title: "Sole: layer 3",
    note: "Short muscles of the big and little toes. Flexor hallucis brevis – medial plantar nerve; adductor hallucis and the little-toe muscles – lateral plantar nerve.",
  },
  sole_4: {
    title: "Sole: layer 4",
    note: "Plantar and dorsal interossei (PAD and DAB, around the second toe). Lateral plantar nerve.",
  },
};
