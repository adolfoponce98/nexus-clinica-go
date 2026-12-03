import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { PatientDraftRecoveryService } from './patient-draft-recovery.service';
import { PatientDraftStore } from './patient-draft.store';
describe('patient draft recovery choice', () => {
  function setup(choice: string) {
    const draft = {
      kind: 'patient-identification',
      value: { firstName: 'Ana' },
      tab: 2,
      requestId: 'same-id',
      updatedAt: 123,
    };
    const store = {
        scope: () => 'scope',
        latest: vi.fn(async () => draft),
        load: vi.fn(async () => draft),
        clear: vi.fn(),
      },
      router = { navigate: vi.fn(async () => true) },
      dialogs = { open: vi.fn(() => ({ afterClosed: () => of(choice) })) };
    TestBed.configureTestingModule({
      providers: [
        { provide: PatientDraftStore, useValue: store },
        { provide: Router, useValue: router },
        { provide: MatDialog, useValue: dialogs },
      ],
    });
    return { draft, store, router, dialogs, service: TestBed.inject(PatientDraftRecoveryService) };
  }
  it('discards locally without navigating or submitting a patient', async () => {
    const f = setup('discard');
    await f.service.offerList();
    expect(f.store.clear).toHaveBeenCalledWith(f.draft.kind, 'scope');
    expect(f.router.navigate).not.toHaveBeenCalled();
  });
  it('continues to new registration and restores without asking twice', async () => {
    const f = setup('resume');
    await f.service.offerList();
    expect(f.router.navigate).toHaveBeenCalledWith(['/expediente/nuevo'], {
      queryParams: { reanudar: 1 },
    });
    expect(await f.service.forForm(f.draft.kind, 'scope')).toEqual(f.draft);
    expect(f.dialogs.open).toHaveBeenCalledTimes(1);
    expect(f.store.clear).not.toHaveBeenCalled();
  });
});
