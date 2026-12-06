import { useEffect, useRef } from 'react';

const FOCUSABLE = 'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),a[href],[tabindex]:not([tabindex="-1"])';

export function useFocusTrap(containerRef, active, onEscape) {
  const openerRef = useRef(null);

  useEffect(() => {
    if (!active) return undefined;
    openerRef.current = document.activeElement;
    const box = containerRef.current;
    if (box) {
      const target = box.querySelector('[autofocus],input,textarea,select,button.pri,button') || box;
      if (target && typeof target.focus === 'function') {
        requestAnimationFrame(() => target.focus({ preventScroll: true }));
      }
    }

    const onKeyDown = e => {
      if (e.key === 'Escape' && onEscape) {
        e.stopPropagation();
        onEscape();
        return;
      }
      if (e.key !== 'Tab' || !box) return;
      const list = [...box.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      } else if (!box.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const opener = openerRef.current;
      openerRef.current = null;
      if (opener && opener.isConnected && opener !== document.body && typeof opener.focus === 'function') {
        try { opener.focus({ preventScroll: true }); } catch (_) {}
      }
    };
  }, [active, containerRef, onEscape]);
}
