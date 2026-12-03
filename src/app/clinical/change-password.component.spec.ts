import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import * as CryptoJS from 'crypto-js';
import { ChangePasswordComponent } from './change-password.component';
import { AuthService } from '../auth/auth.service';
import { PermissionService } from '../auth/permission.service';
import { ClinicApiService } from '../reporting/clinic-api.service';
import { ThemeService } from '../theme.service';
import { API_URLS } from '../config/api-urls';
import { SECURITY_CONFIG } from '../config/security.config';
function setup(employee = true) {
  const previous = {
    email: 'ana@example.com',
    ...(employee ? { idDoctor: 'doctor@example.com' } : {}),
    mustChangePassword: true,
  };
  const data = { ...previous, mustChangePassword: false, sessionToken: 'fresh-access-token' };
  const auth = {
    getSession: () => previous,
    clearSession: vi.fn(),
    saveSession: vi.fn(),
    initializeEmployeeOffice: vi.fn(),
    login: vi.fn(async () => ({
      ok: true,
      json: async () => ({
        encryptedData: CryptoJS.AES.encrypt(
          JSON.stringify({ success: true, ...data }),
          SECURITY_CONFIG.ENCRYPTION_KEY,
        ).toString(),
      }),
    })),
  };
  const api = {
    post: vi.fn(async (_url: string, _payload: unknown) => ({
      success: true,
      loginContext: { nip: '001234' },
    })),
  };
  const router = { navigate: vi.fn(async () => true) };
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: auth },
      { provide: ClinicApiService, useValue: api },
      { provide: Router, useValue: router },
      { provide: PermissionService, useValue: { firstRoute: () => '/calendario' } },
      { provide: ThemeService, useValue: {} },
    ],
  });
  const c = TestBed.runInInjectionContext(() => new ChangePasswordComponent());
  c.current = 'Temporary!1234';
  c.password = c.confirmation = 'MyNewPassword!2026';
  return { c, auth, api, router, data };
}
describe('mandatory employee password change continuation', () => {
  it('requests a fresh login with the new password and server office code, then opens an authorized screen', async () => {
    const { c, auth, api, router, data } = setup();
    await c.save();
    expect(api.post).toHaveBeenCalledWith(API_URLS.CHANGE_OWN_PASSWORD, {
      currentPassword: 'Temporary!1234',
      newPassword: 'MyNewPassword!2026',
      continueSession: true,
    });
    expect(auth.clearSession).toHaveBeenCalledOnce();
    expect(auth.login).toHaveBeenCalledOnce();
    const [url, encrypted] = auth.login.mock.calls[0] as any;
    expect(url).toBe(API_URLS.LOGINEMPLOYEE);
    expect(
      JSON.parse(
        CryptoJS.AES.decrypt(encrypted, SECURITY_CONFIG.ENCRYPTION_KEY).toString(CryptoJS.enc.Utf8),
      ),
    ).toEqual({ email: 'ana@example.com', nip: '001234', password: 'MyNewPassword!2026' });
    expect(auth.saveSession).toHaveBeenCalledWith({ success: true, ...data });
    expect(auth.initializeEmployeeOffice).toHaveBeenCalledOnce();
    expect(router.navigate).toHaveBeenCalledWith(['/calendario'], { replaceUrl: true });
    expect(c.current + c.password + c.confirmation).toBe('');
    expect(c.busy()).toBe(false);
  });
  it('does not log in or clear the existing session if the password update fails', async () => {
    const { c, api, auth, router } = setup();
    api.post.mockRejectedValueOnce(new Error('Contraseña actual incorrecta'));
    await c.save();
    expect(auth.login).not.toHaveBeenCalled();
    expect(auth.clearSession).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(c.passwordChanged()).toBe(false);
    expect(c.error()).toContain('actual incorrecta');
  });
  it('keeps an updated password distinct from a failed automatic login and prevents resubmission', async () => {
    const { c, auth, api, router } = setup();
    auth.login.mockRejectedValueOnce(new Error('offline'));
    await c.save();
    expect(c.passwordChanged()).toBe(true);
    expect(c.error()).toContain('ya se actualizó');
    expect(auth.saveSession).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    c.current = 'MyNewPassword!2026';
    c.password = c.confirmation = 'AnotherNewPassword!2026';
    await c.save();
    expect(api.post).toHaveBeenCalledOnce();
    await c.goToLogin();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { reason: 'password-changed' },
      replaceUrl: true,
    });
  });
  it('retains the existing owner password-change flow', async () => {
    const { c, auth, api, router } = setup(false);
    await c.save();
    expect(api.post.mock.calls[0][1]).not.toHaveProperty('continueSession');
    expect(auth.login).not.toHaveBeenCalled();
    expect(router.navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { reason: 'password-changed' },
      replaceUrl: true,
    });
  });
  it('never uses the old session if the server does not supply a valid office code', async () => {
    const { c, auth, api } = setup();
    api.post.mockResolvedValueOnce({ success: true, loginContext: { nip: 'not-valid' } });
    await c.save();
    expect(auth.login).not.toHaveBeenCalled();
    expect(auth.saveSession).not.toHaveBeenCalled();
    expect(c.passwordChanged()).toBe(true);
  });
});
