"""Synergists and antagonists, by movement: R = {id: [(movement, [synergists], [antagonists]), ...]}.
Written for this project from standard teaching. A part without its own entry uses its muscle's.
Antagonists left empty where the opposing muscle is the same muscle of the other side.
Merged into data/muscles.json as "relations" by merge.py."""

HAM = ["biceps_femoris", "semitendinosus", "semimembranosus"]
ADD = ["adductor_longus", "adductor_brevis", "adductor_magnus", "gracilis", "pectineus"]
ABD_HIP = ["gluteus_medius", "gluteus_minimus", "tensor_fasciae_latae"]
LAT_ROT_HIP = ["gluteus_maximus", "piriformis", "superior_gemellus", "obturator_internus", "inferior_gemellus", "quadratus_femoris", "obturator_externus"]
HIP_FLEX = ["iliopsoas", "rectus_femoris", "sartorius", "tensor_fasciae_latae", "pectineus"]
HIP_EXT = ["gluteus_maximus", *HAM, "adductor_magnus_hamstring_part"]
QUADS = ["vastus_lateralis", "vastus_medialis", "vastus_intermedius", "rectus_femoris"]
PLANTAR = ["triceps_surae", "tibialis_posterior", "flexor_hallucis_longus", "flexor_digitorum_longus", "fibularis_longus", "fibularis_brevis"]
DORSI = ["tibialis_anterior", "extensor_hallucis_longus", "extensor_digitorum_longus", "fibularis_tertius"]
EVERT = ["fibularis_longus", "fibularis_brevis", "fibularis_tertius"]
INVERT = ["tibialis_anterior", "tibialis_posterior"]
ELB_FLEX = ["biceps_brachii", "brachialis", "brachioradialis"]
ELB_EXT = ["triceps_brachii", "anconeus"]
PRON = ["pronator_teres", "pronator_quadratus"]
SUPIN = ["supinator", "biceps_brachii"]
WR_FLEX = ["flexor_carpi_radialis", "flexor_carpi_ulnaris", "palmaris_longus"]
WR_EXT = ["extensor_carpi_radialis_longus", "extensor_carpi_radialis_brevis", "extensor_carpi_ulnaris"]
RAD_DEV = ["extensor_carpi_radialis_longus", "extensor_carpi_radialis_brevis", "flexor_carpi_radialis", "abductor_pollicis_longus"]
ULN_DEV = ["flexor_carpi_ulnaris", "extensor_carpi_ulnaris"]
FING_FLEX = ["flexor_digitorum_superficialis", "flexor_digitorum_profundus"]
FING_EXT = ["extensor_digitorum", "extensor_indicis", "extensor_digiti_minimi"]
ARM_ABD = ["deltoid", "supraspinatus"]
ARM_ADD = ["pectoralis_major", "latissimus_dorsi", "teres_major"]
ARM_MED = ["subscapularis", "teres_major", "latissimus_dorsi", "pectoralis_major"]
ARM_LAT = ["infraspinatus", "teres_minor"]
ARM_FLEX = ["deltoid_clavicular_part", "pectoralis_major_clavicular_head", "coracobrachialis", "biceps_brachii"]
ARM_EXT = ["latissimus_dorsi", "teres_major", "deltoid_spinal_part", "triceps_brachii_long_head"]
RHOMB = ["rhomboid_major", "rhomboid_minor"]
JAW_CLOSE = ["masseter", "temporalis", "medial_pterygoid"]
JAW_OPEN = ["lateral_pterygoid", "digastric", "mylohyoid", "geniohyoid"]
SUPRAHYOID = ["digastric", "stylohyoid", "mylohyoid", "geniohyoid"]
INFRAHYOID = ["sternohyoid", "omohyoid", "sternothyroid", "thyrohyoid"]
SCALENES = ["anterior_scalene", "middle_scalene", "posterior_scalene"]
INSP = ["diaphragm", "external_intercostals", *SCALENES, "sternocleidomastoid"]
EXP = ["internal_intercostals", "innermost_intercostals", "rectus_abdominis", "external_oblique", "internal_oblique", "transversus_abdominis"]
ABDO = ["rectus_abdominis", "external_oblique", "internal_oblique"]
BACK_EXT = ["erector_spinae", "transversospinales"]
HEAD_EXT = ["splenius_capitis", "semispinalis_capitis", "trapezius_descending_part", "rectus_capitis_posterior_major", "rectus_capitis_posterior_minor"]
HEAD_FLEX = ["longus_capitis", "rectus_capitis_anterior", "longus_colli", "sternocleidomastoid"]


def w(xs, me):
    """A group without the muscle itself."""
    return [x for x in xs if x != me]


R = {}

