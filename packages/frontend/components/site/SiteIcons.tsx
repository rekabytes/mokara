const PATHS = {
  tick: "m5 12.5 4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  menu: "M4 8h16M4 16h16",
  folder: "M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9H3Z",
  back: "M19 12H5m6-6-6 6 6 6",
  user: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6",
  tasks: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m5.5.5 2.5 2.5 4.5-5.5",
  analytics: "M4 19V5M4 19h16M8 15l3-4 3 2 4-6",
  uat: "M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM3 8h18m-12 5 2 2 4-4",
  team: "M5.8 8a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0M3.5 19c.6-3 2.8-4.6 5.5-4.6s4.9 1.6 5.5 4.6M16 14.5c2.4.2 4.1 1.7 4.6 4",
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
