import { useRef, useState } from "react";
import { flushSync } from "react-dom";

/** Login and signup open on the sign-in methods; username is a second step in the same card. */
export function useUsernameStep() {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  return {
    open,
    opener,
    show: () => setOpen(true),
    hide: () => {
      // The button is hidden until the methods are back on screen, and hidden buttons can't take focus.
      flushSync(() => setOpen(false));
      opener.current?.focus();
    },
  };
}
