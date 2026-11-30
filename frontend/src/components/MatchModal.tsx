import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Send } from 'lucide-react';
import type { PublicUser } from '../types';
import { getDiceBearAvatar } from '../utils/avatar';

export interface MatchedModalData {
  matchId: string;
  user: PublicUser;
}

interface MatchModalProps {
  matchData: MatchedModalData | null;
  myAvatarUrl?: string;
  myAvatarSeed: string;
  onStartChat: (matchId: string) => void;
  onClose: () => void;
}

export const MatchModal: React.FC<MatchModalProps> = ({
  matchData,
  myAvatarUrl,
  myAvatarSeed,
  onStartChat,
  onClose,
}) => {
  const chatBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!matchData) return;
    chatBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [matchData, onClose]);

  const mySrc = myAvatarUrl || getDiceBearAvatar(myAvatarSeed);
  const peerSrc =
    matchData?.user.avatar_url ||
    getDiceBearAvatar(matchData?.user.id || matchData?.user.name || 'peer');
  const shortName = matchData?.user.name.split(' ')[0] || 'Партнёр';

  return (
    <AnimatePresence>
      {matchData && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-background/85 backdrop-blur-xs flex items-center justify-center px-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-match-title"
            initial={{ opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ type: 'spring', stiffness: 300, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[390px] rounded-3xl bg-surface border border-outline ring-1 ring-inset ring-white/[0.04] p-6 flex flex-col items-center text-center gap-5"
          >
            <span className="font-mono text-mono-sm text-primary bg-primary-container/60 border border-primary/40 px-3 py-1 rounded-full tabular-nums">
              MUTUAL MATCH
            </span>

            {/* Two DiceBear Avatars */}
            <div className="flex items-center justify-center -space-x-3 py-1">
              <img
                src={mySrc}
                alt="Вы"
                className="w-16 h-16 rounded-full object-cover border-2 border-surface ring-1 ring-outline bg-surface-elevated"
              />
              <img
                src={peerSrc}
                alt={matchData.user.name}
                className="w-16 h-16 rounded-full object-cover border-2 border-surface ring-2 ring-primary bg-surface-elevated"
              />
            </div>

            <header className="flex flex-col gap-1">
              <h2 id="modal-match-title" className="font-headline text-headline-md text-on-surface">
                It&apos;s a Match!
              </h2>
              <p className="font-body text-body-sm text-muted-foreground max-w-[34ch]">
                Вы и {shortName} отметили взаимный интерес. Обсудите совместную работу над проектом.
              </p>
            </header>

            <footer className="w-full flex flex-col gap-2 pt-1">
              <button
                ref={chatBtnRef}
                type="button"
                onClick={() => onStartChat(matchData.matchId)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-primary text-on-primary px-5 py-3 font-label text-label-lg hover:opacity-90 active:scale-[0.96] transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Написать сообщение</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-surface-elevated border border-outline text-muted-foreground px-5 py-3 font-label text-label-lg hover:text-on-surface active:scale-[0.96] transition-transform duration-150 cursor-pointer"
              >
                Продолжить поиск
              </button>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
