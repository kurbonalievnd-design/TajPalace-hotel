import { isProcedure, type Service } from '@/lib/catalog';
import type { Lang } from '@/lib/i18n';
import { isGroupPriced } from '@/lib/requests';
import type { ServiceOption } from './request-form';

/**
 * What a guest can ask for. Overview cards are left out where the things they stand for are listed:
 * the two SPA services, and the massages of the price list.
 */
export const requestOptions = (services: Service[], lang: Lang): ServiceOption[] => {
  const overviews = services.some(isProcedure) ? ['spa', 'massage'] : ['spa'];
  return services.filter((service) => !overviews.includes(service.id)).map((service) => ({
    id: service.id,
    name: service.content.name[lang],
    procedure: isProcedure(service),
    group: isGroupPriced(service) ? {
      priceTjs: service.priceTjs!,
      includedPeople: service.content.includedPeople!,
      extraPersonTjs: service.content.extraPersonTjs ?? 0,
    } : null,
  }));
};
