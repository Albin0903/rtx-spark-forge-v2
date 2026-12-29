import { useCallback, useState } from "preact/hooks";
import { repoFile } from "../config";
import { duels, isTie, measuredOn, models, sample, tokenEnds, type Duel, type ModelId } from "../data/figures";
import { setText, tenths, useClock, useCount } from "../hooks";
import { Out, Replay, type Props } from "../parts";

export function Bench({ copy }: Props) {
  const { bench, locale } = copy;
  const [model, setModel] = useState<ModelId>("nano");
  const [picked, setPicked] = useState<Duel["id"]>("code");
  const rows = duels(model);
  const duel = rows.find((row) => row.id === picked)!;
  const most = Math.max(duel.forge, duel.basalt);
  const number = useCallback((value: number) => Math.round(value).toLocaleString(locale), [locale]);
  const figure = useCount(duel.forge, number);
  const gap = (row: Duel) => isTie(row) ? bench.tie : row.ratio.toLocaleString(locale, { style: "percent", signDisplay: "always", maximumFractionDigits: 0 });
  const date = new Date(measuredOn + "T12:00").toLocaleDateString(locale, { dateStyle: "long" });

  return (
    <section id="bench" className="ink band">
      <div className="wrap">
        <h2>{bench.title}</h2>
        <div className="split">
          <p className="lead">{bench.lead(date)}</p>
          <div className="switch" role="group" aria-label={bench.model}>
            {models.filter((m) => m.id !== "muse").map((m) => (
              <button key={m.id} aria-pressed={model === m.id} onClick={() => setModel(m.id as ModelId)}>{m.name}</button>
            ))}
          </div>
        </div>
        <div className="duel">
          <div aria-live="polite">
            <p className="figure" ref={figure} aria-hidden="true" />
            <p><b>{bench.tests[duel.id]}</b>, {bench.unit}</p>
            {([["Forge", duel.forge], ["Basalt 0.11.0", duel.basalt]] as const).map(([name, value], i) => (
              <div key={name} className="bar"><span>{name}</span><span><i className={i ? "" : "hot"} style={{ transform: `translateX(${(value / most - 1) * 100}%)` }} /></span><b>{number(value)}</b></div>
            ))}
          </div>
          <div className="pick" style={{ "--row": rows.indexOf(duel) }}><table aria-label={bench.pick}>
            <thead><tr><th>{bench.unit}</th><th>Basalt</th><th>Forge</th><th>{bench.gap}</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} data-on={row.id === picked} onClick={() => setPicked(row.id)}>
                  <th scope="row"><button aria-pressed={row.id === picked}>{bench.tests[row.id]}</button></th>
                  <td>{number(row.basalt)}</td><td><b>{number(row.forge)}</b></td><td data-tie={isTie(row)}>{gap(row)}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </div>
        <Stream key={model} model={model} duel={rows[0]} copy={copy} />
        <div className="notes"><p>{bench.tieNote} {bench.notes[model]}</p><Out href={repoFile("docs/comparison.json")}>{bench.full}</Out></div>
      </div>
    </section>
  );
}

function Stream({ model, duel, copy }: Props & { model: ModelId; duel: Duel }) {
  const { bench, locale } = copy;
  const ends = tokenEnds(model);
  const total = ends.length - 1;
  const seconds = tenths(locale);
  const rates = [duel.forge, duel.basalt];
  const { ref, replay } = useClock<HTMLElement>(total / Math.min(...rates), (root, time) => {
    root.querySelectorAll<HTMLElement>(".panes > div").forEach((pane, i) => {
      const count = Math.min(total, Math.round(time * rates[i]));
      setText(pane.querySelector("span")!, seconds(Math.min(time, total / rates[i])) + " s");
      setText(pane.querySelector("pre")!, sample.slice(0, ends[count]));
      pane.querySelector("i")!.style.transform = `scaleX(${count / total})`;
    });
  });
  return (
    <figure className="stream" ref={ref}>
      <div className="split"><h3>{bench.stream}</h3><Replay copy={copy} onClick={replay} /></div>
      <div className="panes">
        {["Forge", "Basalt 0.11.0"].map((name, i) => (
          <div key={name}>
            <p><b>{name}</b><span /></p>
            <div aria-hidden="true"><pre /></div>
            <i className={i ? "" : "hot"} />
          </div>
        ))}
      </div>
      <figcaption>{bench.streamNote}</figcaption>
    </figure>
  );
}
