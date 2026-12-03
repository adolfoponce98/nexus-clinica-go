import { ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AdminSubscriptionsComponent } from './admin-subscriptions.component';
import { AuthService } from '../auth/auth.service';
import { ClinicApiService } from '../reporting/clinic-api.service';
import { API_URLS } from '../config/api-urls';
const doctor = {
  id: 'doctor@example.test',
  name: 'Ana',
  email: 'doctor@example.test',
  revision: 3,
  hasStripeSubscription: false,
  entitlements: {
    active: false,
    planName: 'FREE',
    paidThrough: null,
    expiresAt: null,
    source: '',
    status: 'free',
  },
  manual: null,
};
function setup(email = 'ponceadolfo00@gmail.com') {
  const post = vi.fn(
    async (_url: string, _payload: any): Promise<any> => ({
      doctors: [doctor],
      plans: [{ id: 'pro~monthly', title: 'Profesional', months: 1, limits: {} }],
      nextCursor: 'next@example.test',
    }),
  );
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: { getSession: () => ({ email, typeUser: 1 }) } },
      { provide: ClinicApiService, useValue: { post } },
    ],
  });
  const c = TestBed.runInInjectionContext(() => new AdminSubscriptionsComponent());
  const dialog = { showModal: vi.fn(), close: vi.fn() };
  c.editor = new ElementRef(dialog as any);
  return { c, post, dialog };
}
describe('private subscription administration', () => {
  it('does not request global doctor data for an unauthorized account', async () => {
    const { c, post } = setup('another@example.test');
    c.ngOnInit();
    await c.load();
    expect(c.authorized).toBe(false);
    expect(post).not.toHaveBeenCalled();
  });
  it('loads a bounded page and searches loaded names without new service requests', async () => {
    const { c, post } = setup();
    await c.load();
    c.query.set('ana');
    expect(c.visibleDoctors().length).toBe(1);
    expect(post).toHaveBeenCalledOnce();
    c.query.set('no match');
    expect(c.visibleDoctors()).toEqual([]);
  });
  it('opens a review dialog without granting automatically and requires a plan and reason', async () => {
    const { c, post, dialog } = setup();
    await c.load();
    post.mockClear();
    c.open(doctor, 'assign');
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(c.valid()).toBe(false);
    await c.save();
    expect(post).not.toHaveBeenCalled();
  });
  it('retains the same request ID on retry so a completed grant cannot be duplicated', async () => {
    const { c, post, dialog } = setup();
    await c.load();
    c.open(doctor, 'assign');
    c.reason = 'Cortesía de lanzamiento';
    post.mockClear();
    post
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ doctor: { ...doctor, revision: 4 } });
    await c.save();
    expect(c.modalError()).toBe('offline');
    expect(c.selected()).toBe(doctor);
    await c.save();
    expect(post.mock.calls[0][1].requestId).toBe(post.mock.calls[1][1].requestId);
    expect(post.mock.calls[1][1]).toMatchObject({
      action: 'assign',
      revision: 3,
      doctorId: doctor.id,
      planId: 'pro~monthly',
      months: 1,
    });
    expect(c.doctors()[0].revision).toBe(4);
    expect(dialog.close).toHaveBeenCalledOnce();
  });
  it('blocks duplicate clicks and does not close the review while saving', async () => {
    const { c, post, dialog } = setup();
    await c.load();
    c.open(doctor, 'assign');
    c.reason = 'Doctor invitado';
    post.mockClear();
    c.saving.set(true);
    await c.save();
    c.close();
    expect(post).not.toHaveBeenCalled();
    expect(dialog.close).not.toHaveBeenCalled();
  });
  it('revokes only the selected manual grant and uses the latest displayed revision', async () => {
    const { c, post } = setup();
    await c.load();
    c.open(doctor, 'revoke');
    c.reason = 'Retiro de cortesía';
    post.mockResolvedValueOnce({ doctor });
    await c.save();
    const body = post.mock.calls.at(-1)![1];
    expect(body.action).toBe('revoke');
    expect(body.revision).toBe(3);
    expect(body).not.toHaveProperty('planId');
    expect(body).not.toHaveProperty('months');
  });
  it('supports an exact email lookup without scanning every doctor page', async () => {
    const { c, post } = setup();
    await c.load(false, ' DOCTOR@example.test ');
    expect(post).toHaveBeenCalledWith(API_URLS.ADMIN_CLINICA_GO_SUBSCRIPTIONS, {
      action: 'list',
      doctorId: 'doctor@example.test',
      includePlans: true,
    });
  });
});

describe('additional authorized subscription administrator', () => {
  it('allows Erik to load the same private doctor and plan list', async () => {
    const { c, post } = setup('erik.poncemeza@hotmail.com');
    expect(c.authorized).toBe(true);
    await c.load();
    expect(post).toHaveBeenCalledOnce();
    expect(c.doctors()[0].id).toBe(doctor.id);
  });
});