# ── upper limb: scapula ──
R["trapezius"] = [
    ("Upward rotation of scapula", ["serratus_anterior"], ["levator_scapulae", *RHOMB, "pectoralis_minor"]),
    ("Elevation of scapula", ["levator_scapulae", *RHOMB], ["pectoralis_minor", "subclavius"]),
    ("Retraction of scapula", RHOMB, ["serratus_anterior", "pectoralis_minor"]),
]
R["trapezius_descending_part"] = [
    ("Elevation of scapula", ["levator_scapulae", *RHOMB], ["trapezius_ascending_part", "pectoralis_minor"]),
    ("Upward rotation of scapula", ["trapezius_ascending_part", "serratus_anterior"], ["levator_scapulae", *RHOMB, "pectoralis_minor"]),
]
R["trapezius_transverse_part"] = [("Retraction of scapula", RHOMB, ["serratus_anterior", "pectoralis_minor"])]
R["trapezius_ascending_part"] = [
    ("Depression of scapula", ["pectoralis_minor", "subclavius"], ["trapezius_descending_part", "levator_scapulae"]),
    ("Upward rotation of scapula", ["trapezius_descending_part", "serratus_anterior"], ["levator_scapulae", *RHOMB, "pectoralis_minor"]),
]
R["levator_scapulae"] = [
    ("Elevation of scapula", ["trapezius_descending_part", *RHOMB], ["trapezius_ascending_part", "pectoralis_minor"]),
    ("Downward rotation of scapula", [*RHOMB, "pectoralis_minor"], ["trapezius", "serratus_anterior"]),
]
for r in RHOMB:
    R[r] = [
        ("Retraction of scapula", [*w(RHOMB, r), "trapezius_transverse_part"], ["serratus_anterior", "pectoralis_minor"]),
        ("Downward rotation of scapula", [*w(RHOMB, r), "levator_scapulae", "pectoralis_minor"], ["trapezius", "serratus_anterior"]),
    ]
R["serratus_anterior"] = [
    ("Protraction of scapula", ["pectoralis_minor"], [*RHOMB, "trapezius_transverse_part"]),
    ("Upward rotation of scapula", ["trapezius"], ["levator_scapulae", *RHOMB, "pectoralis_minor"]),
]
R["pectoralis_minor"] = [
    ("Protraction and depression of scapula", ["serratus_anterior", "subclavius"], [*RHOMB, "trapezius"]),
    ("Downward rotation of scapula", [*RHOMB, "levator_scapulae"], ["trapezius", "serratus_anterior"]),
]
R["subclavius"] = [("Depression of clavicle", ["pectoralis_minor"], ["trapezius_descending_part", "levator_scapulae"])]

# ── upper limb: shoulder joint ──
R["latissimus_dorsi"] = [
    ("Extension of arm", w(ARM_EXT, "latissimus_dorsi"), ARM_FLEX),
    ("Adduction of arm", ["pectoralis_major", "teres_major"], ARM_ABD),
    ("Medial rotation of arm", w(ARM_MED, "latissimus_dorsi"), ARM_LAT),
]
R["pectoralis_major"] = [
    ("Adduction of arm", ["latissimus_dorsi", "teres_major"], ARM_ABD),
    ("Medial rotation of arm", w(ARM_MED, "pectoralis_major"), ARM_LAT),
    ("Flexion of arm (clavicular head)", ["deltoid_clavicular_part", "coracobrachialis", "biceps_brachii"], ARM_EXT),
]
R["deltoid"] = [("Abduction of arm", ["supraspinatus"], ARM_ADD)]
R["deltoid_clavicular_part"] = [
    ("Flexion of arm", w(ARM_FLEX, "deltoid_clavicular_part"), ARM_EXT),
    ("Medial rotation of arm", ARM_MED, ARM_LAT),
]
R["deltoid_acromial_part"] = [("Abduction of arm", ["supraspinatus"], ARM_ADD)]
R["deltoid_spinal_part"] = [
    ("Extension of arm", w(ARM_EXT, "deltoid_spinal_part"), ARM_FLEX),
    ("Lateral rotation of arm", ARM_LAT, ARM_MED),
]
R["supraspinatus"] = [("Abduction of arm (first 15°)", ["deltoid"], ARM_ADD)]
R["infraspinatus"] = [("Lateral rotation of arm", ["teres_minor", "deltoid_spinal_part"], ARM_MED)]
R["teres_minor"] = [("Lateral rotation of arm", ["infraspinatus", "deltoid_spinal_part"], ARM_MED)]
R["teres_major"] = [
    ("Adduction and medial rotation of arm", ["latissimus_dorsi", "pectoralis_major", "subscapularis"], [*ARM_ABD, *ARM_LAT]),
    ("Extension of arm", ["latissimus_dorsi", "deltoid_spinal_part"], ARM_FLEX),
]
R["subscapularis"] = [("Medial rotation of arm", ["teres_major", "latissimus_dorsi", "pectoralis_major", "deltoid_clavicular_part"], ARM_LAT)]
R["coracobrachialis"] = [("Flexion of arm", w(ARM_FLEX, "coracobrachialis"), ARM_EXT)]

