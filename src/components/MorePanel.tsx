import { SITE, languageOption } from '../config/site';
import { MONETIZATION } from '../config/monetization';
import { Sheet } from './Sheet';
import { ChevronLeftIcon, CoffeeIcon, ExternalIcon, GlobeIcon, HeartIcon } from './icons';

interface MorePanelProps {
  lang: string;
  onPickLang: () => void;
  onClose: () => void;
}

const LINKS: { href: string; label: string }[] = [
  { href: 'about/', label: 'About Wikwok' },
  { href: 'privacy/', label: 'Privacy Policy' },
  { href: 'terms/', label: 'Terms of Service' },
  { href: 'contact/', label: 'Contact' },
];

export function MorePanel({ lang, onPickLang, onClose }: MorePanelProps) {
  const current = languageOption(lang);
  return (
    <Sheet title="More" onClose={onClose}>
      <div class="px-4 py-4">
        <button
          type="button"
          class="flex w-full items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3.5 text-left"
          onClick={onPickLang}
        >
          <GlobeIcon size={20} class="text-cyan" />
          <span class="flex-1">
            <span class="block text-[11px] font-bold uppercase tracking-widest text-white/45">Feed language</span>
            <span class="block text-sm font-bold text-white">
              {current.flag} {current.name}
            </span>
          </span>
          <span class="text-xs text-white/40">Change</span>
        </button>

        <nav class="mt-5 overflow-hidden rounded-2xl border border-white/10">
          {LINKS.map((l) => (
            <a
              key={l.href}
              href={`${SITE.base}${l.href}`}
              class="flex items-center justify-between border-b border-white/5 px-4 py-3.5 text-sm font-semibold text-white/85 last:border-b-0 hover:bg-white/5"
            >
              {l.label}
              <ChevronLeftIcon size={16} class="rotate-180 text-white/30" />
            </a>
          ))}
        </nav>

        {MONETIZATION.saweriaUrl && (
          <a
            href={MONETIZATION.saweriaUrl}
            target="_blank"
            rel="noopener noreferrer"
            class="mt-4 flex items-center justify-center gap-2 rounded-2xl bg-[#efa02f] px-4 py-3.5 text-xs font-black uppercase tracking-widest text-black active:scale-[0.98]"
          >
            <CoffeeIcon size={18} />
            Support Wikwok on Saweria
            <ExternalIcon size={14} />
          </a>
        )}

        <div class="mt-6 rounded-2xl border border-white/5 bg-white/[0.02] p-4 text-xs leading-relaxed text-white/45">
          <p class="mb-1 flex items-center gap-1.5 font-bold text-white/65">
            <HeartIcon size={14} class="text-pink" /> Made for curious people
          </p>
          <p>
            Article text and images come from Wikipedia and are licensed under{' '}
            <a
              href="https://creativecommons.org/licenses/by-sa/4.0/"
              target="_blank"
              rel="noopener noreferrer"
              class="text-cyan underline underline-offset-2"
            >
              CC BY-SA 4.0
            </a>
            . Wikwok is independent and not affiliated with the Wikimedia Foundation.
          </p>
          <p class="mt-2">
            <a href={SITE.repo} target="_blank" rel="noopener noreferrer" class="text-cyan underline underline-offset-2">
              Source code on GitHub
            </a>
          </p>
        </div>
      </div>
    </Sheet>
  );
}
