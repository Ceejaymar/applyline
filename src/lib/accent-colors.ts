export type AccentColor = {
  border: string;
  label: string;
  stroke: string;
  swatch: string;
  tint: string;
};

/** Every class an accent color needs, written out in full so Tailwind can find them. */
const accentColors: Record<string, AccentColor> = {
  slate: {
    border: "border-slate-400/35",
    label: "Slate",
    stroke: "text-slate-400",
    swatch: "bg-slate-400",
    tint: "text-slate-600 dark:text-slate-400 bg-slate-500/10 border-slate-500/15",
  },
  violet: {
    border: "border-violet-500/45",
    label: "Violet",
    stroke: "text-violet-500",
    swatch: "bg-violet-500",
    tint: "text-violet-600 dark:text-violet-400 bg-violet-500/10 border-violet-500/15",
  },
  blue: {
    border: "border-blue-500/45",
    label: "Blue",
    stroke: "text-blue-500",
    swatch: "bg-blue-500",
    tint: "text-blue-600 dark:text-blue-400 bg-blue-500/10 border-blue-500/15",
  },
  teal: {
    border: "border-teal-500/45",
    label: "Teal",
    stroke: "text-teal-500",
    swatch: "bg-teal-500",
    tint: "text-teal-600 dark:text-teal-400 bg-teal-500/10 border-teal-500/15",
  },
  green: {
    border: "border-emerald-500/45",
    label: "Green",
    stroke: "text-emerald-500",
    swatch: "bg-emerald-500",
    tint: "text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 border-emerald-500/15",
  },
  amber: {
    border: "border-amber-500/45",
    label: "Amber",
    stroke: "text-amber-500",
    swatch: "bg-amber-400",
    tint: "text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/15",
  },
  red: {
    border: "border-rose-500/45",
    label: "Red",
    stroke: "text-rose-500",
    swatch: "bg-rose-500",
    tint: "text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/15",
  },
  zinc: {
    border: "border-zinc-400/35",
    label: "Zinc",
    stroke: "text-zinc-400",
    swatch: "bg-zinc-400",
    tint: "text-zinc-600 dark:text-zinc-400 bg-zinc-500/10 border-zinc-500/15",
  },
};

export const accentColorOptions = Object.entries(accentColors).map(([value, color]) => ({
  ...color,
  value,
}));

export function getAccentColor(color?: string): AccentColor | undefined {
  return accentColors[color ?? ""];
}