# ── upper limb: elbow and forearm ──
R["biceps_brachii"] = [
    ("Flexion of elbow", ["brachialis", "brachioradialis"], ELB_EXT),
    ("Supination", ["supinator"], PRON),
]
R["brachialis"] = [("Flexion of elbow", ["biceps_brachii", "brachioradialis"], ELB_EXT)]
R["brachioradialis"] = [("Flexion of elbow", ["biceps_brachii", "brachialis"], ELB_EXT)]
R["triceps_brachii"] = [("Extension of elbow", ["anconeus"], ELB_FLEX)]
R["triceps_brachii_long_head"] = [
    ("Extension of elbow", ["triceps_brachii_lateral_head", "triceps_brachii_medial_head", "anconeus"], ELB_FLEX),
    ("Extension and adduction of arm", ["latissimus_dorsi", "teres_major"], ["deltoid", "pectoralis_major_clavicular_head"]),
]
R["anconeus"] = [("Extension of elbow", ["triceps_brachii"], ELB_FLEX)]
R["pronator_teres"] = [("Pronation", ["pronator_quadratus"], SUPIN), ("Flexion of elbow (weak)", ["biceps_brachii", "brachialis"], ELB_EXT)]
R["pronator_quadratus"] = [("Pronation", ["pronator_teres"], SUPIN)]
R["supinator"] = [("Supination", ["biceps_brachii"], PRON)]

# ── upper limb: wrist and digits ──
R["flexor_carpi_radialis"] = [("Flexion of wrist", w(WR_FLEX, "flexor_carpi_radialis"), WR_EXT), ("Radial deviation", w(RAD_DEV, "flexor_carpi_radialis"), ULN_DEV)]
R["palmaris_longus"] = [("Flexion of wrist", w(WR_FLEX, "palmaris_longus"), WR_EXT)]
R["flexor_carpi_ulnaris"] = [("Flexion of wrist", w(WR_FLEX, "flexor_carpi_ulnaris"), WR_EXT), ("Ulnar deviation", ["extensor_carpi_ulnaris"], RAD_DEV)]
R["extensor_carpi_radialis_longus"] = [("Extension of wrist", w(WR_EXT, "extensor_carpi_radialis_longus"), WR_FLEX), ("Radial deviation", w(RAD_DEV, "extensor_carpi_radialis_longus"), ULN_DEV)]
R["extensor_carpi_radialis_brevis"] = [("Extension of wrist", w(WR_EXT, "extensor_carpi_radialis_brevis"), WR_FLEX), ("Radial deviation", w(RAD_DEV, "extensor_carpi_radialis_brevis"), ULN_DEV)]
R["extensor_carpi_ulnaris"] = [("Extension of wrist", w(WR_EXT, "extensor_carpi_ulnaris"), WR_FLEX), ("Ulnar deviation", ["flexor_carpi_ulnaris"], RAD_DEV)]
R["flexor_digitorum_superficialis"] = [("Flexion of fingers (PIP joints)", ["flexor_digitorum_profundus"], [*FING_EXT, "lumbricals_hand"])]
R["flexor_digitorum_profundus"] = [("Flexion of fingers (DIP joints)", ["flexor_digitorum_superficialis"], [*FING_EXT, "lumbricals_hand"])]
R["extensor_digitorum"] = [("Extension of fingers", ["extensor_indicis", "extensor_digiti_minimi"], FING_FLEX)]
R["extensor_indicis"] = [("Extension of index finger", ["extensor_digitorum"], FING_FLEX)]
R["extensor_digiti_minimi"] = [("Extension of little finger", ["extensor_digitorum"], [*FING_FLEX, "flexor_digiti_minimi_brevis_hand"])]
R["flexor_pollicis_longus"] = [("Flexion of thumb", ["flexor_pollicis_brevis"], ["extensor_pollicis_longus", "extensor_pollicis_brevis"])]
R["flexor_pollicis_brevis"] = [("Flexion of thumb", ["flexor_pollicis_longus"], ["extensor_pollicis_longus", "extensor_pollicis_brevis"])]
R["extensor_pollicis_longus"] = [("Extension of thumb", ["extensor_pollicis_brevis"], ["flexor_pollicis_longus", "flexor_pollicis_brevis"])]
R["extensor_pollicis_brevis"] = [("Extension of thumb", ["extensor_pollicis_longus"], ["flexor_pollicis_longus", "flexor_pollicis_brevis"])]
R["abductor_pollicis_longus"] = [("Abduction of thumb", ["abductor_pollicis_brevis"], ["adductor_pollicis"])]
R["abductor_pollicis_brevis"] = [("Abduction of thumb", ["abductor_pollicis_longus"], ["adductor_pollicis"])]
R["opponens_pollicis"] = [("Opposition of thumb", ["abductor_pollicis_brevis", "flexor_pollicis_brevis"], ["extensor_pollicis_longus", "extensor_pollicis_brevis"])]
R["adductor_pollicis"] = [("Adduction of thumb", ["palmar_interossei"], ["abductor_pollicis_brevis", "abductor_pollicis_longus"])]
R["abductor_digiti_minimi_hand"] = [("Abduction of little finger", [], ["palmar_interossei"])]
R["flexor_digiti_minimi_brevis_hand"] = [("Flexion of little finger (MCP joint)", FING_FLEX, ["extensor_digiti_minimi", "extensor_digitorum"])]
R["lumbricals_hand"] = [("Flexion of MCP and extension of IP joints", ["dorsal_interossei_hand", "palmar_interossei"], [*FING_FLEX, "extensor_digitorum"])]
R["dorsal_interossei_hand"] = [("Abduction of fingers (DAB)", ["abductor_digiti_minimi_hand"], ["palmar_interossei"])]
R["palmar_interossei"] = [("Adduction of fingers (PAD)", ["adductor_pollicis"], ["dorsal_interossei_hand", "abductor_digiti_minimi_hand"])]

