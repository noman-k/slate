"use client";
/**
 * Peeking at a closed sidebar, as in Notion: point at the "Show sidebar" button and the
 * sidebar floats out over the page; move away and it slides back. Clicking the button (or
 * the sidebar's own "Keep open" button) docks it for good.
 *
 * Only with a mouse on a wide screen: on a phone (or by touch) the sidebar is a drawer
 * opened by tapping. It stays out while it's being used: a menu opened from it, or a page
 * name being typed into it.
 */
import { useCallback, useEffect, useRef, useState } from "react";

/** How long the pointer rests on the button before the sidebar comes out. */
const OPEN_DELAY = 80;
/** How long it may be away (crossing a gap, overshooting) before the sidebar goes back. */
const CLOSE_DELAY = 300;
/** The slide back's length (matches the CSS animation). */
const CLOSE_ANIMATION = 150;

/** "open" while out, "closing" while it slides back. */
export type Peek = "open" | "closing" | null;

/** Something in the sidebar still needs it out: a menu opened from it, or a field in use. */
function inUse() {
  const panel = document.querySelector<HTMLElement>(".sidebar");
  if (!panel) return false;
  if (panel.querySelector('[aria-haspopup][aria-expanded="true"]')) return true;
  const active = document.activeElement;
  return !!active && panel.contains(active) && active.matches("input, textarea, [contenteditable='true']");
}

const canPeek = (event: React.PointerEvent) =>
  event.pointerType === "mouse" && !window.matchMedia("(max-width: 760px)").matches;

export function useSidebarPeek(collapsed: boolean) {
  const [state, setState] = useState<Peek>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Opened for good (by any means: the button, ⌘\): the peek is over.
  if (!collapsed && state) setState(null);
  const peek: Peek = collapsed ? state : null;

  const hide = useCallback(() => {
    clearTimeout(timer.current);
    setState((current) => (current === "open" ? "closing" : current));
    timer.current = setTimeout(() => setState(null), CLOSE_ANIMATION);
  }, []);

  /** Puts it away after a moment, unless the pointer comes back (or it's still in use). */
  const leave = (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    clearTimeout(timer.current);
    if (!state) return;
    const check = () => {
      if (inUse()) timer.current = setTimeout(check, CLOSE_DELAY);
      else hide();
    };
    timer.current = setTimeout(check, CLOSE_DELAY);
  };

  /** Pointing at the "Show sidebar" button. */
  const trigger = {
    onPointerEnter: (event: React.PointerEvent) => {
      if (!collapsed || !canPeek(event)) return;
      clearTimeout(timer.current);
      if (state !== "open") timer.current = setTimeout(() => setState("open"), OPEN_DELAY);
    },
    onPointerLeave: leave,
  };
  /** The sidebar itself, while it's out. */
  const sidebar = {
    onPointerEnter: (event: React.PointerEvent) => {
      if (state === "open" && event.pointerType === "mouse") clearTimeout(timer.current);
    },
    onPointerLeave: leave,
  };

  // Esc puts it away (unless it's closing a menu opened from it).
  useEffect(() => {
    if (peek !== "open") return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !inUse()) hide();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [peek, hide]);

  useEffect(() => () => clearTimeout(timer.current), []);

  /** Docking (or closing) ends the peek at once. */
  const reset = useCallback(() => {
    clearTimeout(timer.current);
    setState(null);
  }, []);

  return { peek, trigger, sidebar, reset };
}
