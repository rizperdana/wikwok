import { MONETIZATION } from '../config/monetization';
import { AdSlot } from './AdSlot';
import { CoffeeIcon, ExternalIcon } from './icons';

const MESSAGES = [
  'Wiki knowledge is free. Hosting it is not.',
  'No ads, no tracking — just curiosity. Chip in if you can.',
  'You just scrolled through a few random corners of human knowledge.',
  'Wikwok is indie and stays free with your support.',
  'One small coffee keeps the feed running another day.',
  'Enjoying the randomness? Buy the dev a coffee.',
];

function pickMessage(title: string): string {
  let n = 0;
  for (let i = 0; i < title.length; i++) n = (n + title.charCodeAt(i)) % MESSAGES.length;
  return MESSAGES[n];
}

interface SupportCardProps {
  seed: string;
}

export function SupportCard({ seed }: SupportCardProps) {
  const url = MONETIZATION.saweriaUrl;
  if (!url) return null;
  return (
    <section class="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[#0b0b0d] px-6 pb-24 text-center text-white">
      <div class="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-pink/10 blur-3xl" />
      <div class="absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-cyan/10 blur-3xl" />

      <span class="mb-6 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-[10px] font-black uppercase tracking-[0.25em] text-white/50">
        Support Wikwok
      </span>
      <div class="mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-pink/15 text-pink">
        <CoffeeIcon size={30} />
      </div>
      <h2 class="text-balance text-2xl font-black leading-tight tracking-tight">{pickMessage(seed)}</h2>
      <p class="mt-3 max-w-xs text-sm leading-relaxed text-white/55">
        Wikwok is free and open. A one-off tip via Saweria helps keep it online — no subscription, no strings.
      </p>

      <div class="my-4 w-full max-w-xs">
        <AdSlot kind="support" />
      </div>

      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        class="mt-2 inline-flex w-full max-w-xs items-center justify-center gap-2 rounded-xl bg-[#efa02f] px-5 py-3.5 text-xs font-black uppercase tracking-widest text-black transition active:scale-[0.98] hover:bg-[#ffb040]"
      >
        Support on Saweria
        <ExternalIcon size={14} />
      </a>
      <p class="mt-6 text-[10px] uppercase tracking-widest text-white/25">Swipe up for more articles</p>
    </section>
  );
}