# ── lower limb: hip ──
R["gluteus_maximus"] = [
    ("Extension of hip", w(HIP_EXT, "gluteus_maximus"), HIP_FLEX),
    ("Lateral rotation of hip", w(LAT_ROT_HIP, "gluteus_maximus"), ABD_HIP),
]
for m in ["gluteus_medius", "gluteus_minimus", "tensor_fasciae_latae"]:
    R[m] = [
        ("Abduction of hip", w(ABD_HIP, m), ADD),
        ("Medial rotation of hip", w(ABD_HIP, m), LAT_ROT_HIP),
    ]
R["tensor_fasciae_latae"].append(("Flexion of hip", ["iliopsoas", "rectus_femoris", "sartorius"], HIP_EXT))
for m in ["piriformis", "superior_gemellus", "obturator_internus", "inferior_gemellus", "quadratus_femoris", "obturator_externus"]:
    R[m] = [("Lateral rotation of hip", w(LAT_ROT_HIP, m), ABD_HIP)]
R["iliopsoas"] = [("Flexion of hip", w(HIP_FLEX, "iliopsoas"), HIP_EXT)]
R["sartorius"] = [
    ("Flexion of hip", ["iliopsoas", "rectus_femoris"], HIP_EXT),
    ("Flexion of knee", [*HAM, "gracilis"], ["quadriceps_femoris"]),
]
R["pectineus"] = [("Adduction and flexion of hip", ["adductor_longus", "adductor_brevis", "iliopsoas"], [*ABD_HIP, "gluteus_maximus"])]
for m in ["adductor_longus", "adductor_brevis", "adductor_magnus"]:
    R[m] = [("Adduction of hip", w(ADD, m), ABD_HIP)]
R["adductor_magnus_hamstring_part"] = [("Extension of hip", ["gluteus_maximus", *HAM], HIP_FLEX)]
R["gracilis"] = [
    ("Adduction of hip", w(ADD, "gracilis"), ABD_HIP),
    ("Flexion of knee", [*HAM, "sartorius"], ["quadriceps_femoris"]),
]

# ── lower limb: knee ──
R["quadriceps_femoris"] = [("Extension of knee", [], [*HAM, "gastrocnemius", "sartorius", "gracilis", "popliteus"])]
for m in ["vastus_lateralis", "vastus_medialis", "vastus_intermedius"]:
    R[m] = [("Extension of knee", w(QUADS, m), [*HAM, "gastrocnemius", "sartorius", "gracilis"])]
R["rectus_femoris"] = [
    ("Extension of knee", w(QUADS, "rectus_femoris"), [*HAM, "gastrocnemius", "sartorius", "gracilis"]),
    ("Flexion of hip", ["iliopsoas", "sartorius", "tensor_fasciae_latae"], HIP_EXT),
]
for m in HAM:
    R[m] = [
        ("Flexion of knee", [*w(HAM, m), "gastrocnemius", "sartorius", "gracilis"], ["quadriceps_femoris"]),
        ("Extension of hip", ["gluteus_maximus", *w(HAM, m), "adductor_magnus_hamstring_part"], HIP_FLEX),
    ]
