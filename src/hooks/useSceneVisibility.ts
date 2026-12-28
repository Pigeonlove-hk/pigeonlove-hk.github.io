import { useEffect, useRef, useState } from 'react';

/**
 * GPU memory culling hook:
 * Tracks whether a scene is near or inside the viewport so offscreen scenes apply
 * `visibility: hidden` and release `will-change`, keeping <= 6 high-res textures active in GPU memory.
 */
export function useSceneVisibility<T extends HTMLElement>(
  forceVisible = false,
  rootMargin = '4% 0px 4% 0px',
  initialVisible = false
) {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(forceVisible || initialVisible);

  useEffect(() => {
    if (forceVisible) {
      setVisible(true);
      return;
    }
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setVisible(entry.isIntersecting);
        }
      },
      { rootMargin, threshold: 0.01 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [forceVisible, rootMargin]);

  return { ref, visible };
}
