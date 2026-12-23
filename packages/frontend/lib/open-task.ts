import { atom } from "jotai";

/** A task another page asked Tasks to open. Tasks reads it once, then clears it. */
export const openTaskAtom = atom<string | null>(null);
