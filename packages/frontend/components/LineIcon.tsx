// Single-path line icons shared by the signed-in pages, the property menu and the
// customers' ticket pages
// (viewBox "0 0 24 24", stroke="currentColor", aria-hidden: the house icon rule).
// Shapes only one route draws, such as the task status circle, stay in that
// route's own icons file.

const LINES = {
  chevron: "m6 9 6 6 6-6",
  back: "m15 6-6 6 6 6",
  forward: "m9 6 6 6-6 6",
  tick: "m5 12.5 4.5 4.5L19 7.5",
  plus: "M12 5v14M5 12h14",
  close: "m6 6 12 12M18 6 6 18",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  calendar:
    "M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5v10a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5zM4 10h16M8 3v4M16 3v4",
  flag: "M6 21V4h11l-2 4 2 4H6",
  trash: "M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13",
  person: "M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6",
  folder: "M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9H3Z",
  target: "M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M8.8 12a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0",
  paperclip:
    "m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.4-8.4a3.4 3.4 0 0 1 4.8 4.8l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6",
  search: "M4.5 11a6.5 6.5 0 1 0 13 0 6.5 6.5 0 1 0-13 0M16 16l4 4",
  upload: "M12 16V4M7.5 8.5 12 4l4.5 4.5M4 15v4.5h16V15",
  download: "M12 4v11m-4.5-4.5L12 15l4.5-4.5M5 19.5h14",
  pencil: "m4 20 1-4.5L16 4.5 19.5 8 8.5 19z",
  restore: "M8 5 4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3",
  "folder-new": "M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9H3ZM12 11v5M9.5 13.5h5",
  "folder-move": "M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9H3ZM9 13.5h6m-2.5-2.5 2.5 2.5-2.5 2.5",
  list: "M4 6h16M4 12h16M4 18h16",
  copy: "M8.5 11A2.5 2.5 0 0 1 11 8.5h6a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 8.5 17zM15.5 5.5V5A1.5 1.5 0 0 0 14 3.5H6A2.5 2.5 0 0 0 3.5 6v8A1.5 1.5 0 0 0 5 15.5h.5",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1",
  external:
    "M14 5h5v5M19 5l-8 8M10 6H6.5A1.5 1.5 0 0 0 5 7.5v10A1.5 1.5 0 0 0 6.5 19h10a1.5 1.5 0 0 0 1.5-1.5V14",
  pause: "M9 6v12M15 6v12",
  play: "M8 5.5v13l10-6.5z",
  task: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M8.5 12.5l2.5 2.5 5-5.5",
  mail: "M3.5 8A2.5 2.5 0 0 1 6 5.5h12A2.5 2.5 0 0 1 20.5 8v8a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.5 16zM4.5 7.5 12 13l7.5-5.5",
  chat: "M5 5.5h14A1.5 1.5 0 0 1 20.5 7v8.5A1.5 1.5 0 0 1 19 17h-6.5L8 20.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM9.2 12a2.8 2.8 0 1 0 5.6 0 2.8 2.8 0 1 0-5.6 0",
  lock: "M5.5 12.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2zM8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5",
  file: "M7 3.5h6.5L18 8v12.5H7zM13.5 3.5V8H18",
  bug: "M8.5 8.5a3.5 3.5 0 0 1 7 0M7.5 11A2.5 2.5 0 0 1 10 8.5h4a2.5 2.5 0 0 1 2.5 2.5v4a4.5 4.5 0 0 1-9 0zM12 12v7.5M7.5 13H4M20 13h-3.5M7.5 9.5 5 7.5M16.5 9.5l2.5-2M8 17l-2.5 2M16 17l2.5 2",
  idea: "M9.5 17.5h5M10.5 20.5h3M12 3.5a6 6 0 0 0-3.5 10.9c.7.5 1 1.2 1 2v1.1h5v-1.1c0-.8.3-1.5 1-2A6 6 0 0 0 12 3.5z",
  receipt: "M6 3.5h12v17l-2.4-1.5-2.4 1.5-1.2-.8-1.2.8-2.4-1.5L6 20.5zM9.5 8.5h5M9.5 12.5h5",
  grid: "M4 5.5A1.5 1.5 0 0 1 5.5 4H9a1.5 1.5 0 0 1 1.5 1.5V9A1.5 1.5 0 0 1 9 10.5H5.5A1.5 1.5 0 0 1 4 9zM13.5 5.5A1.5 1.5 0 0 1 15 4h3.5A1.5 1.5 0 0 1 20 5.5V9a1.5 1.5 0 0 1-1.5 1.5H15A1.5 1.5 0 0 1 13.5 9zM4 15a1.5 1.5 0 0 1 1.5-1.5H9a1.5 1.5 0 0 1 1.5 1.5v3.5A1.5 1.5 0 0 1 9 20H5.5A1.5 1.5 0 0 1 4 18.5zM13.5 15a1.5 1.5 0 0 1 1.5-1.5h3.5A1.5 1.5 0 0 1 20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15a1.5 1.5 0 0 1-1.5-1.5z",
  bars: "M6 19v-7M12 19V6M18 19v-9",
  next: "M5 12h13M13 7l5 5-5 5",
  start: "M5 5v14M9.5 12H20M15.5 7.5 20 12l-4.5 4.5",
  archive: "M4 5h16v4H4zM6 9v10h12V9M10 13h4",
  expand: "M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7",
  picture:
    "M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v11a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5zM8 9.5h.01M4.5 17l5-5 3.5 3.5L15.5 13l4.5 4",
  leave: "M10 4.5H6A1.5 1.5 0 0 0 4.5 6v12A1.5 1.5 0 0 0 6 19.5h4M15 8l4 4-4 4M19 12H9.5",
  refresh:
    "M19.5 11A7.5 7.5 0 0 0 6 7.5L4.5 9M4.5 4.5V9H9M4.5 13A7.5 7.5 0 0 0 18 16.5l1.5-1.5M19.5 19.5V15H15",
  agent:
    "M7 7.5h10a3 3 0 0 1 3 3V17a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-6.5a3 3 0 0 1 3-3zM12 3.5v4M9 13v.01M15 13v.01M9.5 16.5h5",
  bang: "M12 6v7M12 17.5v.01",
} as const;

export function LineIcon({
  name,
  size = 16,
  weight = 1.8,
}: {
  name: keyof typeof LINES;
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
      className="shrink-0"
    >
      <path d={LINES[name]} />
    </svg>
  );
}
