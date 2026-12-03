import { TestBed } from '@angular/core/testing';
import { OfficeRequirementService } from './office-requirement.service';
import { AuthService } from './auth.service';
import { CreationAccessService } from '../planes/creation-access.service';
import { BillingService } from '../planes/billing.service';
import { MatDialog } from '@angular/material/dialog';
describe('office creation prerequisite', () => {
  let branches: any[];
  beforeEach(() => {
    branches = [];
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { getAllBranches: () => branches } },
        { provide: BillingService, useValue: { canCreate: () => true } },
        { provide: MatDialog, useValue: { open: vi.fn() } },
      ],
    });
  });
  it('reopens the notice after dismissal until a valid office exists', () => {
    const gate = TestBed.inject(OfficeRequirementService);
    expect(gate.requireOffice()).toBe(false);
    expect(gate.requested()).toBe(true);
    gate.requested.set(false);
    expect(gate.requireOffice()).toBe(false);
    expect(gate.requested()).toBe(true);
    branches = [{ id: 'disabled', active: false }];
    expect(gate.requireOffice()).toBe(false);
    branches = [{ idConsultorio: 'real-office', active: true }];
    gate.requested.set(false);
    expect(gate.requireOffice()).toBe(true);
    expect(gate.requested()).toBe(false);
  });
  it('blocks patients, employees and services but allows creating the first office', () => {
    const access = TestBed.inject(CreationAccessService);
    expect(access.allow('patients')).toBe(false);
    expect(access.allow('employees')).toBe(false);
    expect(access.allow('services')).toBe(false);
    expect(access.allow('offices')).toBe(true);
    branches = [{ id: 'new-office' }];
    expect(access.allow('patients')).toBe(true);
    expect(access.allow('employees')).toBe(true);
    expect(access.allow('services')).toBe(true);
  });
});