R["biceps_femoris_short_head"] = [("Flexion of knee", ["biceps_femoris_long_head", "semitendinosus", "semimembranosus", "gastrocnemius"], ["quadriceps_femoris"])]
R["popliteus"] = [("Unlocks the knee (rotates femur laterally on tibia)", ["semitendinosus", "semimembranosus"], ["quadriceps_femoris"])]

# ── lower limb: ankle and foot ──
R["tibialis_anterior"] = [
    ("Dorsiflexion of ankle", w(DORSI, "tibialis_anterior"), PLANTAR),
    ("Inversion of foot", ["tibialis_posterior"], EVERT),
]
R["extensor_hallucis_longus"] = [
    ("Dorsiflexion of ankle", w(DORSI, "extensor_hallucis_longus"), PLANTAR),
    ("Extension of big toe", ["extensor_hallucis_brevis"], ["flexor_hallucis_longus", "flexor_hallucis_brevis"]),
]
R["extensor_digitorum_longus"] = [
    ("Dorsiflexion of ankle", w(DORSI, "extensor_digitorum_longus"), PLANTAR),
    ("Extension of toes", ["extensor_digitorum_brevis"], ["flexor_digitorum_longus", "flexor_digitorum_brevis"]),
]
R["fibularis_tertius"] = [
    ("Dorsiflexion of ankle", w(DORSI, "fibularis_tertius"), PLANTAR),
    ("Eversion of foot", ["fibularis_longus", "fibularis_brevis"], INVERT),
]
for m in ["fibularis_longus", "fibularis_brevis"]:
    R[m] = [
        ("Eversion of foot", w(EVERT, m), INVERT),
        ("Plantarflexion of ankle (weak)", ["triceps_surae"], DORSI),
    ]
R["triceps_surae"] = [("Plantarflexion of ankle", [*w(PLANTAR, "triceps_surae"), "plantaris"], DORSI)]
R["gastrocnemius"] = [
    ("Plantarflexion of ankle", ["soleus", *w(PLANTAR, "triceps_surae")], DORSI),
    ("Flexion of knee", HAM, ["quadriceps_femoris"]),
]
R["soleus"] = [("Plantarflexion of ankle", ["gastrocnemius", *w(PLANTAR, "triceps_surae")], DORSI)]
R["plantaris"] = [("Plantarflexion of ankle", ["triceps_surae"], DORSI)]
R["tibialis_posterior"] = [
    ("Inversion of foot", ["tibialis_anterior"], EVERT),
    ("Plantarflexion of ankle", w(PLANTAR, "tibialis_posterior"), DORSI),
]
R["flexor_hallucis_longus"] = [
    ("Flexion of big toe", ["flexor_hallucis_brevis"], ["extensor_hallucis_longus", "extensor_hallucis_brevis"]),
    ("Plantarflexion of ankle", w(PLANTAR, "flexor_hallucis_longus"), DORSI),
]
R["flexor_digitorum_longus"] = [
    ("Flexion of toes", ["flexor_digitorum_brevis", "quadratus_plantae"], ["extensor_digitorum_longus", "extensor_digitorum_brevis"]),
    ("Plantarflexion of ankle", w(PLANTAR, "flexor_digitorum_longus"), DORSI),
]
R["extensor_digitorum_brevis"] = [("Extension of toes", ["extensor_digitorum_longus"], ["flexor_digitorum_longus", "flexor_digitorum_brevis"])]
R["extensor_hallucis_brevis"] = [("Extension of big toe", ["extensor_hallucis_longus"], ["flexor_hallucis_longus", "flexor_hallucis_brevis"])]
R["abductor_hallucis"] = [("Abduction of big toe", [], ["adductor_hallucis"])]
R["flexor_digitorum_brevis"] = [("Flexion of toes", ["flexor_digitorum_longus", "quadratus_plantae"], ["extensor_digitorum_longus", "extensor_digitorum_brevis"])]
R["abductor_digiti_minimi_foot"] = [("Abduction of little toe", ["dorsal_interossei_foot"], ["plantar_interossei"])]
R["quadratus_plantae"] = [("Flexion of toes (straightens the pull of FDL)", ["flexor_digitorum_longus"], ["extensor_digitorum_longus"])]
R["lumbricals_foot"] = [("Flexion of MTP and extension of IP joints", ["dorsal_interossei_foot", "plantar_interossei"], ["flexor_digitorum_longus", "flexor_digitorum_brevis"])]
R["flexor_hallucis_brevis"] = [("Flexion of big toe", ["flexor_hallucis_longus"], ["extensor_hallucis_longus", "extensor_hallucis_brevis"])]
R["adductor_hallucis"] = [("Adduction of big toe", ["plantar_interossei"], ["abductor_hallucis"])]
R["flexor_digiti_minimi_brevis_foot"] = [("Flexion of little toe", ["flexor_digitorum_longus", "flexor_digitorum_brevis"], ["extensor_digitorum_longus"])]
R["dorsal_interossei_foot"] = [("Abduction of toes (DAB)", ["abductor_digiti_minimi_foot", "abductor_hallucis"], ["plantar_interossei"])]
R["plantar_interossei"] = [("Adduction of toes (PAD)", ["adductor_hallucis"], ["dorsal_interossei_foot"])]

