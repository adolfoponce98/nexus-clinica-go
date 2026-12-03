import { TestBed } from '@angular/core/testing';
import { ClinicalInterpretationOverlayComponent } from './clinical-interpretation-overlay.component';
describe('Clinical interpretation animation', () => {
  afterEach(() => vi.useRealTimers());
  it('shows a nonmodal corner overlay without taking focus or locking scrolling', () => {
    TestBed.configureTestingModule({ imports: [ClinicalInterpretationOverlayComponent] });
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const fixture = TestBed.createComponent(ClinicalInterpretationOverlayComponent);
    fixture.detectChanges();
    expect(document.activeElement).toBe(opener);
    const screen = document.querySelector('.clinical-interpretation-screen') as HTMLElement;
    expect(screen).not.toBeNull();
    expect(screen.getAttribute('role')).toBe('region');
    expect(screen.hasAttribute('aria-modal')).toBe(false);
    expect(document.documentElement.classList.contains('cdk-global-scrollblock')).toBe(false);
    expect((screen.closest('.cdk-overlay-pane') as HTMLElement).style.pointerEvents).toBe('none');
    expect(screen.textContent).toContain('Analizando tu dictado');
    expect(screen.textContent).not.toMatch(/\d+\s*%/);
    expect(screen.querySelectorAll('.liquid').length).toBe(3);
    expect(fixture.nativeElement.contains(screen)).toBe(false);
    fixture.destroy();
    expect(document.querySelector('.clinical-interpretation-screen')).toBeNull();
    opener.remove();
  });
  it('changes waiting messages locally and releases the message timer', () => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ imports: [ClinicalInterpretationOverlayComponent] });
    const fixture = TestBed.createComponent(ClinicalInterpretationOverlayComponent);
    fixture.detectChanges();
    vi.advanceTimersByTime(3500);
    fixture.detectChanges();
    expect(fixture.componentInstance.stage()).toBe(1);
    expect(document.querySelector('.message-frame')?.textContent).toContain(
      'Separando la información clínica',
    );
    vi.advanceTimersByTime(35000);
    fixture.detectChanges();
    const stage = fixture.componentInstance.stage();
    expect(stage).toBe(fixture.componentInstance.messages.length - 1);
    fixture.destroy();
    vi.advanceTimersByTime(10000);
    expect(fixture.componentInstance.stage()).toBe(stage);
  });
});
