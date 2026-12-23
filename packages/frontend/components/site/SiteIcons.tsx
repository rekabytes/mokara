const PATHS = {
  tick: "m5 12.5 4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  menu: "M4 8h16M4 16h16",
  folder: "M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9H3Z",
  back: "M19 12H5m6-6-6 6 6 6",
  user: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6",
  tasks: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m5.5.5 2.5 2.5 4.5-5.5",
  analytics: "M4 19V5M4 19h16M8 15l3-4 3 2 4-6",
  uat: "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 8h18m-12 5 2 2 4-4M8 21h8",
  team: "M5.8 8a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M14.2 9.2a2.6 2.6 0 1 0 5.2 0 2.6 2.6 0 1 0-5.2 0M16 14.5c2.4.2 4.1 1.7 4.6 4",
  support: "M4 5h16v5a2 2 0 0 0 0 4v5H4v-5a2 2 0 0 0 0-4V5ZM9 9h6M9 13h4",
  down: "m6 9 6 6 6-6",
  bell: "M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7m4 10a2 2 0 0 0 4 0",
  calendar:
    "M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM4 10h16M8 3v4m8-4v4",
  search: "M5 11a6 6 0 1 0 12 0 6 6 0 1 0-12 0M20 20l-4.5-4.5",
  upload: "M12 16V5m-4 4 4-4 4 4M5 19h14",
} as const;

export function SiteIcon({
  name,
  size = 18,
  weight = 1.8,
}: {
  name: keyof typeof PATHS;
  size?: number;
  weight?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
