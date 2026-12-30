import type { Instrumentation } from 'next';

/** Unhandled server errors become an alert to the administrator. */
export const onRequestError: Instrumentation.onRequestError = async (_error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  try {
    const { getDb } = await import('@/lib/db');
    const { sendSystemAlert } = await import('@/lib/email/notify');
    // The route pattern, never the address: addresses of booking pages contain secret tokens.
    await sendSystemAlert(await getDb(), 'Ошибка сайта', `Страница: ${context.routePath}. Подробности в журнале сервера.`);
  } catch (error) {
    console.error('Could not report a server error', error);
  }
};
