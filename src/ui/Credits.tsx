import { mapIndex } from "./maps";

const REGION_NAMES: Record<string, string> = {
  head: "Head", neck: "Neck", back: "Back", thorax: "Thorax", abdomen: "Abdomen",
  pelvis_perineum: "Pelvis", upper_limb: "Upper limb", lower_limb: "Lower limb",
};

export function Credits({ onBack }: { onBack: () => void }) {
  const s = mapIndex.source;
  const za = mapIndex.sources?.za;
  const zaViews = mapIndex.views.filter((v) => v.source === "za");
  const zaLabels = [...new Set(zaViews.map((v) => `${REGION_NAMES[v.region] ?? v.region}: ${v.label}`))];
  return (
    <main className="home credits">
      <button type="button" className="ghost" onClick={onBack}>← Back</button>
      <h1>Credits &amp; licenses</h1>

      <section className="card">
        <h2>Anatomy drawings</h2>
        <p>
          Most clickable muscle maps are rendered from <b>BodyParts3D</b> 3D models:
        </p>
        <blockquote>{s.credit}</blockquote>
        <dl>
          <dt>License</dt>
          <dd>
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">{s.license}</a>
            {" "}(<a href="https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html" target="_blank" rel="noreferrer">publisher's license page</a>)
          </dd>
          <dt>Source</dt>
          <dd>
            <a href={s.url} target="_blank" rel="noreferrer">{s.name}</a>
            {s.downloaded && <>, downloaded {s.downloaded.slice(0, 10)}</>}
          </dd>
          <dt>Changes made</dt>
          <dd>
            {mapIndex.changes} The 3D models (<span className="mono">3d/</span>) are the same meshes, simplified and
            quantized. Colours, layer grouping and muscle names were added for this game.
          </dd>
          {s.sha256 && (
            <>
              <dt>Archive checksum</dt>
              <dd className="mono">SHA-256 {s.sha256}</dd>
            </>
          )}
        </dl>
      </section>

      {za && (
        <section className="card">
          <h2>Z-Anatomy drawings</h2>
          <p>These views are rendered from <b>Z-Anatomy</b> 3D models, which fill gaps in BodyParts3D:</p>
          <blockquote>{za.credit}</blockquote>
          <p className="small">{zaLabels.join(" · ")}</p>
          <p className="small">Also the 3D nerve views in the brachial and lumbosacral plexus games, and the plexus pictures behind the Nerve plexuses menu (Z-Anatomy's nerves and bones).</p>
          <dl>
            <dt>License</dt>
            <dd>
              <a href={za.licenseUrl} target="_blank" rel="noreferrer">{za.license}</a>. These drawings and 3D models (their files in{" "}
              <span className="mono">maps/</span>, <span className="mono">3d/</span> and{" "}
              <span className="mono">decor/</span>) are shared under the same license.
            </dd>
            <dt>Source</dt>
            <dd>
              <a href={za.url} target="_blank" rel="noreferrer">{za.name}</a>
              {za.commit && <>, commit <span className="mono">{za.commit.slice(0, 10)}</span></>}
              {za.downloaded && <>, downloaded {za.downloaded.slice(0, 10)}</>}
            </dd>
            <dt>Changes made</dt>
            <dd>
              Muscle and bone meshes read from the Blender file, scaled to millimetres and rendered as above. The
              non-commercial reference models in that file (inner ear, kidney) are not used.
            </dd>
            {za.sha256 && (
              <>
                <dt>Archive checksum</dt>
                <dd className="mono">SHA-256 {za.sha256}</dd>
              </>
            )}
          </dl>
        </section>
      )}

      <section className="card">
        <p className="muted small">
          Neither source has a model for some muscles (buccinator, the ear and intrinsic tongue muscles, the middle-ear
          muscles, cremaster, the perineal pouch muscles and a few others), so those appear only in Name 'em all. No
          images from copyrighted atlases are used.
        </p>
      </section>

      <section className="card">
        <h2>Muscle list</h2>
        <p>
          Compiled for this project. Names follow <i>Terminologia Anatomica</i>, 2nd edition (FIPAT, 2019); older
          TA98 names, Latin names and eponyms are accepted as synonyms.
        </p>
      </section>

      <section className="card">
        <h2>Origins, insertions, actions and innervation</h2>
        <p>
          Written for this project in its own words from standard anatomy knowledge (facts themselves aren't
          copyrighted; no textbook text was copied). They are a draft until a reviewer has checked them: confirm
          against your course notes, and report anything that looks wrong.
        </p>
      </section>
      <section>
        <h2>Nerve plexus diagrams</h2>
        <p>
          The brachial, lumbosacral and cervical plexus schematics were drawn for this project from standard
          anatomy (the branching pattern is a fact, not anyone's figure); no atlas drawing was traced. They show the
          usual textbook pattern; real plexuses vary.
        </p>
      </section>

      <section className="card">
        <h2>Code</h2>
        <p>MIT License. Everything runs in your browser; progress is stored only on this device.</p>
      </section>
    </main>
  );
}
