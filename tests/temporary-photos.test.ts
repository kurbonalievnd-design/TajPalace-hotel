import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { temporaryPhotoOf } from '@/app/photo';
import { SERVICES_SEED } from '@/lib/catalog-seed';
import { isProcedure } from '@/lib/catalog';
import { dict } from '@/lib/dict';

const procedures = SERVICES_SEED.filter(isProcedure);

describe('temporary massage photos', () => {
  it('gives every procedure its own picture', () => {
    const files = procedures.map((service) => temporaryPhotoOf(service.id));
    expect(files).toEqual(procedures.map((service) => `/temporary/${service.id}.jpg`));
    const contents = files.map((file) => createHash('sha256').update(readFileSync(join('public', file!))).digest('hex'));
    expect(new Set(contents).size).toBe(13);
  });

  it('has nothing for a service without one', () => {
    expect(temporaryPhotoOf('massage')).toBeNull();
    expect(temporaryPhotoOf('sauna')).toBeNull();
  });

  it('is labelled as temporary in all three languages', () => {
    expect([dict('ru').temporaryPhoto, dict('en').temporaryPhoto, dict('tg').temporaryPhoto])
      .toEqual(['Временное фото', 'Temporary photo', 'Сурати муваққатӣ']);
  });
});
