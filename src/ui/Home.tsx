import { useState } from "react";
import { drawable, inScopeSlots } from "../core/locate";
import { countSlots, defaultTimeLimitSec, LIMB_PARTS, type LimbPart, type Scope } from "../core/quiz";
import { REGION_IDS, type RegionId } from "../core/types";
import { FACT_FIELDS, FACT_LABELS } from "../core/facts";
import { quizPool, type PlexusMode } from "../core/plexus";
import { PLEXUSES } from "../core/plexusData";
import { getPlexus } from "./PlexusGame";
import { markTutorialSeen, Tutorial, tutorialSeen } from "./Tutorial";

const PLEXUS_MODES: { mode: PlexusMode | "learn"; label: string; blurb: string }[] = [
  { mode: "learn", label: "Learn", blurb: "A guided lesson: build the plexus level by level, follow each major nerve, then the classic injuries." },
  { mode: "study", label: "Study", blurb: "Labelled diagram. Tap any part for its roots, branches, the muscles it supplies and its skin area." },
  { mode: "locate", label: "Locate", blurb: "A structure is named; tap it on the unlabelled diagram." },
  { mode: "identify", label: "Identify", blurb: "A structure is highlighted; type its name." },
  { mode: "quiz", label: "Quiz", blurb: "Which nerve supplies a muscle, what a nerve supplies, its roots and where it comes from." },
];
import { dataset } from "./dataset";
import { MAP_REGIONS, mapIndex } from "./maps";
import type { Mode, Settings } from "./settings";

const MODES: { mode: Mode; label: string; blurb: string }[] = [
  { mode: "learn", label: "Learn", blurb: "A guided lesson, compartment by compartment: each group together, then each muscle with its origin, insertion, action and nerve." },
  { mode: "locate", label: "Locate", blurb: "A muscle is named; tap it on the model. Switch views and peel back layers to find deep ones." },
  { mode: "identify", label: "Identify", blurb: "A muscle is highlighted; type its name. Typos and synonyms are accepted." },
  { mode: "facts", label: "Facts", blurb: "A muscle is shown and named; pick its origin, insertion, action or innervation from four choices." },
  { mode: "name", label: "Name 'em all", blurb: "Type every muscle you can before the clock runs out. Typos are forgiven; synonyms and eponyms count." },
];
const QUESTION_CHOICES: { value: number | null; label: string }[] = [
  { value: 10, label: "10" },
  { value: 20, label: "20" },
  { value: null, label: "All" },
];

const TIMER_CHOICES: { value: Settings["timer"]; label: string }[] = [
  { value: "auto", label: "Auto" },
  { value: 5, label: "5 min" },
  { value: 10, label: "10 min" },
  { value: 20, label: "20 min" },
  { value: 45, label: "45 min" },
  { value: null, label: "Untimed" },
];

const sameScope = (a: Scope, b: Scope) =>
  a.kind === b.kind && (a.kind === "all" || (b.kind === "region" && a.region === b.region));

