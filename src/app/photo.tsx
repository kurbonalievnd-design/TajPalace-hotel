import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import Image from 'next/image';
import { dict } from '@/lib/dict';
import type { Lang } from '@/lib/i18n';
import { Chorkhona } from './chorkhona';

/** Files public/photos/<name>.jpg, <name>-2.jpg and so on (also png, webp, avif). Server only. */
export function photosOf(name: string): string[] {
  const wanted = new RegExp(`^${name}(-\\d+)?\\.(jpe?g|png|webp|avif)$`, 'i');
  try {
    return readdirSync(join(process.cwd(), 'public', 'photos'))
      .filter((file) => wanted.test(file)).sort().map((file) => `/photos/${file}`);
  } catch {
    return [];
  }
}

/** A stock picture public/temporary/<name>.jpg, shown until the hotel's photograph arrives. Server only. */
export function temporaryPhotoOf(name: string): string | null {
  return existsSync(join(process.cwd(), 'public', 'temporary', `${name}.jpg`)) ? `/temporary/${name}.jpg` : null;
}

/** The hotel's own photograph; until there is one, a picture labelled as temporary, or an honest placeholder. */
export function Photo({ name, alt, lang, src = photosOf(name)[0] }: { name: string; alt: string; lang: Lang; src?: string }) {
  const temporary = src ? null : temporaryPhotoOf(name);
  const shown = src || temporary;
  return (
    <div className="photo">
      {shown
        // A stock picture says nothing about the hotel, so it gets no description of its own.
        ? <Image src={shown} alt={temporary ? '' : alt} fill sizes="(max-width: 46rem) 100vw, 33vw" />
        : <div className="no-photo"><Chorkhona className="mark" /><span>{dict(lang).photoSoon}</span></div>}
      {temporary && <span className="temporary">{dict(lang).temporaryPhoto}</span>}
    </div>
  );
}
