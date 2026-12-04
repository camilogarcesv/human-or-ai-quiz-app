import { Bot, Check, User, X, type LucideIcon } from 'lucide-react';
import type { OptionIcon } from '../../shared/content-schema.ts';

/**
 * Visual identity of each answer. Never color alone: every option always shows icon + label.
 * Text colors are chosen for WCAG AA contrast on their background.
 */
export const OPTION_STYLES: Record<OptionIcon, { Icon: LucideIcon; button: string; chip: string }> =
  {
    user: {
      Icon: User,
      button: 'bg-linear-to-br from-human to-human-deep text-ink',
      chip: 'bg-human text-ink',
    },
    bot: {
      Icon: Bot,
      button: 'bg-linear-to-br from-ai-deep to-ai text-white shadow-[0_0_32px_-8px] shadow-ai-glow',
      chip: 'bg-ai-deep text-white',
    },
    check: {
      Icon: Check,
      button: 'bg-linear-to-br from-real to-emerald-700 text-ink',
      chip: 'bg-real text-ink',
    },
    x: {
      Icon: X,
      button: 'bg-linear-to-br from-fake to-rose-800 text-white',
      chip: 'bg-fake text-white',
    },
  };
