import { useMemo, useState } from 'preact/hooks';
import { LANGUAGES } from '../config/site';
import { Sheet } from './Sheet';
import { CheckIcon } from './icons';

interface RegionSheetProps {
  lang: string;
  onPick: (code: string) => void;
  onClose: () => void;
}

export function RegionSheet({ lang, onPick, onClose }: RegionSheetProps) {
  const [q, setQ] = useState('');
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return LANGUAGES;
    return LANGUAGES.filter((l) => l.name.toLowerCase().includes(needle) || l.code.includes(needle));
  }, [q]);

  return (
    <Sheet title="Language" onClose={onClose}>
      <div class="px-4 pt-3">
        <input
          type="search"
          value={q}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
          placeholder="Search language…"
          aria-label="Search language"
          class="w-full rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-white/30 focus:outline-none"
          autoFocus
        />
      </div>
      <ul class="mt-2 px-2">
        {filtered.map((l) => (
          <li key={l.code}>
            <button
              type="button"
              class={`mb-1 flex w-full items-center justify-between rounded-2xl px-4 py-3 text-left transition ${
                l.code === lang ? 'bg-cerulean text-white' : 'text-white/75 hover:bg-white/5'
              }`}
              onClick={() => onPick(l.code)}
            >
              <span class="flex items-center gap-3">
                <span class="text-xl leading-none" aria-hidden="true">
                  {l.flag}
                </span>
                <span class="text-[13px] font-bold uppercase tracking-wider">{l.name}</span>
                <span class="text-[11px] text-white/40">{l.code}</span>
              </span>
              {l.code === lang && <CheckIcon size={16} />}
            </button>
          </li>
        ))}
        {filtered.length === 0 && <li class="py-6 text-center text-xs text-white/35">No languages found</li>}
      </ul>
    </Sheet>
  );
}
