import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { StripeExpressCheckoutComponent } from './express-checkout.component';
import { StripeElementsService } from '../services/stripe-elements.service';

function harness() {
  const element = { on: vi.fn(), mount: vi.fn(), destroy: vi.fn(), update: vi.fn() };
  const stripeElements = { create: vi.fn(() => element) };
  const stripeElementsService = {
    elements: vi.fn(() => of(stripeElements)),
    mergeOptions: (options?: unknown) => options || {}
  };

  const cmp = new StripeExpressCheckoutComponent(
    stripeElementsService as unknown as StripeElementsService,
    null as never
  );
  cmp.stripeElementRef = { nativeElement: document.createElement('div') };
  cmp.stripe = {} as StripeExpressCheckoutComponent['stripe'];

  return { cmp, element };
}

describe('StripeExpressCheckoutComponent (availablepaymentmethodschange)', () => {
  it('forwards availablepaymentmethodschange events', async () => {
    const { cmp, element } = harness();
    const received: unknown[] = [];
    cmp.availablepaymentmethodschange.subscribe((ev) => received.push(ev));

    await cmp.ngOnInit();

    const calls = element.on.mock.calls.filter((call: unknown[]) => call[0] === 'availablepaymentmethodschange');
    expect(calls).toHaveLength(1);
    const event = {
      elementType: 'expressCheckout',
      paymentMethods: { applePay: { available: false }, googlePay: { available: true } }
    };
    (calls[0][1] as (ev: unknown) => void)(event);
    expect(received).toEqual([event]);
  });
});
