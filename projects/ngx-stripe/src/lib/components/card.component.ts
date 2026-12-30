import { CommonModule } from '@angular/common';
import {
  Component,
  Input,
  ViewChild,
  ElementRef,
  EventEmitter,
  Output,
  OnInit,
  OnChanges,
  SimpleChanges,
  OnDestroy,
  ContentChild,
  TemplateRef,
  Optional,
  ChangeDetectorRef
} from '@angular/core';
import { Subscription } from 'rxjs';

import {
  StripeElementsOptions,
  StripeCardElementOptions,
  StripeCardElement,
  StripeElements,
  StripeCardElementChangeEvent,
  StripeCardElementUpdateOptions,
  StripeError
} from '@stripe/stripe-js';

import { NgxStripeElementLoadingTemplateDirective } from '../directives/stripe-element-loading-template.directive';
import { StripeElementsDirective } from '../directives/elements.directive';

import { StripeServiceInterface } from '../interfaces/stripe-instance.interface';

import { StripeElementsService } from '../services/stripe-elements.service';

import { destroyStripeElement } from '../util/destroy-stripe-element.util';
import {
  CARD_ELEMENT_CREATE_ONLY_KEYS,
  createOnlyCheck,
  omitCreateOnlyOptions
} from '../util/update-options.util';

@Component({
  selector: 'ngx-stripe-card',
  standalone: true,
  template: `
    <div class="field" #stripeElementRef>
      @if (state !== 'ready' && loadingTemplate) {
        <ng-container [ngTemplateOutlet]="loadingTemplate" />
      }
    </div>
  `,
  imports: [CommonModule]
})
export class StripeCardComponent implements OnInit, OnChanges, OnDestroy {
  @ContentChild(NgxStripeElementLoadingTemplateDirective, { read: TemplateRef })
  loadingTemplate?: TemplateRef<NgxStripeElementLoadingTemplateDirective>;
  @ViewChild('stripeElementRef') public stripeElementRef!: ElementRef;
  element!: StripeCardElement;

  @Input() containerClass!: string;
  @Input() options!: Partial<StripeCardElementOptions>;
  @Input() elementsOptions!: StripeElementsOptions;
  @Input() stripe!: StripeServiceInterface;

  @Output() load = new EventEmitter<StripeCardElement>();

  @Output() blur = new EventEmitter<void>();
  @Output() change = new EventEmitter<StripeCardElementChangeEvent>();
  @Output() focus = new EventEmitter<void>();
  @Output() ready = new EventEmitter<void>();
  @Output() escape = new EventEmitter<void>();
  @Output() loaderror = new EventEmitter<{ elementType: 'card'; error: StripeError }>();
  /** Emits when the card networks the Element can offer change, e.g. for co-badged cards. */
  @Output() networkschange = new EventEmitter<{ elementType: 'card' }>();

  elements!: StripeElements;
  state: 'notready' | 'starting' | 'ready' = 'notready';
  private elementsSubscription!: Subscription;
  private createOnly = createOnlyCheck('Card Element', 'card-elements');

  constructor(
    private cdr: ChangeDetectorRef,
    public stripeElementsService: StripeElementsService,
    @Optional() private elementsProvider: StripeElementsDirective
  ) {}

  async ngOnChanges(changes: SimpleChanges) {
    this.state = 'starting';
    let updateElements = false;

    if (!this.elementsProvider && (changes.elementsOptions || changes.stripe || !this.elements)) {
      this.elements = (await this.stripeElementsService.elements(this.stripe, this.elementsOptions).toPromise())!;
      updateElements = true;
    }

    const options = this.stripeElementsService.mergeOptions(this.options, this.containerClass);
    if (changes.options || changes.containerClass || !this.element || updateElements) {
      if (this.element && !updateElements) {
        this.update(options);
      } else if (this.elements && updateElements) {
        this.createElement(options);
      }
    }
  }

  async ngOnInit() {
    const options = this.stripeElementsService.mergeOptions(this.options, this.containerClass);

    if (this.elementsProvider) {
      this.elementsSubscription = this.elementsProvider.elements.subscribe((elements) => {
        this.elements = elements;
        this.createElement(options);
      });
    } else if (this.state === 'notready') {
      this.state = 'starting';

      this.elements = (await this.stripeElementsService.elements(this.stripe).toPromise())!;
      this.createElement(options);
    }
  }

  ngOnDestroy() {
    if (this.elementsSubscription) {
      this.elementsSubscription.unsubscribe();
    }
    destroyStripeElement(this.element);
  }

  update(options: StripeCardElementUpdateOptions) {
    this.element.update(omitCreateOnlyOptions(options, CARD_ELEMENT_CREATE_ONLY_KEYS, this.createOnly));
  }

  /**
   * @deprecated
   */
  getCard() {
    return this.element;
  }

  private createElement(options: Partial<StripeCardElementOptions> = {}) {
    this.state = 'ready';
    this.cdr.detectChanges();

    destroyStripeElement(this.element);

    this.element = this.elements.create('card', options);
    this.createOnly = createOnlyCheck('Card Element', 'card-elements', options);
    this.element.on('change', (ev) => this.change.emit(ev));
    this.element.on('blur', () => this.blur.emit());
    this.element.on('focus', () => this.focus.emit());
    this.element.on('ready', () => this.ready.emit());
    this.element.on('escape', () => this.escape.emit());
    this.element.on('loaderror', (ev) => this.loaderror.emit(ev));
    this.element.on('networkschange', (ev) => this.networkschange.emit(ev));

    this.element.mount(this.stripeElementRef.nativeElement);

    this.load.emit(this.element);
  }
}
