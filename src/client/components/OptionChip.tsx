import type { OptionView } from '../../shared/protocol.ts';
import { OPTION_STYLES } from '../lib/options.tsx';

/** Compact icon + label badge for an answer option. */
export function OptionChip({
  option,
  size = 'md',
}: {
  option: OptionView;
  size?: 'md' | 'lg' | 'xl';
}) {
  const { Icon, chip } = OPTION_STYLES[option.icon];
  const sizing = {
    md: 'gap-1.5 px-3 py-1.5 text-base',
    lg: 'gap-2 px-5 py-2.5 text-2xl',
    xl: 'gap-3 px-8 py-4 text-[2.5rem]',
  }[size];
  const iconSize = { md: 'size-5', lg: 'size-7', xl: 'size-11' }[size];
  return (
    <span
      className={`inline-flex items-center rounded-full font-display font-bold ${chip} ${sizing}`}
    >
      <Icon className={iconSize} strokeWidth={2.5} aria-hidden />
      {option.label}
    </span>
  );
}
