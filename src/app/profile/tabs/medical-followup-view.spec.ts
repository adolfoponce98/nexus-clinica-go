import { TestBed } from '@angular/core/testing';
import { MedicalFollowupViewComponent } from './medical-followup-view';
import { FollowupVisibilityService } from '../../expediente/shared-followup/followup-visibility.service';
import { defaultFollowupVisibility } from '../../expediente/shared-followup/followup-visibility';
import { PermissionService } from '../../auth/permission.service';
describe('Clinical form customization', () => {
  it('loads persisted flags, keeps Consulta fixed and saves real specialty preferences', async () => {
    const initial = defaultFollowupVisibility();
    initial.tabs.clinical = false;
    const settings = { load: vi.fn(async () => initial), save: vi.fn(async () => {}) };
    TestBed.configureTestingModule({
      imports: [MedicalFollowupViewComponent],
      providers: [
        { provide: FollowupVisibilityService, useValue: settings },
        { provide: PermissionService, useValue: { can: () => true } },
      ],
    });
    const fixture = TestBed.createComponent(MedicalFollowupViewComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const c = fixture.componentInstance;
    expect(c.config.tabs.clinical).toBe(false);
    expect(
      fixture.nativeElement.querySelector('[aria-label="Mostrar pestaña Consulta"]'),
    ).toBeNull();
    expect(
      fixture.nativeElement.querySelector('[aria-label="Mostrar Resumen médico"]').disabled,
    ).toBe(true);
    const select = fixture.nativeElement.querySelector('select');
    select.value = 'TRAUM';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(c.groups.length).toBeGreaterThan(0);
    const field = c.groups[0].fields[0];
    c.toggle(field.key, false);
    await c.save();
    expect(settings.save).toHaveBeenCalledWith(
      expect.objectContaining({ fields: expect.objectContaining({ [field.key]: false }) }),
    );
    expect(c.notice()).toContain('Configuración guardada');
    expect(initial.fields[field.key]).toBeUndefined();
  });
  it('keeps unsaved edits after a failed save', async () => {
    TestBed.configureTestingModule({
      imports: [MedicalFollowupViewComponent],
      providers: [
        {
          provide: FollowupVisibilityService,
          useValue: {
            load: async () => defaultFollowupVisibility(),
            save: async () => {
              throw new Error('Sin conexión');
            },
          },
        },
        { provide: PermissionService, useValue: { can: () => true } },
      ],
    });
    const fixture = TestBed.createComponent(MedicalFollowupViewComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const c = fixture.componentInstance;
    c.toggle('treatment', false);
    await c.save();
    expect(c.dirty).toBe(true);
    expect(c.config.fields['treatment']).toBe(false);
    expect(c.error()).toBe('Sin conexión');
    expect(c.loadFailed()).toBe(false);
  });
});
