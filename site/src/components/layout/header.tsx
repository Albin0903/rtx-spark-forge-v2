import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { REPO_URL } from "@/config";
import type { Copy } from "@/content/types";
import { Logo } from "./logo";

export type Language = Copy["locale"];
export type Theme = "dark" | "light";

interface Props {
  copy: Copy;
  onLanguage: (language: Language) => void;
  theme: Theme;
  onTheme: (theme: Theme) => void;
}

const SECTIONS = ["why", "bench", "how", "limits", "models", "start"] as const;

export function Header({ copy, onLanguage, theme, onTheme }: Props) {
  const themeLabel = theme === "dark" ? copy.controls.toLight : copy.controls.toDark;

  return (
    <header className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:px-6">
        <a href="#top" className="flex items-center gap-2 font-semibold whitespace-nowrap">
          <Logo className="h-5 w-auto" />
          <span>
            <span className="max-[419px]:sr-only">RTX </span>Spark Forge
          </span>
        </a>
        <nav aria-label={copy.nav.label} className="ml-6 hidden gap-4 lg:flex">
          {SECTIONS.map((id) => (
            <a key={id} href={`#${id}`} className="caption-mono text-muted-foreground hover:text-foreground">
              {copy.nav[id]}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <div role="group" aria-label={copy.controls.language} className="flex">
            {(["en", "fr"] as const).map((language) => (
              <Button
                key={language}
                size="sm"
                variant={copy.locale === language ? "secondary" : "ghost"}
                aria-pressed={copy.locale === language}
                lang={language}
                className="font-mono"
                onClick={() => onLanguage(language)}
              >
                {language.toUpperCase()}
              </Button>
            ))}
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={themeLabel}
            title={themeLabel}
            onClick={() => onTheme(theme === "dark" ? "light" : "dark")}
          >
            {theme === "dark" ? <Sun aria-hidden="true" /> : <Moon aria-hidden="true" />}
          </Button>
          <Button asChild variant="outline" size="sm">
            <a href={REPO_URL}>GitHub</a>
          </Button>
        </div>
      </div>
    </header>
  );
}
