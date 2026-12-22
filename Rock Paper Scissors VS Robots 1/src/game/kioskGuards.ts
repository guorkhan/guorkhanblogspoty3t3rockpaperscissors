/**
 * Global Smartboard & Classroom Kiosk Protection Module
 *
 * Mounted once at root app mount so protection stays active across EVERY screen
 * (Home, Gameplay, RPS Modal, Let's Learn, Grammar Studio, Adventure Map, and Card Editor).
 *
 * Input Whitelist: Explicitly allows normal typing, text selection, cursor movement,
 * and copy/paste inside <input>, <textarea>, <select>, and contentEditable elements
 * so the Card Editor remains 100% usable.
 */

export interface PointerLikeEvent {
  pointerType?: string;
  button?: number;
}

export interface KeyLikeEvent {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

/**
 * Returns true if the event came from touch/pen OR a primary (left) mouse button.
 * Mouse right-click (button 2) and middle-click (button 1) are ignored.
 */
export function isPrimaryPointerEvent(e: PointerLikeEvent): boolean {
  if (e.pointerType === 'mouse' && e.button !== 0) {
    return false;
  }
  return true;
}

/**
 * Checks whether an event target is an editable form element or inside a contentEditable region.
 */
export function isEditableElement(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;

  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };

  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (el.isContentEditable === true) {
    return true;
  }
  if (typeof el.getAttribute === 'function') {
    const ce = el.getAttribute('contenteditable');
    if (ce !== null && ce.toLowerCase() !== 'false') {
      return true;
    }
  }
  if (typeof el.closest === 'function') {
    try {
      if (el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) {
        return true;
      }
    } catch {
      // Ignore malformed selector environments
    }
  }
  return false;
}

/**
 * Pure predicate determining whether a keydown event should be blocked in classroom kiosk mode.
 * Blocks DevTools, View Source, Save, Print, and browser zoom shortcuts while preserving
 * normal typing, cursor movement, select-all, and copy/paste inside editable inputs.
 */
export function shouldBlockKioskKeydown(e: KeyLikeEvent, isEditable: boolean): boolean {
  const key = e.key || '';
  const lower = key.toLowerCase();
  const hasMod = Boolean(e.ctrlKey || e.metaKey);
  const hasShift = Boolean(e.shiftKey);

  // F12 DevTools
  if (key === 'F12') return true;

  if (hasMod) {
    // Browser zoom shortcuts: Ctrl/Cmd + (+, =, -, _, 0)
    if (key === '+' || key === '=' || key === '-' || key === '_' || key === '0') {
      return true;
    }

    // DevTools shortcuts: Ctrl/Cmd + Shift + I / J / C / K
    if (hasShift && (lower === 'i' || lower === 'j' || lower === 'c' || lower === 'k')) {
      return true;
    }

    // View Source (Ctrl/Cmd + U), Save Page (Ctrl/Cmd + S), Print (Ctrl/Cmd + P)
    if (lower === 'u' || lower === 's' || lower === 'p') {
      return true;
    }

    // Outside editable fields, block Ctrl/Cmd + A (accidental page-wide select-all on smartboards)
    if (!isEditable && lower === 'a') {
      return true;
    }
  }

  return false;
}

/**
 * Installs global kiosk & smartboard guards on window/document.
 * Returns a cleanup function that removes every listener cleanly.
 */
export function installKioskGuards(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => undefined;
  }

  const onContextMenu = (e: Event) => {
    e.preventDefault();
  };

  const onAuxClick = (e: MouseEvent) => {
    if (e.button !== 0) {
      e.preventDefault();
    }
  };

  const onDragStart = (e: Event) => {
    if (isEditableElement(e.target)) return;
    e.preventDefault();
  };

  const onSelectStart = (e: Event) => {
    if (isEditableElement(e.target)) return;
    e.preventDefault();
  };

  const onDblClick = (e: MouseEvent) => {
    if (isEditableElement(e.target)) return;
    e.preventDefault();
  };

  const onGesture = (e: Event) => {
    e.preventDefault();
  };

  const onWheel = (e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
    }
  };

  // Block two-finger pinch-to-zoom / multi-touch browser zoom while preserving single-finger scrolling
  const onTouchMove = (e: TouchEvent) => {
    if (e.touches.length > 1) {
      e.preventDefault();
    }
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const editable = isEditableElement(e.target);
    if (shouldBlockKioskKeydown(e, editable)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  window.addEventListener('contextmenu', onContextMenu, { passive: false });
  window.addEventListener('auxclick', onAuxClick, { passive: false });
  window.addEventListener('dragstart', onDragStart, { passive: false });
  document.addEventListener('selectstart', onSelectStart, { passive: false });
  document.addEventListener('dblclick', onDblClick, { passive: false });
  window.addEventListener('gesturestart', onGesture, { passive: false });
  window.addEventListener('gesturechange', onGesture, { passive: false });
  window.addEventListener('gestureend', onGesture, { passive: false });
  window.addEventListener('wheel', onWheel, { passive: false });
  document.addEventListener('touchmove', onTouchMove, { passive: false });
  window.addEventListener('keydown', onKeyDown, { capture: true });

  return () => {
    window.removeEventListener('contextmenu', onContextMenu);
    window.removeEventListener('auxclick', onAuxClick);
    window.removeEventListener('dragstart', onDragStart);
    document.removeEventListener('selectstart', onSelectStart);
    document.removeEventListener('dblclick', onDblClick);
    window.removeEventListener('gesturestart', onGesture);
    window.removeEventListener('gesturechange', onGesture);
    window.removeEventListener('gestureend', onGesture);
    window.removeEventListener('wheel', onWheel);
    document.removeEventListener('touchmove', onTouchMove);
    window.removeEventListener('keydown', onKeyDown, { capture: true });
  };
}
