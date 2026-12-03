import { AfterViewInit, Directive, ElementRef, Input, OnDestroy, inject } from '@angular/core';
import { ContextHelpService, ContextHelpTip } from './context-help.service';

@Directive({ selector: '[appContextHelp]', standalone: true })
export class ContextHelpDirective implements AfterViewInit, OnDestroy {
  @Input({ required: true }) appContextHelp!: ContextHelpTip;
  private readonly help = inject(ContextHelpService);
  private readonly element = inject(ElementRef<HTMLElement>);
  private unregister?: () => void;
  private readonly used = () => {
    if (this.help.active()?.tip.id === this.appContextHelp.id) this.help.dismiss();
  };
  ngAfterViewInit(): void {
    this.element.nativeElement.addEventListener('click', this.used);
    this.unregister = this.help.register({
      tip: this.appContextHelp,
      element: this.element.nativeElement,
    });
  }
  ngOnDestroy(): void {
    this.element.nativeElement.removeEventListener('click', this.used);
    this.unregister?.();
  }
}
