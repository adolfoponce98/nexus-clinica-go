import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import * as CryptoJS from 'crypto-js';
import { EmployeesComponent } from './employees-tab.component';
import { AuthService } from '../auth/auth.service';
import { OfficeSyncService } from '../auth/office-sync.service';
import { TokenInterceptorService } from '../auth/token-interceptor.service';
import { BillingService } from '../planes/billing.service';
import { SECURITY_CONFIG } from '../config/security.config';
import { defaultEmployeePermissions } from './employee-permission-presets';

function setup() {
  const fetch = vi.fn(async () => ({
    ok: true,
    json: async () => ({
      encryptedData: CryptoJS.AES.encrypt(
        JSON.stringify({ success: true, temporaryPassword: 'New!Password123' }),
        SECURITY_CONFIG.ENCRYPTION_KEY,
      ).toString(),
    }),
  }));
  const offices = [{ idConsultorio: 'office-a', name: 'Centro', codigoConsultorio: '123456' }];
  TestBed.configureTestingModule({
    providers: [
      {
        provide: AuthService,
        useValue: {
          sessionRevision: () => 0,
          getSession: () => ({ email: 'owner', typeUser: 1, sessionToken: 'test-token' }),
          getSucursal: () => offices[0],
          getAllBranches: () => offices,
        },
      },
      { provide: OfficeSyncService, useValue: { updates: new Subject() } },
      { provide: TokenInterceptorService, useValue: { authenticatedFetch: fetch } },
      { provide: BillingService, useValue: { canCreate: () => true } },
    ],
  });
  const c = TestBed.runInInjectionContext(() => new EmployeesComponent());
  const employee = {
    id: 'ana@example.com',
    name: 'Ana',
    email: 'ana@example.com',
    phone: '3312345678',
    role: 'RECEPCIONISTA' as const,
    consultoriosIds: ['office-a'],
    permissions: defaultEmployeePermissions('RECEPCIONISTA'),
  };
  c.empleados.set([employee]);
  c.availableBranches = offices;
  c.editarEmpleado(employee, 0);
  return { c, fetch, employee };
}
describe('employee password reset', () => {
  it('persists a reset immediately using saved employee data, then displays the new password and office codes', async () => {
    const { c, fetch, employee } = setup();
    c.selectedEmpleado()!.name = 'Unsaved edit';
    await c.restaurarPassword();
    expect(fetch).toHaveBeenCalledOnce();
    const body = JSON.parse((fetch.mock.calls[0] as any)[1].body);
    const payload = JSON.parse(
      CryptoJS.AES.decrypt(body.encryptedData, SECURITY_CONFIG.ENCRYPTION_KEY).toString(
        CryptoJS.enc.Utf8,
      ),
    );
    expect(payload.resetPassword).toBe(true);
    expect(payload.name).toBe('Ana');
    expect(payload.permissions).toEqual(employee.permissions);
    expect(c.dialogModal().access).toEqual({
      name: 'Ana',
      email: 'ana@example.com',
      password: 'New!Password123',
      offices: [{ name: 'Centro', code: '123456' }],
    });
    c.cerrarDialog();
    expect(c.dialogModal().access).toBeUndefined();
    expect(c.selectedEmpleado()?.name).toBe('Unsaved edit');
  });
  it('blocks repeated resets while the previous request is running', async () => {
    const { c, fetch } = setup();
    c.isSaving.set(true);
    await c.restaurarPassword();
    expect(fetch).not.toHaveBeenCalled();
  });
  it('does not fabricate a password when the server fails', async () => {
    const { c, fetch } = setup();
    fetch.mockRejectedValueOnce(new Error('Network unavailable'));
    await c.restaurarPassword();
    expect(c.dialogModal().type).toBe('error');
    expect(c.dialogModal().access).toBeUndefined();
    expect(c.isSaving()).toBe(false);
  });
});
