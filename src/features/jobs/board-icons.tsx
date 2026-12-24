import { createElement } from "react";
import type { LucideIcon, LucideProps } from "lucide-react";
import {
  Archive,
  BadgeCheck,
  Bookmark,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  CircleX,
  Clock,
  Globe,
  Inbox,
  Layers,
  Linkedin,
  ListPlus,
  Mail,
  MessagesSquare,
  PencilLine,
  Rocket,
  Search,
  Send,
  Sprout,
  Star,
  Target,
  UserPlus,
} from "lucide-react";

import { getAccentColor } from "@/lib/accent-colors";
import { cn } from "@/lib/utils";

export const boardIconOptions = [
  { value: "archive", label: "Archive", icon: Archive },
  { value: "badge-check", label: "Badge check", icon: BadgeCheck },
  { value: "bookmark", label: "Bookmark", icon: Bookmark },
  { value: "briefcase", label: "Briefcase", icon: BriefcaseBusiness },
  { value: "calendar-days", label: "Calendar", icon: CalendarDays },
  { value: "check-circle", label: "Check circle", icon: CheckCircle2 },
  { value: "circle-help", label: "Question", icon: CircleHelp },
  { value: "circle-x", label: "Circle X", icon: CircleX },
  { value: "clock", label: "Clock", icon: Clock },
  { value: "globe", label: "Globe", icon: Globe },
  { value: "inbox", label: "Inbox", icon: Inbox },
  { value: "layers", label: "Layers", icon: Layers },
  { value: "linkedin", label: "LinkedIn", icon: Linkedin },
  { value: "list-plus", label: "List plus", icon: ListPlus },
  { value: "mail", label: "Mail", icon: Mail },
  { value: "messages", label: "Messages", icon: MessagesSquare },
  { value: "pencil-line", label: "Pencil", icon: PencilLine },
  { value: "rocket", label: "Rocket", icon: Rocket },
  { value: "search", label: "Search", icon: Search },
  { value: "send", label: "Send", icon: Send },
  { value: "sprout", label: "Sprout", icon: Sprout },
  { value: "star", label: "Star", icon: Star },
  { value: "target", label: "Target", icon: Target },
  { value: "user-plus", label: "User plus", icon: UserPlus },
] satisfies Array<{ value: string; label: string; icon: LucideIcon }>;

const iconsByValue = new Map<string, LucideIcon>(
  boardIconOptions.map(({ icon, value }) => [value, icon]),
);

/** The icon saved on a board, column, or source. */
export function BoardIcon({ name, ...props }: LucideProps & { name?: string }) {
  return createElement(iconsByValue.get(name ?? "") ?? BriefcaseBusiness, props);
}

/** A two-tone board or column icon in a square, all in shades of its accent color. */
export function BoardIconTile({
  className,
  color,
  icon,
}: {
  /** Sizes the square, and the icon through [&_svg]. */
  className: string;
  color?: string;
  icon?: string;
}) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-md border",
        (getAccentColor(color) ?? getAccentColor("violet"))?.tint,
        className,
      )}
    >
      <BoardIcon fill="currentColor" fillOpacity={0.25} name={icon} />
    </span>
  );
}