# ── back ──
R["erector_spinae"] = [("Extension of vertebral column", ["transversospinales"], [*ABDO, "iliopsoas"])]
R["transversospinales"] = [("Extension of vertebral column", ["erector_spinae"], [*ABDO, "iliopsoas"])]
R["semispinalis_capitis"] = [("Extension of head", w(HEAD_EXT, "semispinalis_capitis"), HEAD_FLEX)]
R["spinotransversales"] = [
    ("Extension of head and neck", ["semispinalis_capitis", "longissimus_capitis", "trapezius_descending_part"], HEAD_FLEX),
    ("Turns head to the same side", ["obliquus_capitis_inferior", "rectus_capitis_posterior_major", "longissimus_capitis"], ["sternocleidomastoid"]),
]
R["longissimus_capitis"] = [
    ("Extension of head", ["splenius_capitis", "semispinalis_capitis"], HEAD_FLEX),
    ("Turns head to the same side", ["splenius_capitis", "obliquus_capitis_inferior"], ["sternocleidomastoid"]),
]
R["rectus_capitis_posterior_major"] = [
    ("Extension of head", w(HEAD_EXT, "rectus_capitis_posterior_major"), HEAD_FLEX),
    ("Turns head to the same side", ["obliquus_capitis_inferior", "splenius_capitis"], ["sternocleidomastoid"]),
]
R["rectus_capitis_posterior_minor"] = [("Extension of head", ["rectus_capitis_posterior_major", "obliquus_capitis_superior", "semispinalis_capitis"], HEAD_FLEX)]
R["obliquus_capitis_superior"] = [("Extension of head", ["rectus_capitis_posterior_major", "rectus_capitis_posterior_minor"], HEAD_FLEX)]
R["obliquus_capitis_inferior"] = [("Turns head to the same side (at C1–C2)", ["rectus_capitis_posterior_major", "splenius_capitis"], ["sternocleidomastoid"])]
R["levatores_costarum"] = [("Elevation of ribs", ["external_intercostals"], ["internal_intercostals"])]

# ── neck ──
R["sternocleidomastoid"] = [
    ("Flexion of neck (both sides)", ["longus_colli", "longus_capitis", "anterior_scalene"], ["splenius_capitis", "semispinalis_capitis", "trapezius_descending_part"]),
    ("Turns face to the opposite side", ["trapezius_descending_part"], ["splenius_capitis", "obliquus_capitis_inferior"]),
]
R["digastric"] = [
    ("Opening the mouth", w(JAW_OPEN, "digastric"), JAW_CLOSE),
    ("Elevation of hyoid", w(SUPRAHYOID, "digastric"), INFRAHYOID),
]
R["stylohyoid"] = [("Elevation of hyoid", w(SUPRAHYOID, "stylohyoid"), INFRAHYOID)]
R["mylohyoid"] = [
    ("Elevation of hyoid and floor of mouth", w(SUPRAHYOID, "mylohyoid"), INFRAHYOID),
    ("Opening the mouth", w(JAW_OPEN, "mylohyoid"), JAW_CLOSE),
]
R["geniohyoid"] = [
    ("Elevation of hyoid", w(SUPRAHYOID, "geniohyoid"), INFRAHYOID),
    ("Opening the mouth", w(JAW_OPEN, "geniohyoid"), JAW_CLOSE),
]
for m in ["sternohyoid", "omohyoid"]:
    R[m] = [("Depression of hyoid", w(INFRAHYOID, m), SUPRAHYOID)]
R["sternothyroid"] = [("Depression of larynx", ["sternohyoid", "omohyoid"], ["thyrohyoid", *SUPRAHYOID])]
R["thyrohyoid"] = [("Depression of hyoid (or elevation of larynx)", ["sternohyoid", "omohyoid"], SUPRAHYOID)]
for m in SCALENES:
    R[m] = [
        ("Elevation of upper ribs (forced inspiration)", [*w(SCALENES, m), "sternocleidomastoid", "external_intercostals"], ["internal_intercostals", "rectus_abdominis"]),
        ("Lateral flexion of neck", [*w(SCALENES, m), "sternocleidomastoid"], []),
    ]
