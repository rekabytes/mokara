import { readFileSync } from "node:fs";

const manifest: { version: string } = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8")
);
/** The Mokara release this command came with. */
export const VERSION = manifest.version;
