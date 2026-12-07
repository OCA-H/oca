import React from 'react';

interface SignInMethodTabsProps<T extends string> {
  label: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
}

/** Two ways to do the same thing, e.g. sign in with a password or with an emailed code. */
export function SignInMethodTabs<T extends string>({ label, options, value, onChange, disabled }: SignInMethodTabsProps<T>) {
  return (
    <div className="si-tabs" role="tablist" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="tab"
          className={`si-tab${option.value === value ? ' is-active' : ''}`}
          aria-selected={option.value === value}
          disabled={disabled}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export default SignInMethodTabs;
