// What the hotel has stated about itself.
export const HOTEL = {
  name: 'Taj Palace Hotel & Spa',
  email: 'tajpalace2026@gmail.com',
  mobile: '+992 17 341 71 71',
  landline: '+992 48 701 71 71',
  stars: 4,
  street: 'Mirzo Tursunzoda Street 21B',
  city: 'Dushanbe',
  country: 'TJ',
  address: {
    ru: 'ул. Мирзо Турсунзаде, 21Б, Душанбе, Таджикистан',
    en: 'Mirzo Tursunzoda Street 21B, Dushanbe, Tajikistan',
    tg: 'кӯчаи Мирзо Турсунзода 21Б, Душанбе, Тоҷикистон',
  },
};

export const telHref = (phone: string) => `tel:${phone.replace(/\s+/g, '')}`;
