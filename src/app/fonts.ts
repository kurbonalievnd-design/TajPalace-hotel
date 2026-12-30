import { PT_Sans, PT_Serif } from 'next/font/google';

// ParaType's families cover the Tajik letters (ӣ ӯ ҳ қ ғ ҷ).
export const sans = PT_Sans({ weight: ['400', '700'], subsets: ['latin', 'cyrillic', 'cyrillic-ext'], variable: '--sans' });
export const serif = PT_Serif({ weight: ['400', '700'], subsets: ['latin', 'cyrillic', 'cyrillic-ext'], variable: '--serif' });
