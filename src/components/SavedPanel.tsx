import type { WikiArticle } from '../lib/normalize';
import { gradientFor } from '../lib/hash';
import { Sheet } from './Sheet';
import { TrashIcon } from './icons';

interface SavedPanelProps {
  saves: WikiArticle[];
  onOpen: (article: WikiArticle) => void;
  onRemove: (article: WikiArticle) => void;
  onClose: () => void;
}

export function SavedPanel({ saves, onOpen, onRemove, onClose }: SavedPanelProps) {
  return (
    <Sheet title="Saved articles" onClose={onClose}>
      {saves.length === 0 ? (
        <div class="mt-14 px-8 text-center text-sm leading-relaxed text-white/50">
          <p class="mb-3 text-3xl" aria-hidden="true">
            🔖
          </p>
          <p>Nothing saved yet. Tap the bookmark on any card to keep it here — stored only on this device.</p>
        </div>
      ) : (
        <ul class="space-y-2 px-3 py-3">
          {saves.map((a) => (
            <li key={a.id} class="flex items-center gap-3 rounded-2xl border border-white/5 bg-white/[0.03] p-2">
              <button
                type="button"
                class="flex min-w-0 flex-1 items-center gap-3 text-left"
                onClick={() => onOpen(a)}
              >
                <span
                  class="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-cover bg-center"
                  style={{
                    background: a.thumbnail?.source ? `center/cover no-repeat url("${a.thumbnail.source}")` : gradientFor(a.id),
                  }}
                />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-bold text-white">{a.title}</span>
                  <span class="line-clamp-2 block text-xs text-white/50">{a.description ?? a.extract}</span>
                </span>
              </button>
              <button
                type="button"
                class="grid h-10 w-10 shrink-0 place-items-center rounded-full text-white/50 hover:bg-white/10 hover:text-white"
                aria-label={`Remove ${a.title} from saved`}
                onClick={() => onRemove(a)}
              >
                <TrashIcon size={18} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
