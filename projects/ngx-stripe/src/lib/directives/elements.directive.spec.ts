import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { StripeElementsDirective } from './elements.directive';
import { StripeElementsService } from '../services/stripe-elements.service';

function harness(updateResult: unknown) {
  const stripeElements = { update: vi.fn(() => Promise.resolve(updateResult)) };
  const stripeElementsService = { elements: vi.fn(() => of(stripeElements)) };
  const directive = new StripeElementsDirective(stripeElementsService as unknown as StripeElementsService);
  directive.stripe = {} as StripeElementsDirective['stripe'];
  return { directive, stripeElements };
}

function optionsChange(previousValue: object, currentValue: object) {
  return { elementsOptions: { previousValue, currentValue, firstChange: false, isFirstChange: () => false } };
}

describe('StripeElementsDirective elements.update()', () => {
  afterEach(() => vi.restoreAllMocks());

  it('warns in dev mode when Stripe resolves the update with an error (stripe-js 10.5+)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { directive, stripeElements } = harness({ error: { message: 'Invalid locale' } });
    await directive.ngOnInit();

    directive.elementsOptions = { locale: 'xx' } as never;
    await directive.ngOnChanges(optionsChange({ locale: 'en' }, { locale: 'xx' }) as never);
    await Promise.resolve();
    await Promise.resolve();

    expect(stripeElements.update).toHaveBeenCalledWith({ locale: 'xx' });
    expect(warn).toHaveBeenCalledWith('[ngx-stripe] elements.update() failed:', 'Invalid locale');
  });

  it('stays quiet when the update succeeds', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { directive } = harness({});
    await directive.ngOnInit();

    directive.elementsOptions = { locale: 'es' } as never;
    await directive.ngOnChanges(optionsChange({ locale: 'en' }, { locale: 'es' }) as never);
    await Promise.resolve();
    await Promise.resolve();

    expect(warn).not.toHaveBeenCalled();
  });

  it('returns Stripe\'s promise from update()', async () => {
    const { directive } = harness({ error: { message: 'nope' } });
    expect(directive.update({})).toBeNull();
    await directive.ngOnInit();
    await expect(directive.update({ locale: 'es' })).resolves.toEqual({ error: { message: 'nope' } });
  });
});
