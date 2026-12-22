export interface Titled {
  title: string;
  body: string;
}

export interface Copy {
  locale: "en" | "fr";
  skip: string;
  nav: { label: string; why: string; bench: string; how: string; limits: string; models: string; start: string };
  controls: { language: string; toLight: string; toDark: string; copy: string; copied: string; copyFailed: string };
  hero: {
    caption: string;
    title: string;
    lead: string;
    commands: string;
    requirements: string;
    seeBench: string;
    figures: string;
    before: string;
  };
  why: { caption: string; title: string; walls: Titled[] };
  bench: {
    caption: string;
    title: string;
    lead: (date: string) => string;
    taskLabel: string;
    viewLabel: string;
    chartView: string;
    tableView: string;
    before: string;
    after: string;
    model: string;
    change: string;
    higher: string;
    lower: string;
    hint: string;
    note: string;
    /** Translations of the titles found in results.json; an unknown title is shown as written. */
    titles: Record<string, string>;
  };
  how: {
    caption: string;
    title: string;
    lead: string;
    diagram: {
      label: string;
      agents: string;
      api: string;
      server: string;
      read: string;
      readBy: string;
      write: string;
      writeBy: string;
      memory: string;
      memoryBy: string;
    };
    writingTitle: string;
    writing: Titled[];
    readingTitle: string;
    reading: Titled[];
    fewer: Titled;
    triedTitle: string;
    idea: string;
    result: string;
    tried: [string, string][];
  };
  limits: {
    caption: string;
    title: string;
    lead: string;
    checksTitle: string;
    check: string;
    outcome: string;
    checks: [string, string, string][];
    groups: { title: string; items: string[] }[];
    evidenceTitle: string;
    evidence: Titled[];
    machine: string;
    full: string;
  };
  models: {
    caption: string;
    title: string;
    profile: string;
    file: string;
    size: string;
    clients: string;
    context: string;
    limitsNote: string;
    source: string;
    items: { name: string; pick: string; size: string; clients: number; context: number; profile: string; file: string; href: string; from: string }[];
  };
  start: {
    caption: string;
    title: string;
    need: string;
    answers: (url: string) => string;
    nanoFile: string;
    nanoLink: string;
    measure: string;
    measureNote: string;
    measureCommands: string;
  };
  agents: {
    caption: string;
    title: string;
    lead: string;
    client: string;
    setting: string;
    openai: string;
    openaiSetting: string;
    claudeSetting: string;
    alias: string;
  };
  credits: {
    caption: string;
    title: string;
    basalt: string;
    oxil: string;
    notices: string;
    licence: string;
  };
}
