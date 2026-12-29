import { CLAUDE_CODE_ENV, INSTALL_COMMANDS, repoFile, REPO_URL, SERVER_URL } from "../config";
import { models, rewrites } from "../data/figures";
import { Code, Out, Stagger, type Props } from "../parts";

export const Agents = ({ copy }: Props) => (
  <section id="agents" className="wrap">
    <Stagger lines={copy.agents.title} />
    <p className="lead">{copy.agents.lead}</p>
    <div className="cards">
      <div className="card"><h3>Claude Code</h3><p>{copy.agents.claudeHint}</p><Code label="PowerShell" text={CLAUDE_CODE_ENV} copy={copy} /></div>
      <div className="card"><h3>{copy.agents.openai}</h3><p>{copy.agents.openaiHint}</p><Code label="URL" text={`${SERVER_URL}/v1`} copy={copy} /></div>
    </div>
  </section>
);

export function Ideas({ copy }: Props) {
  const { ideas, locale } = copy;
  const most = Math.max(...rewrites.map((row) => row.now));
  return (
    <section id="ideas" className="wrap">
      <h2>{ideas.title}</h2>
      <div className="ideas">
        <div>
          <h3>{ideas.copy.title}</h3>
          <p>{ideas.copy.body}</p>
          <figure>
            <figcaption>{ideas.copy.chart}<span className="legend"><i />{ideas.copy.before}<i className="hot" />{ideas.copy.now}</span></figcaption>
            {rewrites.map((row) => (
              <div key={row.model} className="pair">
                <b>{row.model.replace(" (Swift)", "")}</b>
                {[row.before, row.now].map((value, i) => (
                  <span key={i}><i className={i ? "hot" : ""} style={{ width: `${(value / most) * 88}%` }} />{value.toLocaleString(locale)}</span>
                ))}
              </div>
            ))}
          </figure>
        </div>
        <div>
          {ideas.items.map((item) => <div key={item.title}><h3>{item.title}</h3><p>{item.body}</p></div>)}
          <Out href={repoFile("docs/HOW-IT-WORKS.md")}>{ideas.more}</Out>
        </div>
      </div>
    </section>
  );
}

export const Project = ({ copy }: Props) => (
  <section className="wrap project">
    <p className="claim">{copy.project.text.map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part))}</p>
    <p>{copy.project.note}</p>
    <Out href={`${REPO_URL}/tree/main/examples/coffee-api`}>{copy.project.link}</Out>
  </section>
);

export function Models({ copy }: Props) {
  const { models: text, locale } = copy;
  const most = Math.max(...models.map((m) => m.size));
  return (
    <section id="models" className="wrap">
      <h2>{text.title}</h2>
      <p className="lead">{text.lead}</p>
      <ul className="models">
        {models.map((m) => (
          <li key={m.id}>
            <div className="slab"><i style={{ height: `${(m.size / most) * 100}%` }}><b>{text.size(m.size)}</b></i></div>
            <h3>{m.name}</h3>
            <p>{text.picks[m.id]}</p>
            <p><b>{m.clients}</b> {text.clients}<br /><b>{m.context.toLocaleString(locale)}</b> {text.context}</p>
            <Out href={m.id === "nano" ? repoFile("docs/HOW-IT-WORKS.md#the-mistral-5-nano-file") : m.href}>{m.id === "nano" ? text.convert : text.source}</Out>
          </li>
        ))}
      </ul>
    </section>
  );
}

export const Limits = ({ copy }: Props) => (
  <section id="limits" className="wrap limits">
    <h2>{copy.limits.title}</h2>
    <div>
      {copy.limits.items.map((item) => <div key={item.title}><h3>{item.title}</h3><p>{item.body}</p></div>)}
      <Out href={repoFile("docs/LIMITS.md")}>{copy.limits.more}</Out>
    </div>
  </section>
);

export const Start = ({ copy }: Props) => (
  <section id="start" className="ink band">
    <div className="wrap">
      <Stagger lines={copy.start.title} />
      <div className="start">
        <div><p>{copy.start.need}</p><Out href={repoFile(copy.locale === "fr" ? "README.fr.md#démarrage-rapide" : "README.md#quickstart")}>{copy.start.guide}</Out></div>
        <Code label={copy.start.commands} text={INSTALL_COMMANDS} copy={copy} />
      </div>
    </div>
  </section>
);
