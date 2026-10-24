import { useEffect, useState } from 'preact/hooks';
import { loadCatPool, onCatPoolChange, pickCatGif, type CatGif } from '../lib/cats';

/**
 * Returns a cat GIF, preferring the cached Giphy pool and falling back to local copies.
 * `enabled` gates the hourly Giphy fetch so cards never seen in the viewport cost no quota.
 */
export function useCatGif(seed?: string, enabled = true): CatGif {
  const [gif, setGif] = useState(() => pickCatGif(seed));
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const update = () => {
      if (alive) setGif(pickCatGif(seed));
    };
    const off = onCatPoolChange(update);
    void loadCatPool().then(update);
    return () => {
      alive = false;
      off();
    };
  }, [seed, enabled]);
  return gif;
}
