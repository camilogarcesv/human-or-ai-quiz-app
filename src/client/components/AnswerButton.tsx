import type { OptionView } from '../../shared/protocol.ts';
import { OPTION_STYLES } from '../lib/options.tsx';

/** Huge, full-width answer button: icon + label, never color alone. */
export function AnswerButton({
  option,
  disabled,
  onSelect,
}: {
  option: OptionView;
  disabled: boolean;
  onSelect: () => void;
}) {
  const { Icon, button } = OPTION_STYLES[option.icon];
  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      className={`flex min-h-24 w-full flex-1 items-center justify-center gap-4 rounded-3xl font-display text-4xl font-bold transition-transform duration-150 select-none focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-white active:scale-[0.97] disabled:opacity-50 ${button}`}
    >
      <Icon className="size-11" strokeWidth={2.5} aria-hidden />
      {option.label}
    </button>
  );
}
