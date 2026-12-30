import { headers } from 'next/headers';
import { pickClientIp } from '@/lib/client-ip';

export async function clientIp(): Promise<string> {
  const incoming = await headers();
  // Render sets RENDER=true on its servers.
  return pickClientIp((name) => incoming.get(name), process.env.RENDER === 'true');
}
