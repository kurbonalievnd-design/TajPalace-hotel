'use client';

import { memo, type InputHTMLAttributes } from 'react';

// Memoised: touching a date field while the guest is clicking into it makes Chrome drop the focus
// and lose what they type next. So these inputs must not re-render when the text around them changes.
export const DateInput = memo(function DateInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input type="date" {...props} />;
});
