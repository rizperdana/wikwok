import { useEffect, useRef, useState } from 'preact/hooks';
import { MONETIZATION } from '../config/monetization';

/** Load a third-party script once, lazily, when the slot scrolls into view. */
function loadScriptOnce(id: string, src: string): void {
  if (document.getElementById(id)) return;
  const script = document.createElement('script');
  script.id = id;
  script.async = true;
  script.src = src;
  script.crossOrigin = 'anonymous';
  document.head.appendChild(script);
}

interface AdSlotProps {
  kind: 'support' | 'feed';
}

/**
 * Renders nothing unless a network is configured in src/config/monetization.ts.
 * Scripts are injected only when the slot enters the viewport (never for the first cards).
 */
export function AdSlot({ kind }: AdSlotProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState<'adsterra' | 'monetag' | 'adsense' | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '300px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!visible) return;
    const { adsterra, monetag, adsense } = MONETIZATION;
    const isAdsenseHost =
      adsense.client.length > 0 && typeof location !== 'undefined' && location.hostname === adsense.domain;

    if (isAdsenseHost) {
      setActive('adsense');
      const client = adsense.client.startsWith('ca-') ? adsense.client : `ca-${adsense.client}`;
      loadScriptOnce('wikwok-adsense', `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}`);
      if (adsense.slot) {
        try {
          const w = window as unknown as { adsbygoogle?: unknown[] };
          w.adsbygoogle = w.adsbygoogle || [];
          w.adsbygoogle.push({});
        } catch {
          // ad blocker or script not loaded yet
        }
      }
      return;
    }
    if (adsterra.scriptUrl.length > 0) {
      setActive('adsterra');
      loadScriptOnce('wikwok-adsterra', adsterra.scriptUrl);
      return;
    }
    if (monetag.tagUrl.length > 0) {
      setActive('monetag');
      loadScriptOnce('wikwok-monetag', monetag.tagUrl);
    }
  }, [visible]);

  const configured =
    MONETIZATION.adsterra.scriptUrl.length > 0 ||
    MONETIZATION.monetag.tagUrl.length > 0 ||
    (MONETIZATION.adsense.client.length > 0 &&
      typeof location !== 'undefined' &&
      location.hostname === MONETIZATION.adsense.domain);

  if (!configured) return null;

  return (
    <div ref={ref} class="w-full my-3" data-ad-slot={kind}>
      {active === 'adsense' && MONETIZATION.adsense.slot && (
        <ins
          class="adsbygoogle"
          style="display:block"
          data-ad-client={MONETIZATION.adsense.client}
          data-ad-slot={MONETIZATION.adsense.slot}
          data-ad-format="auto"
          data-full-width-responsive="true"
        />
      )}
      {active !== null && active !== 'adsense' && (
        <div class="min-h-[64px] rounded-xl border border-white/10 bg-white/5 text-[10px] uppercase tracking-widest text-white/30 grid place-items-center">
          Sponsored
        </div>
      )}
    </div>
  );
}
