import { useEffect, useState } from 'preact/hooks';
import { loadCatPool, onCatPoolChange, pickCatGif, type CatGif } from '../lib/cats';

/** Returns a cat GIF, preferring the cached Giphy pool and falling back to local copies. */
export function useCatGif(seed?: string): CatGif {
  const [gif, setGif] = useState(() => pickCatGif(seed));
  useEffect(() => {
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
  }, [seed]);
  return gif;
}
