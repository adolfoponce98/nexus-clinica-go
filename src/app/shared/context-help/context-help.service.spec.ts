import { TestBed } from '@angular/core/testing';
import { ContextHelpService, ContextHelpTarget } from './context-help.service';
import { AuthService } from '../../auth/auth.service';

describe('contextual help persistence and availability', () => {
  let session: { email: string; idDoctor?: string };
  let help: ContextHelpService;
  const elements: HTMLElement[] = [];
  function target(id = 'new-patient'): ContextHelpTarget {
    const element = document.createElement('button');
    element.textContent = 'Crear';
    document.body.appendChild(element);
    elements.push(element);
    vi.spyOn(element, 'getBoundingClientRect').mockReturnValue({
      x: 100,
      y: 100,
      left: 100,
      top: 100,
      right: 250,
      bottom: 145,
      width: 150,
      height: 45,
      toJSON: () => ({}),
    });
    return { element, tip: { id, title: 'Crear paciente', description: 'Ayuda' } };
  }
  beforeEach(() => {
    session = { email: 'help-test@example.com' };
    TestBed.configureTestingModule({
      providers: [{ provide: AuthService, useValue: { getSession: () => session } }],
    });
    help = TestBed.inject(ContextHelpService);
    help.replay();
  });
  afterEach(() => {
    help.replay();
    elements.splice(0).forEach((element) => element.remove());
    vi.restoreAllMocks();
  });
  it('keeps a closed tip dismissed after navigating back and recreating the service', () => {
    const t = target();
    const remove = help.register(t);
    help.refresh();
    expect(help.active()).toBe(t);
    help.dismiss();
    remove();
    const next = TestBed.runInInjectionContext(() => new ContextHelpService());
    next.register(target());
    next.refresh();
    expect(next.active()).toBeNull();
  });
  it('replays dismissed tips explicitly and resets later steps too', () => {
    const t = target('consultation-dictation');
    help.register(t);
    help.refresh();
    help.dismiss();
    help.refresh();
    expect(help.active()).toBeNull();
    help.replay();
    expect(help.active()).toBe(t);
  });
  it('does not carry one account dismissal to a different account', () => {
    help.register(target());
    help.refresh();
    help.dismiss();
    session = { email: 'another-help-test@example.com' };
    help.replay();
    help.refresh();
    expect(help.active()).not.toBeNull();
    session = { email: 'help-test@example.com' };
    help.refresh();
    expect(help.active()).toBeNull();
  });
  it('skips disabled controls and shows them when enabled without consuming the tip', () => {
    const t = target();
    (t.element as HTMLButtonElement).disabled = true;
    help.register(t);
    help.refresh();
    expect(help.active()).toBeNull();
    (t.element as HTMLButtonElement).disabled = false;
    help.refresh();
    expect(help.active()).toBe(t);
  });
  it('does not display a tip over another dialog and restores it after that dialog closes', () => {
    const t = target();
    help.register(t);
    const backdrop = document.createElement('div');
    backdrop.className = 'cdk-overlay-backdrop';
    document.body.appendChild(backdrop);
    elements.push(backdrop);
    help.refresh();
    expect(help.active()).toBeNull();
    backdrop.remove();
    help.refresh();
    expect(help.active()).toBe(t);
  });
  it('cleans up targets on navigation and ignores detached buttons', () => {
    const t = target();
    const remove = help.register(t);
    help.refresh();
    remove();
    expect(help.active()).toBeNull();
    help.refresh();
    expect(help.active()).toBeNull();
    const detached = target();
    help.register(detached);
    detached.element.remove();
    help.refresh();
    expect(help.active()).toBeNull();
  });
  it('never invokes the action being explained', () => {
    const t = target();
    const save = vi.fn();
    t.element.addEventListener('click', save);
    help.register(t);
    help.refresh();
    help.dismiss();
    help.replay();
    expect(save).not.toHaveBeenCalled();
  });
});
