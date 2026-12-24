"use client";

import { useSyncExternalStore } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";

import { Button } from "@/components/ui/button";

const subscribeToNothing = () => () => undefined;

export function ThemeToggle() {
  // The server can't know the saved theme, so the icon waits for the browser.
  const mounted = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const { setTheme, theme } = useTheme();

  const nextTheme =
    theme === "light" ? "dark" : theme === "dark" ? "system" : "light";
  const label = `Switch to ${nextTheme} theme`;

  return (
    <Button
      aria-label={label}
      className="shrink-0 [&_svg]:size-5 [&_svg]:fill-current [&_svg]:[fill-opacity:0.25]"
      onClick={() => setTheme(nextTheme)}
      size="icon"
      title={label}
      variant="outline"
    >
      {mounted && theme === "light" ? <Sun /> : null}
      {mounted && theme === "dark" ? <Moon /> : null}
      {!mounted || theme === "system" ? <Monitor /> : null}
    </Button>
  );
}
