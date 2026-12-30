// Starting content of the catalog, taken only from what the hotel has stated.
// It fills an empty database once; after that the database is the source of truth
// (see "Цены и тексты" in README.md). `null` means "not known yet" and is shown as such.
import type { Room, Service } from './catalog';

const same = (ru: string, en: string, tg: string) => ({ ru, en, tg });

const BREAKFAST = same('Завтрак включён', 'Breakfast included', 'Субҳона дохил аст');

export const ROOMS_SEED: Room[] = [
  {
    // QUANTITY IS A PLACEHOLDER (10, 6, 2): the hotel has not said how many rooms of each category it has.
    id: 'standard', position: 1, priceTjs: 650, capacity: 2, quantity: 10,
    content: {
      name: same('Стандарт', 'Standard Room', 'Стандартӣ'),
      description: same(
        'Номер для одного или двух гостей: две отдельные кровати или одна большая. Завтрак входит в стоимость.',
        'A room for one or two guests with two separate beds or one large bed. Breakfast is included.',
        'Ҳуҷра барои як ё ду меҳмон: ду кати алоҳида ё як кати калон. Субҳона ба нарх дохил аст.'),
      features: [
        same('Две отдельные кровати или одна большая', 'Twin beds or one large bed', 'Ду кати алоҳида ё як кати калон'),
        BREAKFAST,
        same('Wi-Fi', 'Wi-Fi', 'Wi-Fi'),
        same('Телевизор', 'Television', 'Телевизор'),
        same('Холодильник', 'Fridge', 'Яхдон'),
        same('Халат', 'Bathrobe', 'Хилъати ҳаммом'),
        same('Тапочки', 'Slippers', 'Шиппак'),
        same('Электрический чайник', 'Electric kettle', 'Чойники барқӣ'),
      ],
    },
  },
  {
    // The id stays "deluxe" so that bookings made earlier keep their room.
    id: 'deluxe', position: 2, priceTjs: 900, capacity: 3, quantity: 6,
    content: {
      name: same('Полулюкс', 'Semi-Lux Room', 'Нимлюкс'),
      description: same(
        'Номер категории «полулюкс», до трёх гостей. Завтрак входит в стоимость. Остальные характеристики уточняются.',
        'A semi-lux room for up to three guests. Breakfast is included. Further details are to be announced.',
        'Ҳуҷраи нимлюкс то се меҳмон. Субҳона ба нарх дохил аст. Тафсилоти дигар муайян карда мешавад.'),
      features: [BREAKFAST],
    },
  },
  {
    id: 'suite', position: 3, priceTjs: 1100, capacity: 4, quantity: 2,
    content: {
      name: same('Люкс', 'Lux Room', 'Люкс'),
      description: same(
        'Номер до четырёх гостей с диваном, двумя санузлами, душем и ванной. Завтрак входит в стоимость.',
        'A room for up to four guests with a sofa, two bathrooms, a shower and a bath. Breakfast is included.',
        'Ҳуҷра то чор меҳмон бо диван, ду ҳоҷатхона, душ ва ванна. Субҳона ба нарх дохил аст.'),
      features: [
        same('Душ', 'Shower', 'Душ'),
        same('Ванна', 'Bath', 'Ванна'),
        same('Два санузла', 'Two bathrooms', 'Ду ҳоҷатхона'),
        same('Диван', 'Sofa', 'Диван'),
        BREAKFAST,
      ],
    },
  },
];

const service = (
  id: string, category: Service['category'], position: number,
  content: Pick<Service['content'], 'name' | 'description'> & Partial<Service['content']>,
  priceTjs: number | null = null,
): Service => ({
  id, category, position, priceTjs, active: true,
  content: { duration: null, schedule: null, conditions: [], ...content },
});

// The approved massage price list. Durations are not known; only the two cupping procedures are described.
const massage = (
  id: string, position: number, name: ReturnType<typeof same>, priceTjs: number,
  more: Partial<Service['content']> = {},
) => service(`massage-${id}`, 'massage', 100 + position, { name, description: null, ...more }, priceTjs);

