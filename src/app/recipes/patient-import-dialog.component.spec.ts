import { TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { PatientImportDialogComponent } from './patient-import-dialog.component';
import { validatePatientImportFiles } from './patient-import-files';
import { AuthService } from '../auth/auth.service';
import { ClinicApiService } from '../reporting/clinic-api.service';
import { BillingService } from '../planes/billing.service';
import { CreationAccessService } from '../planes/creation-access.service';
import { PermissionService } from '../auth/permission.service';
import { API_URLS } from '../config/api-urls';
function setup() {
  let office = 'office';
  const api = {
    branchId: () => office,
    post: vi.fn(
      async (url: string, payload: any): Promise<any> =>
        url === API_URLS.EXTRACTEXPEDIENT
          ? {
              form: { firstName: 'Ana', paternalSurname: 'Prueba', birthDate: '1990-01-01' },
              externalRecordNumber: 'HOSP-12',
              warnings: [],
            }
          : {
              patientId: payload.requestId,
              numeroDeExpediente: 'EXP-123456-2026-11-30-000 / HOSP-12',
              patient: {
                idPaciente: payload.requestId,
                fichaDeIdentificacion: { nombreCompleto: 'Ana Prueba' },
                numeroDeExpediente: 'EXP / HOSP-12',
              },
            },
    ),
  };
  const auth = {
    getSession: () => ({ email: 'doctor', typeUser: 1 }),
    getSucursal: () => ({ name: 'Consultorio' }),
    getCachedPatients: () => [],
    saveCachedPatients: vi.fn(),
  };
  const ref = { close: vi.fn() };
  TestBed.configureTestingModule({
    providers: [
      { provide: ClinicApiService, useValue: api },
      { provide: AuthService, useValue: auth },
      { provide: MatDialogRef, useValue: ref },
      { provide: Router, useValue: { navigate: vi.fn() } },
      { provide: BillingService, useValue: { allows: () => true, refresh: async () => {} } },
      { provide: CreationAccessService, useValue: { allow: () => true } },
      { provide: PermissionService, useValue: { can: () => true } },
    ],
  });
  return {
    c: TestBed.runInInjectionContext(() => new PatientImportDialogComponent()),
    api,
    auth,
    ref,
    setOffice: (id: string) => (office = id),
  };
}
describe('Patient record import', () => {
  it('accepts up to three photos or one PDF, rejects mixed and oversized selections', () => {
    const img = new File(['photo'], 'photo.jpg', { type: 'image/jpeg' });
    const pdf = new File(['%PDF-'], 'record.pdf', { type: 'application/pdf' });
    expect(() => validatePatientImportFiles([img, img, img])).not.toThrow();
    expect(() => validatePatientImportFiles([pdf])).not.toThrow();
    for (const files of [
      [img, img, img, img],
      [pdf, img],
      [pdf, pdf],
      [new File(['x'], 'file.txt', { type: 'text/plain' })],
    ])
      expect(() => validatePatientImportFiles(files)).toThrow();
    expect(() =>
      validatePatientImportFiles([{ type: 'image/jpeg', size: 6 * 1024 * 1024 } as File]),
    ).toThrow();
    expect(() =>
      validatePatientImportFiles(
        [1, 2, 3].map(() => ({ type: 'image/jpeg', size: 4 * 1024 * 1024 }) as File),
      ),
    ).toThrow();
  });
  it('extracts once into a preview without registering a patient and blocks requests after office changes', async () => {
    const { c, api, setOffice } = setup();
    c.files.set([{ file: new File(['photo'], 'p.jpg', { type: 'image/jpeg' }), preview: '' }]);
    await c.extract();
    expect(c.proposal()?.form.firstName).toBe('Ana');
    expect(c.externalRecordNumber).toBe('HOSP-12');
    expect(api.post.mock.calls.map((call) => call[0])).toEqual([API_URLS.EXTRACTEXPEDIENT]);
    setOffice('other');
    await c.extract();
    expect(c.error()).toContain('cambiaron');
    expect(api.post).toHaveBeenCalledTimes(1);
  });
  it('requires confirmation, keeps an idempotent save ID and separates demographics from clinical data', async () => {
    const { c, api, auth } = setup();
    const form = {
      firstName: 'Ana',
      paternalSurname: 'Prueba',
      birthDate: '1990-01-01',
      familyBackground: { diabetes: true },
      familyBackgroundDetails: 'Madre',
      clinicalCore: { familyHistory: 'Madre con diabetes' },
    };
    await c.save(form);
    expect(api.post).not.toHaveBeenCalled();
    c.confirmed = true;
    c.externalRecordNumber = 'HOSP-12';
    await c.save(form);
    const payload = api.post.mock.calls[0][1];
    expect(payload.externalRecordNumber).toBe('HOSP-12');
    expect(payload.generalIdentificationData.familyBackground).toBeUndefined();
    expect(payload.generalIdentificationData.clinicalCore).toBeUndefined();
    expect(payload.hereditaryFamilyBackground.selections).toEqual({ diabetes: true });
    expect(payload.clinicalCore.familyHistory).toBe('Madre con diabetes');
    expect(c.created()).toBeTruthy();
    expect(auth.saveCachedPatients).toHaveBeenCalledOnce();
    await c.save(form);
    expect(api.post).toHaveBeenCalledTimes(1);
  });
  it('retains the same request ID after a network failure so retry cannot create two patients', async () => {
    const { c, api } = setup();
    c.confirmed = true;
    api.post.mockRejectedValueOnce(new Error('Sin conexión'));
    await c.save({ firstName: 'Ana' });
    expect(c.created()).toBeNull();
    expect(c.error()).toBe('Sin conexión');
    await c.save({ firstName: 'Ana' });
    expect(api.post.mock.calls[0][1].requestId).toBe(api.post.mock.calls[1][1].requestId);
  });
});
