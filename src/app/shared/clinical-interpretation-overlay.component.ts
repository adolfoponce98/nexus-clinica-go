import {
  AfterViewInit,
  Component,
  NgZone,
  OnDestroy,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { Overlay, OverlayModule, OverlayRef } from '@angular/cdk/overlay';
import { CdkPortal, PortalModule } from '@angular/cdk/portal';
import { LucideAngularModule, Sparkles, FileText, HeartPulse } from 'lucide-angular';
@Component({
  selector: 'app-clinical-interpretation-overlay',
  standalone: true,
  imports: [OverlayModule, PortalModule, LucideAngularModule],
  templateUrl: './clinical-interpretation-overlay.component.html',
  styleUrl: './clinical-interpretation-overlay.component.css',
})
export class ClinicalInterpretationOverlayComponent implements AfterViewInit, OnDestroy {
  @ViewChild(CdkPortal, { static: true }) portal!: CdkPortal;
  private overlay = inject(Overlay);
  private zone = inject(NgZone);
  private ref?: OverlayRef;
  private timer?: ReturnType<typeof setInterval>;
  readonly icons = { Sparkles, FileText, HeartPulse };
  readonly stage = signal(0);
  readonly messages = [
    'Analizando tu dictado…',
    'Separando la información clínica…',
    'Organizando el resumen…',
    'Preparando los campos de tu consulta…',
    'Afinando los detalles…',
    'Un poco más…',
    'Seguimos preparando tu interpretación…',
  ];
  readonly fragments = [0, 1, 2];
  ngAfterViewInit() {
    this.ref = this.overlay.create({
      positionStrategy: this.overlay.position().global().bottom('0').right('0'),
      width: 'min(1520px, 100vw)',
      height: 'min(1120px, 100dvh)',
      scrollStrategy: this.overlay.scrollStrategies.noop(),
      hasBackdrop: false,
    });
    this.ref.attach(this.portal);
    this.ref.overlayElement.style.pointerEvents = 'none';
    this.zone.runOutsideAngular(() => {
      this.timer = setInterval(
        () =>
          this.zone.run(() =>
            this.stage.update((index) => Math.min(index + 1, this.messages.length - 1)),
          ),
        3500,
      );
    });
  }
  ngOnDestroy() {
    if (this.timer !== undefined) clearInterval(this.timer);
    this.ref?.dispose();
  }
}
