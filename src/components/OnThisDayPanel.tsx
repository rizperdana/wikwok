import { useEffect, useState } from 'preact/hooks';
import { fetchOnThisDay, type OnThisDayItem } from '../lib/onthisday';
import { Sheet } from './Sheet';
import { CalendarIcon } from './icons';

interface OnThisDayPanelProps {
  lang: string;
  onOpen: (title: string) => void;
  onClose: () => void;
}

const KIND_LABEL: Record<OnThisDayItem['kind'], string> = {
  selected: 'Selected',
  events: 'Events',
  births: 'Births',
  deaths: 'Deaths',
  holidays: 'Holidays',
};

export function OnThisDayPanel({ lang, onOpen, onClose }: OnThisDayPanelProps) {
  const [items, setItems] = useState<OnThisDayItem[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setItems(null);
    fetchOnThisDay(lang).then((list) => {
      if (!cancelled) setItems(list);
    });
    return () => {
      cancelled = true;
    };
  }, [lang]);

  return (
    <Sheet title="On This Day" onClose={onClose}>
      {items === null && (
        <div class="mt-12 flex flex-col items-center gap-2 text-white/60" role="status">
          <span class="h-6 w-6 animate-spin rounded-full border-2 border-white/20 border-t-pink" />
          <p class="text-xs">Loading today in history…</p>
        </div>
      )}
      {items !== null && items.length === 0 && (
        <div class="mt-12 px-8 text-center text-sm text-white/50">
          <CalendarIcon size={30} class="mx-auto mb-3 opacity-50" />
          <p>No events for today in this language. Try another language.</p>
        </div>
      )}
      {items !== null && items.length > 0 && (
        <ol class="px-3 pt-3">
          {items.map((item, i) => (
            <li key={`${item.kind}-${i}`} class="mb-2 rounded-2xl border border-white/5 bg-white/[0.02] p-3">
              <p class="mb-2 text-sm leading-snug text-white/85">
                {item.year && <span class="mr-1 font-black text-pink">{item.year}</span>}
                {item.text}
              </p>
              <div class="flex flex-wrap gap-1.5">
                {item.pages.map((p) => (
                  <button
                    key={p.title}
                    type="button"
                    class="rounded-full border border-cyan/30 bg-cyan/10 px-2.5 py-1 text-[11px] font-semibold text-cyan"
                    onClick={() => onOpen(p.title)}
                  >
                    {p.title}
                  </button>
                ))}
              </div>
              <p class="mt-2 text-[10px] font-bold uppercase tracking-widest text-white/25">{KIND_LABEL[item.kind]}</p>
            </li>
          ))}
        </ol>
      )}
    </Sheet>
  );
}