R["longus_colli"] = [("Flexion of neck", ["longus_capitis", "sternocleidomastoid"], ["splenius_cervicis", "semispinalis", "erector_spinae"])]
R["longus_capitis"] = [("Flexion of head", ["rectus_capitis_anterior", "longus_colli"], HEAD_EXT)]
R["rectus_capitis_anterior"] = [("Flexion of head", ["longus_capitis"], HEAD_EXT)]
R["rectus_capitis_lateralis"] = [("Lateral flexion of head", ["obliquus_capitis_superior"], [])]

# ── thorax and abdomen ──
R["diaphragm"] = [("Inspiration", w(INSP, "diaphragm"), EXP)]
R["external_intercostals"] = [("Elevation of ribs (inspiration)", ["diaphragm", "levatores_costarum", *SCALENES], ["internal_intercostals", "innermost_intercostals", "subcostales", "transversus_thoracis"])]
for m in ["internal_intercostals", "innermost_intercostals", "subcostales", "transversus_thoracis"]:
    R[m] = [("Depression of ribs (forced expiration)", [*w(["internal_intercostals", "innermost_intercostals", "subcostales", "transversus_thoracis"], m), "rectus_abdominis", "internal_oblique"], ["external_intercostals", "diaphragm"])]
R["serratus_posterior_superior"] = [("Elevation of ribs (traditional view)", ["external_intercostals"], ["serratus_posterior_inferior"])]
R["serratus_posterior_inferior"] = [("Depression of ribs (traditional view)", ["internal_intercostals"], ["serratus_posterior_superior"])]
R["rectus_abdominis"] = [
    ("Flexion of trunk", ["external_oblique", "internal_oblique", "psoas_major"], BACK_EXT),
    ("Compression of abdomen (forced expiration)", ["external_oblique", "internal_oblique", "transversus_abdominis"], ["diaphragm"]),
]
R["external_oblique"] = [
    ("Flexion of trunk", ["rectus_abdominis", "internal_oblique"], BACK_EXT),
    ("Turns trunk to the opposite side (with the opposite internal oblique)", ["internal_oblique"], []),
    ("Compression of abdomen", ["internal_oblique", "transversus_abdominis", "rectus_abdominis"], ["diaphragm"]),
]
R["internal_oblique"] = [
    ("Flexion of trunk", ["rectus_abdominis", "external_oblique"], BACK_EXT),
    ("Turns trunk to the same side (with the opposite external oblique)", ["external_oblique"], []),
    ("Compression of abdomen", ["external_oblique", "transversus_abdominis", "rectus_abdominis"], ["diaphragm"]),
]
R["transversus_abdominis"] = [("Compression of abdomen", ["external_oblique", "internal_oblique", "rectus_abdominis"], ["diaphragm"])]
R["quadratus_lumborum"] = [("Lateral flexion of trunk", ["external_oblique", "internal_oblique", "erector_spinae"], [])]

# ── head: jaw ──
for m in JAW_CLOSE:
    R[m] = [("Closing the jaw", w(JAW_CLOSE, m), JAW_OPEN)]
R["temporalis"].append(("Retraction of mandible", ["masseter_deep_part"], ["lateral_pterygoid", "medial_pterygoid"]))
R["medial_pterygoid"].append(("Protrusion of mandible", ["lateral_pterygoid"], ["temporalis", "masseter_deep_part"]))
R["lateral_pterygoid"] = [
    ("Protrusion of mandible", ["medial_pterygoid", "masseter_superficial_part"], ["temporalis", "masseter_deep_part"]),
    ("Opening the mouth", ["digastric", "mylohyoid", "geniohyoid"], JAW_CLOSE),
]

# ── head: eye ──
R["superior_rectus"] = [
    ("Elevation of eye", ["inferior_oblique"], ["inferior_rectus", "superior_oblique"]),
    ("Intorsion of eye", ["superior_oblique"], ["inferior_rectus", "inferior_oblique"]),
]
R["inferior_rectus"] = [
    ("Depression of eye", ["superior_oblique"], ["superior_rectus", "inferior_oblique"]),
    ("Extorsion of eye", ["inferior_oblique"], ["superior_rectus", "superior_oblique"]),
]
R["medial_rectus"] = [("Adduction of eye", ["superior_rectus", "inferior_rectus"], ["lateral_rectus", "superior_oblique", "inferior_oblique"])]
R["lateral_rectus"] = [("Abduction of eye", ["superior_oblique", "inferior_oblique"], ["medial_rectus", "superior_rectus", "inferior_rectus"])]
R["superior_oblique"] = [
    ("Depression of eye (most in adduction)", ["inferior_rectus"], ["superior_rectus", "inferior_oblique"]),
    ("Intorsion of eye", ["superior_rectus"], ["inferior_rectus", "inferior_oblique"]),
]
R["inferior_oblique"] = [
    ("Elevation of eye (most in adduction)", ["superior_rectus"], ["inferior_rectus", "superior_oblique"]),
    ("Extorsion of eye", ["inferior_rectus"], ["superior_rectus", "superior_oblique"]),
]
R["levator_palpebrae_superioris"] = [("Raises the upper eyelid", [], ["orbicularis_oculi"])]
R["orbicularis_oculi"] = [("Closes the eyelids", [], ["levator_palpebrae_superioris"])]

