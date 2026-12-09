import { useEffect } from 'react';

// Calls onEscape when the Escape key is pressed (used to close modals).
export default function useEscape(onEscape) {
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onEscape();
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onEscape]);
}
