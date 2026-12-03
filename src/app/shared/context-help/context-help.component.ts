import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  effect,
  inject,
  signal,
} from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import { LucideAngularModule, MousePointer2, X, ArrowRight } from 'lucide-angular';
import { ContextHelpService } from './context-help.service';

@Component({
  selector: 'app-context-help',
  standalone: true,
  imports: [A11yModule, LucideAngularModule],
  template: `
    @if (help.active(); as target) {
      <svg class="shade" aria-hidden="true" [attr.viewBox]="'0 0 ' + width() + ' ' + height()">
        <path
          [attr.d]="backdrop()"
          fill="#06152b"
          fill-opacity="0.66"
          fill-rule="evenodd"
          style="pointer-events: fill"
        />
        <rect
          [attr.x]="spot().x"
          [attr.y]="spot().y"
          [attr.width]="spot().w"
          [attr.height]="spot().h"
          rx="18"
          fill="none"
          stroke="#63d6d4"
          stroke-width="2"
        />
        <defs>
          <marker
            id="clinic-help-arrow"
            markerWidth="8"
            markerHeight="8"
            refX="6"
            refY="3"
            orient="auto"
          >
            <path d="M0,0 L6,3 L0,6" fill="none" stroke="#63d6d4" stroke-width="1.5" />
          </marker>
        </defs>
        <path
          [attr.d]="arrow()"
          fill="none"
          stroke="#63d6d4"
          stroke-width="3"
          stroke-linecap="round"
          marker-end="url(#clinic-help-arrow)"
        />
      </svg>
      <section
        class="help-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="context-help-title"
        aria-describedby="context-help-description"
        cdkTrapFocus
        [cdkTrapFocusAutoCapture]="true"
        (keydown.escape)="close($event)"
        [style.left.px]="card().x"
        [style.top.px]="card().y"
        [style.width.px]="card().w"
      >
        <button class="close" type="button" aria-label="Cerrar ayuda" (click)="help.dismiss()">
          <lucide-icon [img]="icons.X" size="18" />
        </button>
        <span class="eyebrow"
          ><lucide-icon [img]="icons.MousePointer2" size="16" />GUÍA RÁPIDA</span
        >
        <h2 id="context-help-title">{{ target.tip.title }}</h2>
        <p id="context-help-description">{{ target.tip.description }}</p>
        <button type="button" class="understood" (click)="help.dismiss()">
          Entendido <lucide-icon [img]="icons.ArrowRight" size="16" />
        </button>
        <small>Puedes volver a ver las ayudas desde el icono ? del encabezado.</small>
      </section>
    }
  `,
  styleUrl: './context-help.component.css',
})
export class ContextHelpComponent implements AfterViewInit, OnDestroy {
  readonly help = inject(ContextHelpService);
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly icons = { MousePointer2, X, ArrowRight };
  readonly spot = signal({ x: 0, y: 0, w: 0, h: 0 });
  readonly card = signal({ x: 0, y: 0, w: 320 });
  readonly arrow = signal('');
  readonly backdrop = signal('');
  readonly width = signal(0);
  readonly height = signal(0);
  private frame = 0;
  private observer?: MutationObserver;
  private resize?: ResizeObserver;
  private destroyed = false;
  private observedTarget?: HTMLElement;
  private observedCard?: Element;
  constructor() {
    effect(() => {
      this.help.revision();
      this.schedule();
    });
  }
  private readonly schedule = () => {
    if (this.destroyed || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.position();
    });
  };
  ngAfterViewInit(): void {
    // A body-level host avoids clipping by page containers and sticky headers.
    document.body.appendChild(this.host.nativeElement);
    this.observer = new MutationObserver((records) => {
      if (
        records.some(
          (record) =>
            !this.host.nativeElement.contains(record.target) ||
            [...record.addedNodes].some(
              (node) => node instanceof HTMLElement && node.matches('.help-card'),
            ),
        )
      )
        this.schedule();
    });
    this.observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['class', 'style', 'disabled', 'hidden', 'aria-disabled', 'open'],
    });
    if (typeof ResizeObserver !== 'undefined') {
      this.resize = new ResizeObserver(this.schedule);
      this.resize.observe(document.body);
    }
    window.addEventListener('resize', this.schedule);
    window.addEventListener('scroll', this.schedule, true);
    this.schedule();
  }
  private position(): void {
    this.help.refresh();
    const target = this.help.active();
    if (!target) {
      if (this.observedTarget) this.resize?.unobserve(this.observedTarget);
      if (this.observedCard) this.resize?.unobserve(this.observedCard);
      this.observedTarget = undefined;
      this.observedCard = undefined;
      return;
    }
    const r = target.element.getBoundingClientRect();
    const w = innerWidth,
      h = innerHeight;
    this.width.set(w);
    this.height.set(h);
    this.spot.set({ x: r.left - 7, y: r.top - 7, w: r.width + 14, h: r.height + 14 });
    const sx = r.left - 7,
      sy = r.top - 7,
      sw = r.width + 14,
      sh = r.height + 14;
    this.backdrop.set(`M0 0H${w}V${h}H0Z M${sx} ${sy}H${sx + sw}V${sy + sh}H${sx}Z`);
    const helpCard = this.host.nativeElement.querySelector('.help-card');
    if (helpCard !== this.observedCard) {
      if (this.observedCard) this.resize?.unobserve(this.observedCard);
      if (helpCard) this.resize?.observe(helpCard);
      this.observedCard = helpCard || undefined;
    }
    const cw = Math.min(340, w - 32);
    const ch =
      this.host.nativeElement.querySelector('.help-card')?.getBoundingClientRect().height || 250;
    const below = h - r.bottom >= ch + 65;
    const x = Math.max(16, Math.min(w - cw - 16, r.left + r.width / 2 - cw / 2));
    const y = Math.max(16, Math.min(h - ch - 16, below ? r.bottom + 65 : r.top - ch - 65));
    this.card.set({ x, y, w: cw });
    const endX = Math.max(16, Math.min(w - 16, r.left + r.width / 2));
    const endY = below ? r.bottom + 12 : r.top - 12;
    const startY = below ? y - 5 : y + ch + 5;
    this.arrow.set(
      `M ${x + cw / 2} ${startY} Q ${endX - 35} ${(startY + endY) / 2} ${endX} ${endY}`,
    );
    if (target.element !== this.observedTarget) {
      if (this.observedTarget) this.resize?.unobserve(this.observedTarget);
      this.resize?.observe(target.element);
      this.observedTarget = target.element;
    }
  }
  close(event: Event): void {
    event.stopPropagation();
    this.help.dismiss();
  }
  ngOnDestroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.frame);
    this.observer?.disconnect();
    this.resize?.disconnect();
    window.removeEventListener('resize', this.schedule);
    window.removeEventListener('scroll', this.schedule, true);
    this.host.nativeElement.remove();
  }
}
