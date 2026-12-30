import { EventEmitter } from '@angular/core';
import { describe, expect, it, vi } from 'vitest';

import { StripeCardComponent } from './card.component';
import { StripeCardNumberComponent } from './card-number.component';
import { StripeIssuingCardNumberDisplayComponent } from './issuing-card-number.component';
import { StripeElementsService } from '../services/stripe-elements.service';

function fakes() {
  const element = { on: vi.fn(), mount: vi.fn(), destroy: vi.fn(), update: vi.fn() };
  const elements = { create: vi.fn(() => element) };
  const service = { mergeOptions: (options?: unknown) => options || {} } as unknown as StripeElementsService;
  const cdr = { detectChanges: vi.fn() } as never;
  return { element, elements, service, cdr };
}

function expectForwarded(
  element: { on: { mock: { calls: unknown[][] } } },
  emitter: EventEmitter<any>,
  eventType: string,
  event: unknown
) {
  const received: unknown[] = [];
  emitter.subscribe((ev: unknown) => received.push(ev));
  const calls = element.on.mock.calls.filter((call) => call[0] === eventType);
  expect(calls).toHaveLength(1);
  (calls[0][1] as (ev: unknown) => void)(event);
  expect(received).toEqual([event]);
}

function mountTarget() {
  return { nativeElement: document.createElement('div') };
}

describe('Card Element events', () => {
  it('forwards loaderror and networkschange', () => {
    const { element, elements, service, cdr } = fakes();
    const cmp = new StripeCardComponent(cdr, service, null as never);
    cmp.stripeElementRef = mountTarget();
    cmp.elements = elements as never;
    (cmp as any).createElement({});

    expectForwarded(element, cmp.loaderror, 'loaderror', { elementType: 'card', error: { message: 'x' } });
    expectForwarded(element, cmp.networkschange, 'networkschange', { elementType: 'card' });
  });
});

describe('Card Number Element events', () => {
  it('forwards loaderror and networkschange', () => {
    const { element, elements, service } = fakes();
    const cmp = new StripeCardNumberComponent(service, null as never, null as never);
    cmp.stripeElementRef = mountTarget();
    cmp.elements = elements as never;
    (cmp as any).setupElement('elements');

    expectForwarded(element, cmp.loaderror, 'loaderror', { elementType: 'cardNumber', error: { message: 'x' } });
    expectForwarded(element, cmp.networkschange, 'networkschange', { elementType: 'cardNumber' });
  });
});

describe('Issuing Card Number Display events', () => {
  it('forwards ready', () => {
    const { element, elements, service, cdr } = fakes();
    const cmp = new StripeIssuingCardNumberDisplayComponent(cdr, service, null as never);
    cmp.stripeElementRef = mountTarget();
    cmp.elements = elements as never;
    (cmp as any).createElement({});

    expectForwarded(element, cmp.ready, 'ready', { elementType: 'issuingCardNumberDisplay' });
  });
});