# ── head: face ──
BROW_DOWN = ["corrugator_supercilii", "depressor_supercilii", "procerus"]
R["occipitofrontalis_frontal_belly"] = [("Raises the eyebrows", ["occipitofrontalis_occipital_belly"], [*BROW_DOWN, "orbicularis_oculi"])]
for m in BROW_DOWN:
    R[m] = [("Draws the eyebrows down", w(BROW_DOWN, m), ["occipitofrontalis_frontal_belly"])]
SMILE = ["zygomaticus_major", "levator_anguli_oris", "risorius"]
for m in SMILE:
    R[m] = [("Draws the angle of the mouth up and out (smiling)", w(SMILE, m), ["depressor_anguli_oris"])]
R["depressor_anguli_oris"] = [("Draws the angle of the mouth down", ["platysma", "depressor_labii_inferioris"], ["zygomaticus_major", "levator_anguli_oris"])]
for m in ["levator_labii_superioris", "levator_labii_superioris_alaeque_nasi", "zygomaticus_minor"]:
    R[m] = [("Raises the upper lip", w(["levator_labii_superioris", "levator_labii_superioris_alaeque_nasi", "zygomaticus_minor"], m), ["orbicularis_oris"])]
R["depressor_labii_inferioris"] = [("Draws the lower lip down", ["platysma", "depressor_anguli_oris"], ["mentalis", "orbicularis_oris"])]
R["mentalis"] = [("Raises and protrudes the lower lip", ["orbicularis_oris"], ["depressor_labii_inferioris"])]
R["orbicularis_oris"] = [("Closes and purses the lips", ["mentalis"], ["levator_labii_superioris", "depressor_labii_inferioris", "zygomaticus_major", "risorius"])]
R["platysma"] = [("Draws the lower lip and angle of the mouth down", ["depressor_anguli_oris", "depressor_labii_inferioris"], ["zygomaticus_major"])]

# ── head: tongue, palate, pharynx, larynx ──
R["genioglossus"] = [("Protrusion of tongue", [], ["styloglossus", "hyoglossus"])]
R["styloglossus"] = [("Retraction and elevation of tongue", ["palatoglossus", "hyoglossus"], ["genioglossus"])]
R["hyoglossus"] = [("Depression of tongue", [], ["styloglossus", "palatoglossus"])]
R["palatoglossus"] = [("Elevation of back of tongue", ["styloglossus"], ["hyoglossus"])]
R["levator_veli_palatini"] = [("Elevation of soft palate", ["tensor_veli_palatini", "musculus_uvulae"], ["palatoglossus", "palatopharyngeus"])]
R["tensor_veli_palatini"] = [("Tenses the soft palate", ["levator_veli_palatini"], [])]
R["palatopharyngeus"] = [("Draws the soft palate down", ["palatoglossus"], ["levator_veli_palatini", "tensor_veli_palatini"])]
for m in ["stylopharyngeus", "salpingopharyngeus"]:
    R[m] = [("Elevation of pharynx and larynx", w(["stylopharyngeus", "salpingopharyngeus", "palatopharyngeus"], m), [])]
ADDUCT_VF = ["lateral_cricoarytenoid", "arytenoid", "thyroarytenoid"]
R["posterior_cricoarytenoid"] = [("Abduction of vocal folds (opens the glottis)", [], ADDUCT_VF)]
for m in ADDUCT_VF:
    R[m] = [("Adduction of vocal folds (closes the glottis)", w(ADDUCT_VF, m), ["posterior_cricoarytenoid"])]
R["cricothyroid"] = [("Tenses and lengthens the vocal folds", [], ["thyroarytenoid", "vocalis"])]
R["thyroarytenoid"].append(("Relaxes and shortens the vocal folds", ["vocalis"], ["cricothyroid"]))
R["vocalis"] = [("Adjusts tension of the vocal folds (relaxes them)", ["thyroarytenoid"], ["cricothyroid"])]
