import { FACT_FIELDS, FACT_LABELS, factsFor, type FactField } from "../core/facts";
import { dataset } from "./dataset";

/** Origin / insertion / action / innervation for one entry. */
export function FactsCard({
  id,
  open,
  onToggle,
  highlight,
}: {
  id: string;
  open: boolean;
  onToggle: () => void;
  /** a field to emphasise (the one just asked about) */
  highlight?: FactField | null;
}) {
  const m = dataset.byId.get(id);
  if (!m) return null;
  const { values, inherited, reviewed } = factsFor(dataset, m);
  const parent = m.parent ? dataset.byId.get(m.parent) : undefined;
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
          </dl>
          {!reviewed && <p className="muted small facts-note">Draft: not yet checked by a reviewer. Confirm against your course notes.</p>}
        </>
      )}
    </section>
  );
}