const MASSAGES: Service[] = [
  massage('wellness', 1, same('Общеоздоровительный массаж', 'General Health-Improving Massage', 'Массажи умумисиҳатӣ'), 400),
  massage('scrub', 2, same('Скрабирование тела', 'Body Scrub / Body Polish', 'Скраби бадан'), 400),
  massage('acupressure', 3, same('Точечный массаж', 'Acupressure Massage', 'Массажи нуқтагӣ'), 450),
  massage('sports', 4, same('Спортивный массаж', 'Sports Massage', 'Массажи варзишӣ'), 500),
  massage('thai', 5, same('Тайский массаж', 'Thai Massage', 'Массажи тайландӣ'), 750),
  massage('cupping', 6, same('Вакуумный баночный массаж', 'Cupping Massage', 'Массажи вакуумӣ бо банкаҳо'), 600, {
    description: same(
      'Самостоятельная процедура с использованием банок. Может применяться статическая или динамическая техника.',
      'A standalone treatment with cups. A static or a dynamic technique may be used.',
      'Муолиҷаи мустақил бо истифодаи банкаҳо. Метавонад техникаи статикӣ ё динамикӣ истифода шавад.'),
  }),
  massage('fire', 7, same('Огнетерапия', 'Fire Therapy', 'Оташтерапия'), 700),
  massage('foot', 8, same('Массаж ног', 'Foot Massage', 'Массажи пойҳо'), 550),
  massage('relax', 9, same('Релакс-массаж', 'Relaxation Massage', 'Массажи оромбахш'), 800),
  massage('classic', 10, same('Классический мягкий массаж', 'Classic Gentle Massage', 'Массажи классикии мулоим'), 450),
  massage('manual-cups', 11, same('Ручной массаж с применением банок', 'Manual Massage with Cupping', 'Массажи дастӣ бо истифодаи банкаҳо'), 500, {
    description: same(
      'Ручной массаж, в который дополнительно включается применение вакуумных банок.',
      'A manual massage that also includes the use of vacuum cups.',
      'Массажи дастӣ, ки ба он иловатан истифодаи банкаҳои вакуумӣ дохил мешавад.'),
  }),
  massage('complex', 12, same('Комплексный массаж', 'Complex Massage', 'Массажи комплексӣ'), 1200),
  massage('sugaring', 13, same('Шугаринг', 'Sugaring', 'Шугаринг'), 900, { priceToTjs: 1000 }),
];

export const SERVICES_SEED: Service[] = [
  service('massage', 'massage', 1, {
    name: same('Массаж', 'Massage', 'Массаж'),
    description: same(
      'Массаж в отеле. Выберите процедуру в прайс-листе и отправьте заявку на запись.',
      'Massage at the hotel. Choose a treatment from the price list and send a booking request.',
      'Массаж дар меҳмонхона. Муолиҷаро аз номгӯи нархҳо интихоб карда, дархост фиристед.'),
  }),
  service('spa', 'spa', 2, {
    name: same('SPA и велнес', 'SPA & Wellness', 'SPA ва велнес'),
    description: same(
      'Два отдельных направления: сухой SPA и мокрый SPA.',
      'Two separate offerings: Dry SPA and Wet SPA.',
      'Ду самти алоҳида: SPA-и хушк ва SPA-и тар.'),
  }),
  service('dry-spa', 'spa', 3, {
    name: same('Сухой SPA', 'Dry SPA', 'SPA-и хушк'),
    description: same(
      'Состав процедур и подробности уточняются.',
      'Treatments and details are to be announced.',
      'Таркиби муолиҷаҳо ва тафсилот муайян карда мешавад.'),
  }),
  service('wet-spa', 'spa', 4, {
    name: same('Мокрый SPA', 'Wet SPA', 'SPA-и тар'),
    description: same(
      'Состав процедур и подробности уточняются.',
      'Treatments and details are to be announced.',
      'Таркиби муолиҷаҳо ва тафсилот муайян карда мешавад.'),
  }),
  service('sauna', 'sauna', 5, {
    name: same('Сауна', 'Sauna', 'Сауна'),
    description: same(
      'Сауна для компании: базовая стоимость за группу до пяти человек и доплата за каждого следующего.',
      'A sauna for your group: one price for up to five people and a surcharge for each additional person.',
      'Сауна барои гурӯҳ: як нарх то панҷ нафар ва иловапулӣ барои ҳар нафари навбатӣ.'),
    conditions: [
      same('Подготовка сауны занимает примерно 1–2 часа', 'Preparing the sauna takes about 1–2 hours', 'Омода кардани сауна тақрибан 1–2 соат вақт мегирад'),
      same('Стоимость предварительная', 'The price is preliminary', 'Нарх пешакист'),
    ],
    includedPeople: 5,
    extraPersonTjs: 100,
  }, 400),
  service('breakfast', 'dining', 6, {
    name: same('Завтрак', 'Breakfast', 'Субҳона'),
    description: same(
      'Завтрак входит в стоимость проживания.',
      'Breakfast is included in the room price.',
      'Субҳона ба нархи ҳуҷра дохил аст.'),
    schedule: same('08:00–10:00', '08:00–10:00', '08:00–10:00'),
    includedInStay: true,
  }),
  service('restaurant', 'dining', 7, {
    name: same('Ресторан', 'Restaurant', 'Тарабхона'),
    description: same(
      'Описание ресторана и меню появятся позже.',
      'The restaurant description and menu will be added later.',
      'Тавсифи тарабхона ва меню баъдтар илова мешавад.'),
    dishes: [],
  }),
  service('other', 'other', 8, {
    name: same('Другие услуги отеля', 'Other hotel services', 'Хизматрасониҳои дигари меҳмонхона'),
    description: same(
      'Нужна другая услуга? Напишите нам, что требуется.',
      'Need something else? Tell us what you are looking for.',
      'Хизмати дигар лозим аст? Ба мо нависед, ки чӣ лозим.'),
  }),
  ...MASSAGES,
];
