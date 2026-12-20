import { useEffect, useRef, useState } from "react";

/** A short walkthrough of the menu and the games. Opens by itself on a first visit and from "How to play". */
type Step = { title: string; body: string[] };

const MUSCLE_STEPS: Step[] = [
  {
    title: "Welcome to Muscle Stack",
    body: [
      "Learn every named skeletal muscle by finding it on the body, naming it, and drilling its origin, insertion, action and nerve.",
      "Here's the tour in five quick steps.",
    ],
  },
  {
    title: "1. Pick a mode",
    body: [
      "Learn walks you through a region group by group, then muscle by muscle. Start here if it's new to you.",
      "Locate: tap the named muscle. Identify: type the name of the highlighted one. Facts: pick its origin, insertion, action or nerve. Name 'em all: type every muscle you can before the clock runs out.",
    ],
  },
  {
    title: "2. Pick a region",
    body: [
      "Choose a region, or Whole body. The limbs split into proximal and distal halves to match your course blocks.",
      "Under Include you can add inconstant muscles (like palmaris longus) and an extended set.",
    ],
  },
  {
    title: "3. Find your way around the body",
    body: [
      "Switch views and peel layers from Superficial to Middle to Deep to reach buried muscles.",
      "Press 3D to turn and zoom the model. On a computer, hover over a muscle to see its name.",
    ],
  },
  {
    title: "4. Learn from every answer",
    body: [
      "After you answer, tap any muscle to open its facts card: origin, insertion, action, nerve, synergists and antagonists. Tap a synergist to jump to it.",
      "At the end of a round, Retry missed drills just the ones you got wrong. Typos and synonyms count as right.",
    ],
  },
  {
    title: "5. Nerves too",
    body: [
      "Use the Nerve plexuses switch at the top for the brachial, lumbosacral and cervical plexuses: build them root to branch, follow each nerve, and quiz the classic injuries.",
      "Your settings stay on this device. Reopen this tour any time from How to play.",
    ],
  },
];

const NERVE_STEPS: Step[] = [
  {
    title: "Welcome to Nerve Stack",
    body: [
      "Learn the brachial, lumbosacral and cervical plexuses, from roots to terminal branches, with the muscles and skin each nerve supplies.",
      "Here's the tour in four quick steps.",
    ],
  },
  {
    title: "1. Pick a plexus and a mode",
    body: [
      "Learn builds the plexus level by level, follows each major nerve, then covers the classic injuries.",
      "Study is the labelled diagram. Locate: tap the named part. Identify: type the highlighted one. Quiz: which nerve supplies what, its roots and where it comes from.",
    ],
  },
  {
    title: "2. Tap anything",
    body: [
      "Tap a root, trunk, division, cord or nerve to see its roots, where it comes from and what it supplies.",
      "Tap a muscle it supplies to open that muscle's facts card. Open 3D to follow the nerve through the limb.",
    ],
  },
  {
    title: "3. Back to muscles",
    body: [
      "Use the Muscles switch at the top for every named skeletal muscle: locate, identify, facts and a timed Name 'em all.",
      "Your settings stay on this device. Reopen this tour any time from How to play.",
    ],
  },
];

export function Tutorial({ topic, onClose }: { topic: "muscles" | "nerves"; onClose: () => void }) {
  const steps = topic === "nerves" ? NERVE_STEPS : MUSCLE_STEPS;
  const [i, setI] = useState(0);
  const last = i === steps.length - 1;
  const nextRef = useRef<HTMLButtonElement>(null);

  useEffect(() => setI(0), [topic]);
  useEffect(() => nextRef.current?.focus(), [i]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setI((x) => Math.min(x + 1, steps.length - 1));
      else if (e.key === "ArrowLeft") setI((x) => Math.max(x - 1, 0));
      else return;
      e.preventDefault(); // keep the page behind from scrolling
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [steps.length, onClose]);

  const step = steps[Math.min(i, steps.length - 1)]!;
  return (
    <div className="tutorial-scrim" onClick={onClose}>
      <div className="tutorial card" role="dialog" aria-modal="true" aria-labelledby="tutorial-title" onClick={(e) => e.stopPropagation()}>
        <button type="button" className="tutorial-x" aria-label="Close tutorial" onClick={onClose}>×</button>
        <h2 id="tutorial-title" key={`${topic}-${i}`}>{step.title}</h2>
        <div key={`b-${topic}-${i}`} className="tutorial-body">
          {step.body.map((p) => <p key={p}>{p}</p>)}
        </div>
        <div className="tutorial-dots" aria-label={`Step ${i + 1} of ${steps.length}`}>
          {steps.map((s, k) => (
            <button key={s.title} type="button" className={k === i ? "on" : ""} aria-label={`Go to step ${k + 1}`}
              aria-current={k === i ? "step" : undefined} onClick={() => setI(k)} />
          ))}
        </div>
        <div className="tutorial-nav">
          {i > 0 ? <button type="button" className="ghost" onClick={() => setI(i - 1)}>Back</button>
            : <button type="button" className="ghost" onClick={onClose}>Skip</button>}
          <button ref={nextRef} type="button" className="primary" onClick={() => (last ? onClose() : setI(i + 1))}>
            {last ? "Let's go" : "Next"}
          </button>
        </div>
      </div>
    </div>
  );
}

const SEEN_KEY = "muscle-stack:tutorial-seen";
export const tutorialSeen = () => {
  try { return localStorage.getItem(SEEN_KEY) === "1"; } catch { return true; }
};
export const markTutorialSeen = () => {
  try { localStorage.setItem(SEEN_KEY, "1"); } catch { /* private mode: show again next time */ }
};
