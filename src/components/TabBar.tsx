import type { ComponentChildren } from 'preact';
import { HomeIcon, SearchIcon, TrendIcon, BookmarkIcon, MoreIcon } from './icons';

export type Tab = 'for-you' | 'search' | 'trending' | 'on-this-day' | 'saved' | 'more';

interface TabBarProps {
  tab: Tab;
  onTab: (tab: Tab) => void;
}

function TabButton({
  active,
  label,
  onClick,
  children,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
  children: ComponentChildren;
}) {
  return (
    <button
      type="button"
      class={`flex flex-1 flex-col items-center gap-0.5 py-2 ${active ? 'text-white' : 'text-white/55'}`}
      aria-current={active ? 'page' : undefined}
      onClick={onClick}
    >
      {children}
      <span class="text-[10px] font-semibold">{label}</span>
    </button>
  );
}

export function TabBar({ tab, onTab }: TabBarProps) {
  return (
    <nav
      class="absolute inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink/90 backdrop-blur-xl"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      aria-label="Main"
    >
      <div class="flex items-stretch">
        <TabButton active={tab === 'for-you'} label="For You" onClick={() => onTab('for-you')}>
          <HomeIcon size={22} filled={tab === 'for-you'} />
        </TabButton>
        <TabButton active={tab === 'search'} label="Search" onClick={() => onTab('search')}>
          <SearchIcon size={22} />
        </TabButton>
        <TabButton
          active={tab === 'trending' || tab === 'on-this-day'}
          label="Trending"
          onClick={() => onTab('trending')}
        >
          <TrendIcon size={22} />
        </TabButton>
        <TabButton active={tab === 'saved'} label="Saved" onClick={() => onTab('saved')}>
          <BookmarkIcon size={22} filled={tab === 'saved'} />
        </TabButton>
        <TabButton active={tab === 'more'} label="More" onClick={() => onTab('more')}>
          <MoreIcon size={22} />
        </TabButton>
      </div>
    </nav>
  );
}