export function Home({
  settings,
  onChange,
  onStart,
  onCredits,
  onPlexus,
}: {
  settings: Settings;
  onChange: (s: Settings) => void;
  onStart: () => void;
  onCredits: () => void;
  onPlexus: () => void;
}) {
  const mapMode = settings.mode !== "name";
  const learn = settings.mode === "learn";
  const scopes: { scope: Scope; label: string }[] = [
    ...REGION_IDS.map((region) => ({ scope: { kind: "region", region } as Scope, label: dataset.regions.get(region)!.name })),
    { scope: { kind: "all" }, label: "Whole body" },
  ];
  const hasMaps = (scope: Scope) => scope.kind === "all" || MAP_REGIONS.has(scope.region);
  const count = (scope: Scope) =>
    learn
      ? hasMaps(scope) ? inScopeSlots(dataset, { ...settings, scope, granularity: "whole" }).length : 0
      : mapMode
      ? hasMaps(scope) ? drawable(dataset, mapIndex, { ...settings, scope }).drawn.length : 0
      : countSlots(dataset, { ...settings, scope });
  const n = count(settings.scope);
  const limbParts = settings.scope.kind === "region" ? LIMB_PARTS[settings.scope.region] : undefined;
  const autoMin = Math.round(defaultTimeLimitSec(n) / 60);
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });
  const setMode = (mode: Mode) =>
    set(mode !== "name" && !hasMaps(settings.scope) ? { mode, scope: { kind: "region", region: "upper_limb" } } : { mode });
  const current = MODES.find((m) => m.mode === settings.mode)!;
  const plexusCount = (() => {
    const p = getPlexus(settings.plexus);
    const all = settings.plexusMode === "quiz" ? quizPool(dataset, p, Math.random).length : p.nodes.length;
    return settings.questions === null ? all : Math.min(settings.questions, all);
  })();
  const asked = mapMode && settings.questions !== null ? Math.min(settings.questions, n) : n;

  const nerves = settings.topic === "nerves";
  // background pictures fade in once loaded (kept in state: React owns these elements' classes)
  const [loaded, setLoaded] = useState({ back: false, arm: false, br: false, ls: false });
  // the tour opens by itself on a first visit
  const [tour, setTour] = useState(() => !tutorialSeen());
  const closeTour = () => { markTutorialSeen(); setTour(false); };
  return (
    <main className={`home ${nerves ? "nerve" : ""}`}>
      {/* decorative backgrounds: both sets stay mounted and crossfade when the topic changes */}
      {/* nerves: the brachial and lumbosacral plexuses with their limbs' nerves and bones (Z-Anatomy) */}
      <img className={`home-bg plexus-bg br ${loaded.br ? "shown" : ""} ${nerves ? "" : "off"}`} src={`${import.meta.env.BASE_URL}decor/brachial-plexus.png`}
        alt="" aria-hidden="true" onLoad={() => setLoaded((l) => ({ ...l, br: true }))} />
      <img className={`home-bg plexus-bg ls ${loaded.ls ? "shown" : ""} ${nerves ? "" : "off"}`} src={`${import.meta.env.BASE_URL}decor/lumbosacral-plexus.png`}
        alt="" aria-hidden="true" onLoad={() => setLoaded((l) => ({ ...l, ls: true }))} />
      {/* muscles: the superficial back (Z-Anatomy) and the forearm and hand (BodyParts3D), renders the maps
          already use and the Credits page lists */}
      <img className={`home-bg right ${loaded.back ? "shown" : ""} ${nerves ? "off" : ""}`} src={`${import.meta.env.BASE_URL}maps/bk-back-1.png`}
        alt="" aria-hidden="true" onLoad={() => setLoaded((l) => ({ ...l, back: true }))} />
      {/* forearm and hand, cropped from the anterior upper-limb render */}
      <div className={`home-bg left ${loaded.arm ? "shown" : ""} ${nerves ? "off" : ""}`} aria-hidden="true">
        <img src={`${import.meta.env.BASE_URL}maps/ul-front-1.png`} alt="" onLoad={() => setLoaded((l) => ({ ...l, arm: true }))} />
      </div>
      <div className="home-top">
        <button type="button" className="how-to" onClick={() => setTour(true)}>
          <span aria-hidden="true">?</span> How to play
        </button>
      </div>
      {tour && <Tutorial topic={settings.topic} onClose={closeTour} />}
      <header className="hero">
        <h1>
          {/* keyed so the word re-enters with its animation */}
          <span key={settings.topic} className="title-word">{nerves ? "Nerve" : "Muscle"}</span> <span className="stack">Stack</span>
        </h1>
        <p key={settings.topic} className="subtitle">
          {nerves
            ? "Learn the brachial, lumbosacral and cervical plexuses, root to branch."
            : "Learn every named skeletal muscle, superficial to deep."}
        </p>
        <div className={`topic-switch ${nerves ? "right" : ""}`} role="tablist" aria-label="Topic">
          <span className="topic-pill" aria-hidden="true" />
          {([["muscles", "Muscles"], ["nerves", "Nerve plexuses"]] as const).map(([t, label]) => (
            <button key={t} type="button" role="tab" aria-selected={settings.topic === t}
              className={settings.topic === t ? "selected" : ""} onClick={() => set({ topic: t })}>
              {label}
            </button>
          ))}
        </div>
      </header>

      {!nerves && (
      <section className="card topic-card from-left">
        <div className="segmented mode-pick grid5" role="radiogroup" aria-label="Game">
          {MODES.map((m) => (
            <button
              key={m.mode}
              type="button"
              role="radio"
              aria-checked={settings.mode === m.mode}
              className={settings.mode === m.mode ? "selected" : ""}
              onClick={() => setMode(m.mode)}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="muted">{current.blurb}</p>

        <fieldset>
          <legend>Region</legend>
          <div className="region-grid">
            {scopes.map(({ scope, label }) => (
              <button
                key={label}
                type="button"
                className={`region ${sameScope(scope, settings.scope) ? "selected" : ""}`}
                aria-pressed={sameScope(scope, settings.scope)}
                disabled={mapMode && !hasMaps(scope)}
                onClick={() => !sameScope(scope, settings.scope) && set({ scope })}
              >
                <span>{label}</span>
                <small>{mapMode && !hasMaps(scope) ? "soon" : count(scope)}</small>
              </button>
            ))}
          </div>
          {limbParts && settings.scope.kind === "region" && (
            <div className="limb-part" role="radiogroup" aria-label="Part of the limb">
              {([undefined, "proximal", "distal"] as (LimbPart | undefined)[]).map((part) => {
                const scope: Scope = { kind: "region", region: (settings.scope as { region: RegionId }).region, ...(part ? { part } : {}) };
                const on = (settings.scope.kind === "region" ? settings.scope.part : undefined) === part;
                return (
                  <button key={part ?? "whole"} type="button" role="radio" aria-checked={on} className={`region ${on ? "selected" : ""}`}
                    onClick={() => set({ scope })}>
                    <span className="top">
                      {part ? (part === "proximal" ? "Proximal" : "Distal") : "Whole"}
                      <small>{count(scope)}</small>
                    </span>
                    <small className="sub">{part ? limbParts[part].label : "Both halves"}</small>
                  </button>
                );
              })}
            </div>
          )}
        </fieldset>

        {settings.mode === "facts" && (
          <fieldset>
            <legend>Ask about</legend>
            <div className="segmented grid4" role="group" aria-label="Facts to ask about">
              {FACT_FIELDS.map((f) => {
                const on = settings.factFields.includes(f);
                return (
                  <button key={f} type="button" aria-pressed={on} className={on ? "selected" : ""}
                    onClick={() => {
                      const next = on ? settings.factFields.filter((x) => x !== f) : FACT_FIELDS.filter((x) => x === f || settings.factFields.includes(x));
                      if (next.length) set({ factFields: next });
                    }}>
                    {FACT_LABELS[f]}
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        {!learn && <fieldset>
          <legend>Count</legend>
          <div className="segmented" role="radiogroup">
            {(["whole", "parts"] as const).map((g) => (
              <button
                key={g}
                type="button"
                role="radio"
                aria-checked={settings.granularity === g}
                className={settings.granularity === g ? "selected" : ""}
                onClick={() => set({ granularity: g })}
              >
                {g === "whole" ? "Whole muscles" : "Every head & part"}
              </button>
            ))}
          </div>
        </fieldset>}

        {learn ? null : mapMode ? (
          <fieldset>
            <legend>Questions</legend>
            <div className="segmented" role="radiogroup">
              {QUESTION_CHOICES.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  role="radio"
                  aria-checked={settings.questions === c.value}
                  className={settings.questions === c.value ? "selected" : ""}
                  onClick={() => set({ questions: c.value })}
                >
                  {c.value === null ? `All (${n})` : c.label}
                </button>
              ))}
            </div>
          </fieldset>
        ) : (
        <fieldset>
          <legend>Timer</legend>
          <div className="segmented wrap" role="radiogroup">
            {TIMER_CHOICES.map((c) => (
              <button
                key={c.label}
                type="button"
                role="radio"
                aria-checked={settings.timer === c.value}
                className={settings.timer === c.value ? "selected" : ""}
                onClick={() => set({ timer: c.value })}
              >
                {c.value === "auto" ? `Auto (${autoMin} min)` : c.label}
              </button>
            ))}
          </div>
        </fieldset>
        )}

        <fieldset className="toggles">
          <legend>Include</legend>
          <label>
            <input type="checkbox" checked={settings.includeInconstant} onChange={(e) => set({ includeInconstant: e.target.checked })} />
            Inconstant muscles <span className="muted">(palmaris longus, plantaris, pyramidalis…)</span>
          </label>
          <label>
            <input type="checkbox" checked={settings.includeExtended} onChange={(e) => set({ includeExtended: e.target.checked })} />
            Extended set <span className="muted">(intrinsic auricular, TA2 levator ani subdivisions…)</span>
          </label>
        </fieldset>

        <button type="button" className="primary start" onClick={onStart} disabled={n === 0}>
          {learn ? `Start lesson: ${n} muscles` : mapMode ? `Start: ${asked} questions` : `Start: ${n} muscles`}
        </button>
      </section>
      )}

      {nerves && (
      <section className="card plexus-home topic-card from-right">
        <fieldset>
          <legend>Plexus</legend>
        <div className="region-grid">
          {PLEXUSES.map((x) => (
            <button key={x.id} type="button" className={`region ${settings.plexus === x.id ? "selected" : ""}`}
              aria-pressed={settings.plexus === x.id} onClick={() => set({ plexus: x.id })}>
              <span>{x.name.replace(" plexus", "")}</span>
              <small>{x.roots}</small>
            </button>
          ))}
        </div>
        </fieldset>
        <div className="segmented mode-pick grid5" role="radiogroup" aria-label="Plexus game">
          {PLEXUS_MODES.map((m) => (
            <button key={m.mode} type="button" role="radio" aria-checked={settings.plexusMode === m.mode}
              className={settings.plexusMode === m.mode ? "selected" : ""} onClick={() => set({ plexusMode: m.mode })}>
              {m.label}
            </button>
          ))}
        </div>
        <p className="muted">{PLEXUS_MODES.find((m) => m.mode === settings.plexusMode)!.blurb}</p>
        <button type="button" className="primary start" onClick={onPlexus}>
          {settings.plexusMode === "learn" ? "Start lesson" : settings.plexusMode === "study" ? "Open diagram" : `Start: ${plexusCount} questions`}
        </button>
      </section>
      )}

      <footer className="muted small">
        Names follow Terminologia Anatomica 2 (2019). Free and open; your progress stays on this device. Visits are counted anonymously, with no cookies.
        <br />
        <button type="button" className="link" onClick={onCredits}>Credits &amp; licenses</button>
      </footer>
    </main>
  );
}
