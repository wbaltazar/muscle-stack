import { FACT_FIELDS, FACT_LABELS, factsFor, relationsFor, type FactField } from "../core/facts";
import { dataset } from "./dataset";

/** Origin / insertion / action / innervation for one entry. */
export function FactsCard({
  id,
  open,
  onToggle,
  highlight,
  onPick,
}: {
  id: string;
  open: boolean;
  onToggle: () => void;
  /** a field to emphasise (the one just asked about) */
  highlight?: FactField | null;
  /** tapping a synergist or antagonist opens it (when given) */
  onPick?: (id: string) => void;
}) {
  const m = dataset.byId.get(id);
  if (!m) return null;
  const { values, inherited, reviewed } = factsFor(dataset, m);
  const parent = m.parent ? dataset.byId.get(m.parent) : undefined;
  const { relations, inheritedFrom } = relationsFor(dataset, m);
  const names = (ids: string[]) =>
    ids.map((x, i) => (
      <span key={x}>
        {i > 0 && ", "}
        {onPick ? <button type="button" className="linkish" onClick={() => onPick(x)}>{dataset.byId.get(x)?.name ?? x}</button> : (dataset.byId.get(x)?.name ?? x)}
      </span>
    ));
  const side = (key: "synergists" | "antagonists") => {
    const rows = relations.filter((r) => r[key].length);
    if (!rows.length) return null;
    return (
      <div>
        <dt>{key === "synergists" ? "Synergists" : "Antagonists"}</dt>
        <dd>
          {rows.map((r) => (
            <p key={r.movement} className="rel">{rows.length > 1 || relations.length > 1 ? <span className="rel-move">{r.movement}: </span> : null}{names(r[key])}</p>
          ))}
        </dd>
      </div>
    );
  };
  return (
    <section className={`facts-card ${open ? "open" : ""}`} aria-label={`Facts: ${m.name}`}>
      <button type="button" className="facts-head" onClick={onToggle} aria-expanded={open}>
        <b>{m.name}</b>
        <span className="muted">{open ? "Hide" : "Facts"}</span>
      </button>
      {open && (
        <>
          <dl>
            {FACT_FIELDS.map((f) => (
              <div key={f} className={f === highlight ? "hl" : ""}>
                <dt>{FACT_LABELS[f]}</dt>
                <dd>
                  {values[f] ?? "—"}
                  {inherited.has(f) && parent && <span className="muted small"> (whole {parent.name.toLowerCase()})</span>}
                </dd>
              </div>
            ))}
            {relations.length > 0 && (
              <>
                {relations.length === 1 && <div className="rel-for"><dt>Movement</dt><dd>{relations[0]!.movement}</dd></div>}
                {side("synergists")}
                {side("antagonists")}
                {inheritedFrom && <div className="muted small rel-note">(as for the whole {inheritedFrom.name.toLowerCase()})</div>}
              </>
            )}
          </dl>
          {!reviewed && <p className="muted small facts-note">Draft: not yet checked by a reviewer. Confirm against your course notes.</p>}
        </>
      )}
    </section>
  );
}
