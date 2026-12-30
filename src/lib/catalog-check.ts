// Validates a catalog before it is written to the database. No runtime imports:
// scripts/content.mjs loads this file directly with Node.
const LANGS = ['ru', 'en', 'tg'];
const CATEGORIES = ['massage', 'spa', 'sauna', 'dining', 'other'];

type Data = Record<string, unknown>;
const isObject = (value: unknown): value is Data => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown) =>
  isObject(value) && LANGS.every((lang) => typeof value[lang] === 'string' && (value[lang] as string).trim() !== '');
const isInt = (value: unknown, min: number, max = 1_000_000): boolean =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

/** Returns one message per problem; an empty list means the data can be imported. */
export function checkCatalog(data: unknown): string[] {
  if (!isObject(data) || !Array.isArray(data.rooms) || !Array.isArray(data.services)) {
    return ['Ожидается объект с массивами "rooms" и "services".'];
  }
  const errors: string[] = [];
  const check = (ok: boolean, where: string, problem: string) => { if (!ok) errors.push(`${where}: ${problem}`); };
  const texts = (value: unknown) => Array.isArray(value) && value.every(isText);
  const optionalText = (value: unknown) => value === null || value === undefined || isText(value);

  for (const [kind, list] of [['rooms', data.rooms], ['services', data.services]] as const) {
    for (const item of list as unknown[]) {
      if (!isObject(item) || !isObject(item.content) || typeof item.id !== 'string' || !/^[a-z0-9-]+$/.test(item.id)) {
        errors.push(`${kind}: у каждой записи нужны "id" (латиница, цифры, дефис) и "content".`);
        continue;
      }
      const where = `${kind} "${item.id}"`;
      const content = item.content;
      check(isInt(item.position, 0), where, '"position" — целое число от 0.');
      check(isText(content.name), where, '"name" нужно на ru, en и tg.');
      check(kind === 'rooms' ? isText(content.description) : optionalText(content.description), where,
        '"description" нужно на ru, en и tg.');
      if (kind === 'rooms') {
        check(isInt(item.priceTjs, 1), where, '"priceTjs" — целое число сомони больше нуля.');
        check(isInt(item.capacity, 1, 20), where, '"capacity" — от 1 до 20.');
        check(isInt(item.quantity, 0, 1000), where, '"quantity" — от 0 до 1000.');
        check(texts(content.features), where, '"features" — список с текстами на трёх языках.');
      } else {
        check(CATEGORIES.includes(item.category as string), where, `"category" — одно из: ${CATEGORIES.join(', ')}.`);
        check(item.priceTjs === null || isInt(item.priceTjs, 0), where, '"priceTjs" — целое число или null.');
        if (content.priceToTjs !== undefined) {
          check(isInt(item.priceTjs, 0) && isInt(content.priceToTjs, (item.priceTjs as number) + 1), where,
            '"priceToTjs" — целое число больше "priceTjs".');
        }
        check(typeof item.active === 'boolean', where, '"active" — true или false.');
        check(optionalText(content.duration), where, '"duration" — тексты на трёх языках или null.');
        check(optionalText(content.schedule), where, '"schedule" — тексты на трёх языках или null.');
        check(texts(content.conditions), where, '"conditions" — список с текстами на трёх языках.');
        if (content.includedPeople !== undefined || content.extraPersonTjs !== undefined) {
          check(isInt(content.includedPeople, 1) && isInt(content.extraPersonTjs, 0), where,
            '"includedPeople" и "extraPersonTjs" — целые числа.');
        }
        if (content.dishes !== undefined) {
          check(Array.isArray(content.dishes) && content.dishes.every((dish) =>
            isObject(dish) && isText(dish.name) && optionalText(dish.description)), where,
          '"dishes" — список блюд с "name" и "description" на трёх языках.');
        }
      }
    }
  }
  return errors;
}
