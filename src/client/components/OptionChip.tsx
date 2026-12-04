import type { OptionView } from '../../shared/protocol.ts';
import { OPTION_STYLES } from '../lib/options.tsx';

/** Compact icon + label badge for an answer option. */
export function OptionChip({ option, size = 'md' }: { option: OptionView; size?: 'md' | 'lg' }) {
  const { Icon, chip } = OPTION_STYLES[option.icon];
  const sizing = size === 'lg' ? 'gap-2 px-5 py-2.5 text-2xl' : 'gap-1.5 px-3 py-1.5 text-base';
  return (
    <span
      className={`inline-flex items-center rounded-full font-display font-bold ${chip} ${sizing}`}
    >
      <Icon className={size === 'lg' ? 'size-7' : 'size-5'} strokeWidth={2.5} aria-hidden />
      {option.label}
    </span>
  );
}
