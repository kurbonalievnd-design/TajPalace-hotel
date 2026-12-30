/**
 * The visitor's address, used to limit how often forms can be sent.
 * Behind our own reverse proxy it is the last X-Forwarded-For entry. Render adds its own proxies
 * after the visitor, but sits behind Cloudflare, which overwrites CF-Connecting-IP.
 */
export function pickClientIp(header: (name: string) => string | null, onRender: boolean): string {
  const visitor = onRender ? header('cf-connecting-ip')?.trim() : '';
  return visitor || header('x-forwarded-for')?.split(',').pop()?.trim() || 'local';
}
