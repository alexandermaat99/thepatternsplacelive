'use client';

import { useRef, useState, type ReactNode } from 'react';
import * as Popover from '@radix-ui/react-popover';

/**
 * Wraps a badge so it explains itself: hover on desktop, tap on phones
 * (tap again or anywhere else to close).
 *
 * Safe inside a product card link: clicks on the badge or the bubble don't
 * open the listing. Never moves focus, so the page doesn't scroll.
 */
export function BadgeInfo({
  title,
  children,
  info,
}: {
  title: string;
  children: ReactNode;
  info: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const closeTimer = useRef<number | undefined>(undefined);
  const lastPointer = useRef<string>('mouse');

  const hoverOpen = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    window.clearTimeout(closeTimer.current);
    setOpen(true);
  };
  const hoverClose = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    // Short delay so moving from the badge to the bubble doesn't close it.
    closeTimer.current = window.setTimeout(() => setOpen(false), 150);
  };
  // Clicks inside a card's <Link> would otherwise open the listing (React
  // events bubble through the portal to the link too).
  const stop = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={`${title}: what does this mean?`}
          className="inline-flex cursor-pointer rounded-full align-middle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"
          onPointerDown={e => {
            lastPointer.current = e.pointerType;
          }}
          onPointerEnter={hoverOpen}
          onPointerLeave={hoverClose}
          onClick={e => {
            stop(e);
            // Mouse: hover already opened it, so a click keeps it open.
            // Touch/keyboard: tap toggles.
            if (lastPointer.current === 'mouse' && e.detail > 0) setOpen(true);
            else setOpen(o => !o);
          }}
        >
          {children}
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="start"
          sideOffset={6}
          collisionPadding={12}
          onOpenAutoFocus={e => e.preventDefault()}
          onCloseAutoFocus={e => e.preventDefault()}
          onPointerEnter={hoverOpen}
          onPointerLeave={hoverClose}
          onClick={stop}
          className="z-50 max-w-[16rem] rounded-lg border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-lg animate-in fade-in-0 zoom-in-95"
        >
          <p className="font-semibold">{title}</p>
          <p className="mt-0.5 text-muted-foreground">{info}</p>
          <Popover.Arrow className="fill-popover" />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
