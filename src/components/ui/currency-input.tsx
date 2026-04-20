import * as React from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { formatBRLInput, parseBRL } from '@/lib/currency';

export interface CurrencyInputProps
  extends Omit<React.ComponentProps<'input'>, 'value' | 'onChange' | 'type'> {
  /** Numeric value (always in JS number format, e.g. 1234.56) */
  value: number | null | undefined;
  /** Callback fired with the parsed numeric value */
  onChange: (value: number) => void;
  /** Show "R$" prefix inside the input */
  showPrefix?: boolean;
  className?: string;
}

/**
 * CurrencyInput — a BRL-formatted input.
 *
 * Behavior:
 * - While focused: shows raw user input (so the user can type freely).
 * - While blurred: shows the value formatted as 1.234,56.
 * - Always returns a clean number to the parent via onChange.
 * - Accepts comma as decimal separator and dot as thousands separator.
 */
export const CurrencyInput = React.forwardRef<HTMLInputElement, CurrencyInputProps>(
  ({ value, onChange, showPrefix = true, className, onFocus, onBlur, placeholder, ...props }, ref) => {
    const [isFocused, setIsFocused] = React.useState(false);
    const [rawInput, setRawInput] = React.useState<string>(() => {
      const v = value ?? 0;
      return v === 0 ? '' : formatBRLInput(v);
    });

    // Keep displayed value in sync with external value when not focused
    React.useEffect(() => {
      if (!isFocused) {
        const v = value ?? 0;
        setRawInput(v === 0 ? '' : formatBRLInput(v));
      }
    }, [value, isFocused]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
      const text = e.target.value;
      setRawInput(text);
      // Always emit the parsed number to the parent so the form has the correct value
      onChange(parseBRL(text));
    };

    const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(true);
      onFocus?.(e);
    };

    const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
      setIsFocused(false);
      // Reformat on blur using the canonical numeric value
      const n = parseBRL(rawInput);
      setRawInput(n === 0 ? '' : formatBRLInput(n));
      onChange(n);
      onBlur?.(e);
    };

    return (
      <div className="relative">
        {showPrefix && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm pointer-events-none">
            R$
          </span>
        )}
        <Input
          ref={ref}
          type="text"
          inputMode="decimal"
          value={rawInput}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder ?? '0,00'}
          className={cn(showPrefix && 'pl-9', className)}
          {...props}
        />
      </div>
    );
  }
);
CurrencyInput.displayName = 'CurrencyInput';
