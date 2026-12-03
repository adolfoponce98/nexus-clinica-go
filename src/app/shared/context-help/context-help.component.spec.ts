import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../auth/auth.service';
import { ContextHelpService } from './context-help.service';
import { ContextHelpComponent } from './context-help.component';
import { ContextHelpDirective } from './context-help.directive';

@Component({
  standalone: true,
  imports: [ContextHelpDirective],
  template: `<button
    [appContextHelp]="{ id: 'new-patient', title: 'Crear', description: 'Paciente' }"
    (click)="actions = actions + 1"
  >
    Nuevo paciente
  </button>`,
})
class TestPage {
  actions = 0;
}

describe('contextual help overlay and real controls', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(() => 1),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { getSession: () => ({ email: 'overlay-help-test@example.com' }) },
        },
      ],
    });
    TestBed.inject(ContextHelpService).replay();
  });
  afterEach(() => {
    TestBed.inject(ContextHelpService).replay();
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });
  function setup() {
    const page = TestBed.createComponent(TestPage);
    page.detectChanges();
    const button = page.nativeElement.querySelector('button') as HTMLButtonElement;
    vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({
      x: 80,
      y: 120,
      left: 80,
      top: 120,
      right: 240,
      bottom: 170,
      width: 160,
      height: 50,
      toJSON: () => ({}),
    });
    page.nativeElement.removeAttribute('id');
    document.body.appendChild(page.nativeElement);
    const overlay = TestBed.createComponent(ContextHelpComponent);
    overlay.detectChanges();
    (overlay.componentInstance as any).position();
    overlay.detectChanges();
    return { page, button, overlay, help: TestBed.inject(ContextHelpService) };
  }
  it('mounts outside clipping containers and renders a spotlight, arrow and accessible close action', () => {
    const f = setup();
    expect(f.overlay.nativeElement.parentElement).toBe(document.body);
    expect(f.overlay.nativeElement.querySelector('[role="dialog"]')?.textContent).toContain(
      'Crear',
    );
    expect(f.overlay.componentInstance.arrow()).toContain('M ');
    expect(f.overlay.componentInstance.backdrop()).toContain('M73 113');
    f.overlay.nativeElement.querySelector('[aria-label="Cerrar ayuda"]').click();
    f.help.refresh();
    expect(f.help.active()).toBeNull();
  });
  it('allows the highlighted real button to act once and dismisses its help', () => {
    const f = setup();
    expect(f.help.active()?.element).toBe(f.button);
    f.button.click();
    expect(f.page.componentInstance.actions).toBe(1);
    f.help.refresh();
    expect(f.help.active()).toBeNull();
  });
  it('removes its body-level host and registered target on destruction', () => {
    const f = setup();
    const host = f.overlay.nativeElement;
    f.overlay.destroy();
    f.page.destroy();
    expect(host.isConnected).toBe(false);
    f.help.refresh();
    expect(f.help.active()).toBeNull();
  });
});
