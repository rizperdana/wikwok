import type { ComponentChildren } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { CloseIcon } from './icons';
import { pushModal, popModal, isTopModal } from '../lib/modalStack';

interface SheetProps {
  title: string;
  onClose: () => void;
  children: ComponentChildren;
  /** Optional header-left back button instead of close. */
  onBack?: () => void;
}

/** Full-height panel used for Search, Trending, Saved and More (inside the device frame). */
export function Sheet({ title, onClose, onBack, children }: SheetProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const id = Symbol('sheet');
    pushModal(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTopModal(id)) onCloseRef.current();
    };
    window.addEventListener('keydown', onKey);
    panelRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', onKey);
      popModal(id);
    };
  }, []);

  return (
    <div class="sheet-in absolute inset-0 z-50 flex flex-col bg-[#0a0a0c]" role="dialog" aria-modal="true" aria-label={title}>
      <header class="flex items-center gap-2 border-b border-white/10 px-3 py-3">
        {onBack && (
          <button type="button" class="rounded-full px-3 py-1.5 text-xs font-bold text-cyan" onClick={onBack}>
            Back
          </button>
        )}
        <h2 class="min-w-0 flex-1 truncate text-base font-black tracking-tight" ref={panelRef} tabIndex={-1}>
          {title}
        </h2>
        <button
          type="button"
          class="grid h-9 w-9 place-items-center rounded-full text-white/70 hover:bg-white/10"
          aria-label="Close"
          onClick={onClose}
        >
          <CloseIcon size={20} />
        </button>
      </header>
      <div class="no-scrollbar flex-1 overflow-y-auto overscroll-contain pb-[calc(72px+env(safe-area-inset-bottom))]">
        {children}
      </div>
    </div>
  );
}
