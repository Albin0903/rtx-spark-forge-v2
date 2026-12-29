import { Moon, Sun } from "lucide-preact";
import { flushSync } from "preact/compat";
import { useLayoutEffect } from "preact/hooks";
import { REPO_URL, repoFile } from "./config";
import { en } from "./content/en";
import { fr } from "./content/fr";
import { usePreference } from "./hooks";
import { Out } from "./parts";
import { Bench } from "./sections/bench";
import { Hero } from "./sections/hero";
import { Agents, Ideas, Limits, Models, Project, Start } from "./sections/rest";

export function App() {
  const [language, setLanguage] = usePreference("forge-language", ["en", "fr"], () => (navigator.language.startsWith("fr") ? "fr" : "en"));
  const [theme, setTheme] = usePreference("forge-theme", ["light", "dark"], () => "light");
  const copy = language === "fr" ? fr : en;
  const nextLanguage = language === "fr" ? "en" : "fr";
  const nextTheme = theme === "dark" ? "light" : "dark";

  // The new theme sweeps across the page where the browser can, and just appears elsewhere.
  const switchTheme = () => {
    const apply = () => flushSync(() => setTheme(nextTheme));
    if (document.startViewTransition) document.startViewTransition(apply);
    else apply();
  };

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.title = copy.title;
    document.querySelector('meta[name="description"]')!.setAttribute("content", copy.description);
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [language, theme, copy]);

  return (
    <>
      <a className="skip" href="#main">{copy.skip}</a>
      <header className="wrap">
        <a className="brand" href="#"><img src="./favicon.svg" alt="" />Forge</a>
        <nav aria-label={copy.nav.label}>
          {(["bench", "ideas", "models", "limits", "start"] as const).map((id) => <a key={id} href={`#${id}`}>{copy.nav[id]}</a>)}
        </nav>
        <button lang={nextLanguage} onClick={() => setLanguage(nextLanguage)}>{copy.controls.other}</button>
        <button aria-label={copy.controls[nextTheme]} title={copy.controls[nextTheme]} onClick={switchTheme}>{theme === "dark" ? <Sun /> : <Moon />}</button>
        <a href={REPO_URL}>GitHub</a>
      </header>
      <main id="main" tabIndex={-1}>
        <Hero copy={copy} />
        <Agents copy={copy} />
        <Bench copy={copy} />
        <Ideas copy={copy} />
        <Project copy={copy} />
        <Models copy={copy} />
        <Limits copy={copy} />
        <Start copy={copy} />
      </main>
      <footer className="ink">
        <div className="wrap">
          <p>{copy.footer.engine}</p>
          <p>{copy.footer.licence}</p>
          <p><Out href="https://github.com/jesdga95/basalt">Basalt</Out><Out href={repoFile("THIRD_PARTY_NOTICES.md")}>{copy.footer.notices}</Out></p>
        </div>
      </footer>
    </>
  );
}
