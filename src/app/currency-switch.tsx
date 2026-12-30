'use client';

import { useEffect, useState } from 'react';

const CURRENCIES = ['tjs', 'usd'] as const;

export function CurrencySwitch({ initial, label }: { initial: string; label: string }) {
  const [current, setCurrent] = useState(initial);
  // A page restored by the browser may carry an older choice than the one on screen.
  useEffect(() => setCurrent(document.documentElement.dataset.currency ?? initial), [initial]);

  const choose = (next: string) => {
    setCurrent(next);
    document.documentElement.dataset.currency = next;
    document.cookie = `currency=${next}; path=/; max-age=31536000; samesite=lax`;
  };

  return (
    <div className="currency" role="group" aria-label={label}>
      {CURRENCIES.map((code) => (
        <button key={code} type="button" aria-pressed={code === current} onClick={() => choose(code)}>
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  );
}
