"use client";

import { useRef, useState } from "react";

export function AgentPrompt({ prompt }: { prompt: string }) {
  const text = useRef<HTMLElement>(null);
  const [label, setLabel] = useState("Copy");

  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setLabel("Copied");
    } catch {
      // Clipboard access can be refused; leave the text selected to copy by hand.
      if (text.current) window.getSelection()?.selectAllChildren(text.current);
      setLabel("Selected");
    }
    setTimeout(() => setLabel("Copy"), 1800);
  }

  return (
    <div>
      <code ref={text}>{prompt}</code>
      <button type="button" className="site-btn" onClick={copy} aria-live="polite">
        {label}
      </button>
    </div>
  );
}
