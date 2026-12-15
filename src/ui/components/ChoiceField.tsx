import type { ReactNode } from 'react';
import DeskPopover from './DeskPopover';

export default function ChoiceField<T extends string>({
  label,
  options,
  value,
  disabled,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: ReactNode; description?: string }[];
  value: T;
  disabled?: boolean;
  onChange: (value: T) => void;
}) {
  const current = options.find((option) => option.value === value);
  return (
    <div className="workbench-choice">
      <span>{label}</span>
      <DeskPopover
        label={label}
        description={
          current?.description ?? (typeof current?.label === 'string' ? current.label : undefined)
        }
        caption={current?.label}
        disabled={disabled}
      >
        {(close) =>
          options.map((option) => (
            <button
              key={option.value}
              type="button"
              aria-pressed={value === option.value}
              onClick={() => {
                onChange(option.value);
                close();
              }}
            >
              {option.label}
            </button>
          ))
        }
      </DeskPopover>
    </div>
  );
}
