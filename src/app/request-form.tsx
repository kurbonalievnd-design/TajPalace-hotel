'use client';

import { useActionState, useCallback, useState, type FocusEvent } from 'react';
import { addDays, datesAreValid, fixShortYear, MAX_DAYS_AHEAD } from '@/lib/dates';
import { dict, fill } from '@/lib/dict';
import type { Lang } from '@/lib/i18n';
import { saunaTotal, type GroupPrice } from '@/lib/pricing';
import { requestAction, type FormState } from './actions';
import { DateInput } from './date-input';
import { Price } from './price';

const START: FormState = { attempt: 0 };

export interface ServiceOption {
  id: string;
  name: string;
  /** A massage from the price list: needs a date and a time. */
  procedure: boolean;
  /** Set when the price depends on how many people come. */
  group: GroupPrice | null;
}

const ErrorNote = ({ text }: { text?: string }) =>
  text ? <p className="note error wide" role="alert">{text}</p> : null;

function ServiceFields({ lang, todayDate, services, rate, fixed, massage, initial }: {
  lang: Lang; todayDate: string; services: ServiceOption[]; rate: number | null; fixed: boolean; massage: boolean;
  initial: { service: string; date: string; time: string; people: string };
}) {
  const t = dict(lang);
  const [serviceId, setServiceId] = useState(initial.service);
  const [startDate] = useState(fixShortYear(initial.date));
  const [date, setDate] = useState(startDate);
  const [people, setPeople] = useState(initial.people);
  const service = services.find((candidate) => candidate.id === serviceId) ?? services[0];
  const group = service.group;
  const timeNeeded = !!group || service.procedure;
  const procedures = services.filter((option) => option.procedure);
  const others = services.filter((option) => !option.procedure);
  const choices = (list: ServiceOption[]) => list.map((option) => <option key={option.id} value={option.id}>{option.name}</option>);
  const count = Number(people);

  const leave = useCallback((event: FocusEvent<HTMLInputElement>) => {
    const fixedDate = fixShortYear(event.currentTarget.value);
    if (fixedDate !== event.currentTarget.value) event.currentTarget.value = fixedDate;
    setDate(fixedDate);
  }, []);

  return (
    <>
      {fixed ? <input type="hidden" name="service" value={service.id} /> : (
        <label className="wide">{massage ? t.reqProcedure : t.reqService}
          {/* In the massage form nothing is chosen for the guest: an empty choice cannot be sent. */}
          <select name="service" required value={massage && service.id !== serviceId ? '' : service.id}
            onChange={(event) => setServiceId(event.currentTarget.value)}>
            {massage ? <><option value="" disabled>{t.chooseProcedure}</option>{choices(services)}</> : (
              <>
                {procedures.length > 0 && <optgroup label={t.navMassage}>{choices(procedures)}</optgroup>}
                {choices(others)}
              </>
            )}
          </select>
        </label>
      )}
      <label>{t.reqDate}
        <DateInput name="date" required={timeNeeded} min={todayDate} max={addDays(todayDate, MAX_DAYS_AHEAD)}
          defaultValue={startDate} onBlur={leave} />
      </label>
      <label>{t.reqTime}<input type="time" name="time" required={timeNeeded} defaultValue={initial.time} /></label>
      <ErrorNote text={date && !datesAreValid(date, '', todayDate) ? t.errors.date : undefined} />
      {group && (
        <>
          <label className="wide">{t.reqPeople}
            <input type="number" name="people" required min={1} max={100} value={people}
              onChange={(event) => setPeople(event.currentTarget.value)} />
          </label>
          <div className="wide estimate" aria-live="polite">
            {Number.isInteger(count) && count >= 1 && count <= 100 ? (
              <>
                <span>{fill(t.saunaTotal, { n: count })}</span>
                <Price tjs={saunaTotal(count, group)} rate={rate} lang={lang} />
              </>
            ) : <span className="muted">{t.errors.people}</span>}
          </div>
        </>
      )}
    </>
  );
}

export function RequestForm({ lang, todayDate, services, rate, initialService, fixed = false, massage = false }: {
  lang: Lang; todayDate: string; services: ServiceOption[]; rate: number | null; initialService?: string; fixed?: boolean;
  massage?: boolean;
}) {
  const t = dict(lang);
  const [state, action, pending] = useActionState(requestAction, START);
  const value = (key: string) => state.values?.[key] ?? '';

  return (
    <form action={action}>
      <input type="hidden" name="lang" value={lang} />
      <fieldset key={state.attempt}>
        <ErrorNote text={state.error} />
        <p className="wide muted">{t.reqNotConfirmed}</p>
        <ServiceFields lang={lang} todayDate={todayDate} services={services} rate={rate} fixed={fixed}
          massage={massage}
          initial={{
            service: value('service') || initialService || (massage ? '' : services[0].id),
            date: value('date'), time: value('time'), people: value('people') || '2',
          }} />
        <label>{t.name}<input name="name" required maxLength={100} autoComplete="name" defaultValue={value('name')} /></label>
        <label>{t.phone}<input type="tel" name="phone" required autoComplete="tel" defaultValue={value('phone')} /></label>
        <label className="wide">{t.email}<input type="email" name="email" required autoComplete="email" defaultValue={value('email')} /></label>
        <label className="trap" aria-hidden="true">Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
        <label className="wide">{t.reqComment}<textarea name="comment" rows={3} maxLength={1000} defaultValue={value('comment')} /></label>
        <div className="wide">
          <button disabled={pending}>{pending ? t.sending : t.reqSubmit}</button>
        </div>
      </fieldset>
    </form>
  );
}
