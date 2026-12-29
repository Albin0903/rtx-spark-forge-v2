import type { CSSProperties } from "react";
import { sharedStart } from "../data/figures";
import { setText, tenths, useClock } from "../hooks";
import { Replay, type Props } from "../parts";

export function Hero({ copy }: Props) {
  const { hero } = copy;
  return (
    <div className="hero">
      <div className="hero-text">
        <h1>{hero.title.map((line) => <span key={line}>{line} </span>)}</h1>
        <p className="lead">{hero.lead}</p>
        <p className="actions"><a className="button" href="#start">{hero.install}</a><a className="button plain" href="#bench">{hero.bench}</a></p>
      </div>
      <Race copy={copy} />
    </div>
  );
}

/** One slanted bar per agent, filling for as long as that agent really waited. */
function Race({ copy }: Props) {
  const { race, locale } = copy;
  const { agents, before, now, shared_tokens, model } = sharedStart;
  const waits = [now, before];
  const seconds = tenths(locale);
  const { ref, replay } = useClock<HTMLElement>(before, (root, time) => {
    root.querySelectorAll<HTMLElement>(".lane").forEach((lane, i) => {
      const spent = Math.min(time, waits[i]);
      setText(lane.querySelector("b")!, seconds(spent));
      // A quarter of a pixel at most: no need to restyle the bars on every frame.
      const fill = String(Math.round((spent / waits[i]) * 400) / 400);
      if (lane.style.getPropertyValue("--fill") !== fill) lane.style.setProperty("--fill", fill);
      lane.toggleAttribute("data-done", time >= waits[i]);
    });
  });
  return (
    <figure className="race ink" ref={ref}>
      <div className="race-head"><h2>{race.title}</h2><Replay copy={copy} onClick={replay} /></div>
      <div role="img" aria-label={race.label(seconds(before), seconds(now))}>
        {[race.now, race.before].map((name) => (
          <div key={name} className="lane">
            <p><span>{name}</span><strong><b /><small> s</small></strong></p>
            <div className="bars">{Array.from({ length: agents }, (_, i) => <i key={i} style={{ "--i": i } as CSSProperties} />)}</div>
          </div>
        ))}
      </div>
      <figcaption>{race.note(String(agents), shared_tokens.toLocaleString(locale), model)}</figcaption>
    </figure>
  );
}
