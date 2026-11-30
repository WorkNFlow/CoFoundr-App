import React from 'react';
import { animate, motion, type PanInfo, useMotionValue, useTransform } from 'framer-motion';
import { Check, Handshake, MapPin, X } from 'lucide-react';
import type { FeedCard } from '../types';
import { getDiceBearAvatar } from '../utils/avatar';

interface SwipeCardProps {
  profile: FeedCard;
  isSwiping: boolean;
  onSwipe: (direction: 'left' | 'right') => void;
}

const SWIPE_THRESHOLD = 90;

export const SwipeCard: React.FC<SwipeCardProps> = ({
  profile,
  isSwiping,
  onSwipe,
}) => {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-220, 220], [-11, 11]);
  const likeOpacity = useTransform(x, [0, SWIPE_THRESHOLD], [0, 1]);
  const passOpacity = useTransform(x, [-SWIPE_THRESHOLD, 0], [1, 0]);

  const triggerSwipe = async (direction: 'left' | 'right') => {
    if (isSwiping) return;
    const targetX = direction === 'right' ? 360 : -360;
    await animate(x, targetX, { duration: 0.2, ease: [0.2, 0, 0, 1] });
    onSwipe(direction);
  };

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (isSwiping) {
      animate(x, 0, { type: 'spring', stiffness: 300, damping: 25 });
      return;
    }

    if (info.offset.x > SWIPE_THRESHOLD) {
      void triggerSwipe('right');
    } else if (info.offset.x < -SWIPE_THRESHOLD) {
      void triggerSwipe('left');
    } else {
      animate(x, 0, { type: 'spring', stiffness: 320, damping: 26 });
    }
  };

  const avatarSrc = profile.avatar_url || getDiceBearAvatar(profile.id || profile.name);
  const sharedSet = new Set(profile.shared_interests || []);
  const matchPercent =
    profile.interests.length > 0
      ? Math.min(99, Math.max(40, Math.round((profile.overlap_count / profile.interests.length) * 100)))
      : 75;

  return (
    <motion.article
      style={{ x, rotate }}
      drag={isSwiping ? false : 'x'}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.85}
      onDragEnd={handleDragEnd}
      initial={{ scale: 0.96, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.15 } }}
      transition={{ duration: 0.2 }}
      className="relative w-full rounded-3xl bg-surface border border-outline ring-1 ring-inset ring-white/[0.04] p-5 flex flex-col gap-5 select-none cursor-grab active:cursor-grabbing touch-pan-y"
    >
      {/* Drag Stamps */}
      <motion.div
        style={{ opacity: likeOpacity }}
        className="pointer-events-none absolute top-5 right-5 z-10 rounded-xl border-2 border-primary bg-primary-container/80 px-3 py-1 font-mono text-mono-md text-primary rotate-6"
      >
        В КОМАНДУ
      </motion.div>
      <motion.div
        style={{ opacity: passOpacity }}
        className="pointer-events-none absolute top-5 left-5 z-10 rounded-xl border-2 border-destructive bg-destructive-container/80 px-3 py-1 font-mono text-mono-md text-destructive -rotate-6"
      >
        ПРОПУСТИТЬ
      </motion.div>

      {/* Candidate Header */}
      <header className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={avatarSrc}
            alt={profile.name}
            className="w-16 h-16 rounded-full object-cover border border-outline bg-surface-elevated shrink-0"
          />
          <div className="flex flex-col gap-1 min-w-0">
            <h1 className="font-headline text-headline-lg text-on-surface truncate">
              {profile.name}
            </h1>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-mono-sm text-muted-foreground truncate">
                {profile.role}
              </span>
              {profile.city && (
                <span className="inline-flex items-center gap-0.5 font-mono text-mono-sm text-muted-foreground shrink-0">
                  <MapPin className="w-3 h-3" aria-hidden="true" />
                  {profile.city}
                </span>
              )}
            </div>
          </div>
        </div>
        <span className="shrink-0 font-mono text-mono-md text-primary bg-primary-container/60 border border-primary/40 px-3 py-1 rounded-full tabular-nums">
          {profile.overlap_count > 0 ? `${matchPercent}% Match` : 'Новый профиль'}
        </span>
      </header>

      {/* Project Pitch */}
      <section className="rounded-xl bg-background border border-outline-subtle p-4 flex flex-col gap-2">
        <span className="font-mono text-mono-sm text-muted-foreground">ТЕКУЩИЙ ПРОЕКТ</span>
        <h2 className="font-headline text-title-md text-on-surface">
          {profile.project_title || 'Стартап-проект'}
        </h2>
        <p className="font-body text-body-md text-muted-foreground max-w-[65ch] text-pretty">
          {profile.project_description}
        </p>
      </section>

      {/* Interest Tags (shared_interests highlighted in --primary) */}
      <section className="flex flex-col gap-2">
        <span className="font-mono text-mono-sm text-muted-foreground">ИНТЕРЕСЫ И НАВЫКИ</span>
        <div className="flex flex-wrap gap-2">
          {profile.interests.map((tag) => {
            const isMatched = sharedSet.has(tag);
            return isMatched ? (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-full bg-primary-container/70 border border-primary/50 text-on-primary-container px-3.5 py-1.5 font-mono text-mono-sm"
              >
                <Check className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                {tag}
              </span>
            ) : (
              <span
                key={tag}
                className="inline-flex items-center rounded-full bg-surface-elevated border border-outline text-muted-foreground px-3.5 py-1.5 font-mono text-mono-sm"
              >
                {tag}
              </span>
            );
          })}
        </div>
      </section>

      {/* Tactile Pass / Like Action Row (min 56x56px) */}
      <footer className="flex items-center justify-center gap-8 pt-3 border-t border-outline-subtle">
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            disabled={isSwiping}
            onClick={() => void triggerSwipe('left')}
            aria-label="Пропустить"
            className="w-14 h-14 rounded-full bg-surface-elevated border border-outline text-destructive flex items-center justify-center hover:bg-destructive-container/40 hover:border-destructive/50 active:scale-[0.96] transition-transform duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <span className="font-mono text-mono-sm text-muted-foreground">Пропустить</span>
        </div>

        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            disabled={isSwiping}
            onClick={() => void triggerSwipe('right')}
            aria-label="В команду"
            className="w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center hover:opacity-90 active:scale-[0.96] transition-transform duration-150 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
          >
            <Handshake className="w-6 h-6" />
          </button>
          <span className="font-mono text-mono-sm text-primary">В команду</span>
        </div>
      </footer>
    </motion.article>
  );
};
