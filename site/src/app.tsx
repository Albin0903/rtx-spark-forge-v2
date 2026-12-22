import { useEffect } from "react";
import { Header, type Language, type Theme } from "@/components/layout/header";
import { Agents } from "@/components/sections/agents";
import { Benchmarks } from "@/components/sections/benchmarks";
import { Credits } from "@/components/sections/credits";
import { Hero } from "@/components/sections/hero";
import { HowItWorks } from "@/components/sections/how-it-works";
import { Limits } from "@/components/sections/limits";
import { Models } from "@/components/sections/models";
import { Quickstart } from "@/components/sections/quickstart";
import { Why } from "@/components/sections/why";
import { en } from "@/content/en";
import { fr } from "@/content/fr";
import { usePreference } from "@/hooks/use-preference";

const CONTENT = { en, fr };

export function App() {
  const [language, setLanguage] = usePreference<Language>("forge-language", ["en", "fr"], () =>
    navigator.language.toLowerCase().startsWith("fr") ? "fr" : "en",
  );
  // index.html applies a stored light theme before the first paint.
  const [theme, setTheme] = usePreference<Theme>("forge-theme", ["dark", "light"], () => "dark");
  const copy = CONTENT[language];

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  return (
    <>
      <a href="#main" className="sr-only z-20 bg-primary p-2 text-primary-foreground focus:not-sr-only focus:absolute">
        {copy.skip}
      </a>
      <div id="top" />
      <Header copy={copy} onLanguage={setLanguage} theme={theme} onTheme={setTheme} />
      <main id="main">
        <Hero copy={copy} />
        <Why copy={copy} />
        <Benchmarks copy={copy} />
        <HowItWorks copy={copy} />
        <Limits copy={copy} />
        <Models copy={copy} />
        <Quickstart copy={copy} />
        <Agents copy={copy} />
        <Credits copy={copy} />
      </main>
    </>
  );
}
