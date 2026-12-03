import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PlansComponent } from './planes.component';
import { BillingService } from './billing.service';
import { ClinicApiService } from '../reporting/clinic-api.service';
function setup(months = 12, active = true, render = false) {
  const plans = [1, 3, 6, 12].map((period) => ({
    id: `plus-${period}`,
    kind: 'subscription',
    title: 'PLUS',
    interval: 'month',
    intervalCount: period,
    amount: 125000 * period,
    available: true,
    benefits: [],
  }));
  const state = signal<any>({
    active,
    planId: `plus-${months}`,
    planName: 'PLUS',
    source: 'manual',
    hasStripeSubscription: false,
    aiCredits: 0,
    expiresAt: new Date(Date.now() + 86400000 * 365).toISOString(),
  });
  const billing = {
    state,
    active: () => state().active,
    canManage: signal(true),
    accept: (incoming: any) => state.set(incoming),
  };
  const api = {
    post: vi.fn(async () => ({ subscriptions: plans, entitlements: state(), canManage: true })),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: BillingService, useValue: billing },
      { provide: ClinicApiService, useValue: api },
    ],
  });
  const fixture = render ? TestBed.createComponent(PlansComponent) : undefined;
  const c = fixture?.componentInstance || TestBed.runInInjectionContext(() => new PlansComponent());
  if (!render) c.plans.set(plans);
  return { c, plans, state, api, fixture };
}
describe('active plan highlighting and initial period selection', () => {
  for (const months of [1, 3, 6, 12]) {
    it(`opens the current subscription period: ${months} months`, () => {
      const { c, plans } = setup(months);
      TestBed.tick();
      expect(c.selectedInterval()).toBe(months);
      expect(c.category()).toBe('subscription');
      expect(c.visiblePlans().map((p) => p.id)).toEqual([`plus-${months}`]);
      expect(plans.filter((p) => c.isCurrentPlan(p)).length).toBe(1);
    });
  }
  it('also handles a yearly price expressed as one year', () => {
    const { c, plans } = setup();
    c.plans.set(
      plans.map((plan) =>
        plan.id === 'plus-12' ? { ...plan, interval: 'year', intervalCount: 1 } : plan,
      ),
    );
    TestBed.tick();
    expect(c.selectedInterval()).toBe(12);
  });
  it('selects the active period when billing arrives after the catalogue', () => {
    const { c, state } = setup(12, false);
    TestBed.tick();
    expect(c.selectedInterval()).toBe(1);
    state.update((value) => ({ ...value, active: true }));
    TestBed.tick();
    expect(c.selectedInterval()).toBe(12);
  });
  it('does not override a user exploring other periods or credits after initial selection', () => {
    const { c, state } = setup();
    TestBed.tick();
    c.selectedInterval.set(3);
    c.category.set('credits');
    state.update((value) => ({ ...value, aiCredits: 100 }));
    TestBed.tick();
    expect(c.selectedInterval()).toBe(3);
    expect(c.category()).toBe('credits');
  });
  it('keeps the monthly default and does not highlight an expired subscription', () => {
    const { c, plans } = setup(12, false);
    TestBed.tick();
    expect(c.selectedInterval()).toBe(1);
    expect(plans.some((plan) => c.isCurrentPlan(plan))).toBe(false);
  });
  it('renders the active card and selects Annual accessibly for a courtesy plan', async () => {
    const { fixture } = setup(12, true, true);
    fixture!.detectChanges();
    await fixture!.whenStable();
    fixture!.detectChanges();
    const root = fixture!.nativeElement as HTMLElement;
    const card = root.querySelector('article.active-plan');
    expect(card?.getAttribute('aria-current')).toBe('true');
    expect(card?.textContent).toContain('Tu suscripción está activa');
    expect(card?.textContent).toContain('Acceso vigente hasta');
    expect(
      root.querySelector('[aria-label="Periodo de contratación"] [aria-pressed="true"]')
        ?.textContent,
    ).toContain('Anual');
  });
});
