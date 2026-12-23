import { cn } from "@/lib/cn";

// A person's initial on a color picked from the name shown beside it. Every
// response has that name, though not every one has the username.

const AVATAR_COLORS = [
  "bg-indigo-100 text-indigo-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
  "bg-rose-100 text-rose-700",
  "bg-sky-100 text-sky-700",
  "bg-violet-100 text-violet-700",
];

function avatarClass(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function Avatar({ name, size }: { name: string; size?: "large" | "hero" }) {
  return (
    <span
      className={cn("app-avatar", size && `is-${size}`, avatarClass(name.trim()))}
      aria-hidden="true"
    >
      {name.trim().slice(0, 1).toUpperCase() || "?"}
    </span>
  );
}
