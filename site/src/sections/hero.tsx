import type { CSSProperties } from "react";
import { sharedStart } from "../data/figures";
import { useClock } from "../hooks";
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
  const { ref, time, replay } = useClock<HTMLElement>(before);
  const seconds = (value: number) => value.toLocaleString(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return (
    <figure className="race ink" ref={ref}>
      <div className="race-head"><h2>{race.title}</h2><Replay copy={copy} onClick={replay} /></div>
      <div role="img" aria-label={race.label(seconds(before), seconds(now))}>
        {[[race.now, now], [race.before, before]].map(([name, wait]) => {
          const spent = Math.min(time, Number(wait));
          return (
            <div key={name} className="lane" data-done={time >= Number(wait)} style={{ "--fill": spent / Number(wait) } as CSSProperties}>
              <p><span>{name}</span><strong>{seconds(spent)}<small> s</small></strong></p>
              <div className="bars">{Array.from({ length: agents }, (_, i) => <i key={i} />)}</div>
            </div>
          );
        })}
      </div>
      <figcaption>{race.note(String(agents), shared_tokens.toLocaleString(locale), model)}</figcaption>
    </figure>
  );
}
