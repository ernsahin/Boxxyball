import React from 'react';
export function useResize<T extends HTMLElement>(
  targetRef: React.RefObject<T>,
  callback: (entry: DOMRectReadOnly) => void
) {
  React.useLayoutEffect(() => {
    const element = targetRef.current;
    if (!element) {
      return;
    }
    const resizeObserver = new ResizeObserver((entries) => {
      if (entries[0]) {
        callback(entries[0].contentRect);
      }
    });
    resizeObserver.observe(element);
    return () => {
      resizeObserver.disconnect();
    };
  }, [targetRef, callback]);
}