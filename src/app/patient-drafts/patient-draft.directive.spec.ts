import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormGroup, FormControl, ReactiveFormsModule } from '@angular/forms';
import { PatientDraftDirective } from './patient-draft.directive';
import { PatientDraftRecoveryService } from './patient-draft-recovery.service';
@Component({
  standalone: true,
  imports: [ReactiveFormsModule, PatientDraftDirective],
  template: `<section
    [formGroup]="form"
    appPatientDraft
    [draftEnabled]="enabled"
    [draftTab]="tab()"
    (draftTabChange)="tab.set($event)"
  >
    <input formControlName="firstName" />
  </section>`,
})
class Host {
  enabled = true;
  tab = signal(1);
  form = new FormGroup({
    firstName: new FormControl(''),
    familyBackground: new FormGroup({ diabetes: new FormControl(false) }),
  });
}
describe('patient form draft lifecycle', () => {
  function setup(draft: any = null, enabled = true) {
    const recovery = {
      forForm: vi.fn(async () => draft),
      save: vi.fn(async () => {}),
      error: signal(''),
      store: { scope: () => 'scope', clear: vi.fn() },
    };
    TestBed.configureTestingModule({
      providers: [{ provide: PatientDraftRecoveryService, useValue: recovery }],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.enabled = enabled;
    fixture.detectChanges();
    return { fixture, recovery };
  }
  it('saves text and background selections while editing and on changing the tab without HTTP requests', async () => {
    const { fixture, recovery } = setup();
    await fixture.whenStable();
    fixture.componentInstance.form.patchValue({
      firstName: 'Ana',
      familyBackground: { diabetes: true },
    });
    fixture.componentInstance.tab.set(3);
    fixture.detectChanges();
    expect(recovery.save).toHaveBeenLastCalledWith(
      expect.objectContaining({
        tab: 3,
        value: { firstName: 'Ana', familyBackground: { diabetes: true } },
      }),
      'scope',
    );
    expect(recovery.store.clear).not.toHaveBeenCalled();
  });
  it('restores the correct fields and tab, and clears only after explicit successful completion', async () => {
    const { fixture, recovery } = setup({
      value: { firstName: 'Ana', familyBackground: { diabetes: true } },
      tab: 4,
      requestId: 'same-request',
    });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.form.getRawValue()).toEqual({
      firstName: 'Ana',
      familyBackground: { diabetes: true },
    });
    expect(fixture.componentInstance.tab()).toBe(4);
    const directive = fixture.debugElement
      .query(By.directive(PatientDraftDirective))
      .injector.get(PatientDraftDirective);
    expect(directive.requestId).toBe('same-request');
    expect(recovery.store.clear).not.toHaveBeenCalled();
    directive.complete();
    expect(recovery.store.clear).toHaveBeenCalledWith('patient-identification', 'scope');
    const count = recovery.save.mock.calls.length;
    fixture.componentInstance.form.patchValue({ firstName: 'Otro' });
    fixture.destroy();
    expect(recovery.save.mock.calls.length).toBe(count);
  });
});

describe('Import preview draft isolation', () => {
  it('does not recover or persist regular patient drafts when disabled', async () => {
    const recovery = {
      forForm: vi.fn(),
      save: vi.fn(),
      error: signal(''),
      store: { scope: vi.fn(), clear: vi.fn() },
    };
    TestBed.configureTestingModule({
      imports: [Host],
      providers: [{ provide: PatientDraftRecoveryService, useValue: recovery }],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.enabled = false;
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.form.patchValue({ firstName: 'Importado' });
    fixture.componentInstance.form.markAsDirty();
    fixture.destroy();
    expect(recovery.forForm).not.toHaveBeenCalled();
    expect(recovery.save).not.toHaveBeenCalled();
    expect(recovery.store.clear).not.toHaveBeenCalled();
  });
});
