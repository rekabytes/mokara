// Pictures of what a row is: a two-tone folder, a small PDF page, and an image
// frame for the images that are not shown as a thumbnail.

export function FolderMark() {
  return (
    <svg viewBox="0 0 34 34" aria-hidden="true" className="folder-mark">
      <path
        d="M4 9.5A3.5 3.5 0 0 1 7.5 6h6.2c1 0 1.9.4 2.5 1.2L18 9.5h8.5A3.5 3.5 0 0 1 30 13v3H4z"
        fill="currentColor"
      />
      <path
        className="front"
        d="M4 14.5a2.5 2.5 0 0 1 2.5-2.5h21a2.5 2.5 0 0 1 2.5 2.5v10a3.5 3.5 0 0 1-3.5 3.5h-19A3.5 3.5 0 0 1 4 24.5z"
      />
    </svg>
  );
}

export function PdfMark() {
  return <i className="pdf-mark" aria-hidden="true" />;
}

export function ImageMark() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
      <circle cx="9" cy="9" r="1.6" />
      <path d="m4 17 4.5-4.5 3.5 3.5 3.5-5 5 6" />
    </svg>
  );
}

/** A PDF in the grid and the file panel: a page with lines on it. */
export function PageArt() {
  return (
    <span className="page-art" aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}
