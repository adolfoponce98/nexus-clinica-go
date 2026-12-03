import { TestBed } from '@angular/core/testing';
import { FollowupVisibilityService } from './followup-visibility.service';
import { defaultFollowupVisibility, customizationGroups } from './followup-visibility';
import { FollowupVitalsComponent } from './followup-vitals.component';
import { SpecialtyFieldsComponent } from './specialty-fields.component';
import { AuthService } from '../../auth/auth.service';
import { ClinicApiService } from '../../reporting/clinic-api.service';
import { API_URLS } from '../../config/api-urls';
describe('Follow-up visibility', () => {
  it('caches within one account, saves remotely and reloads after account changes', async () => {
    let email = 'doctor';
    const settings = defaultFollowupVisibility();
    settings.tabs.clinical = false;
    const api = { post: vi.fn(async () => ({ resources: { followupSettings: { settings } } })) };
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: { getSession: () => ({ email }) } },
        { provide: ClinicApiService, useValue: api },
      ],
    });
    const service = TestBed.inject(FollowupVisibilityService);
    await Promise.all([service.load(), service.load()]);
    await service.load();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(service.value.tabs.clinical).toBe(false);
    const changed = defaultFollowupVisibility();
    changed.fields['treatment'] = false;
    await service.save(changed);
    expect(api.post).toHaveBeenLastCalledWith(API_URLS.UPDATE_DOCTOR_PROFILE, {
      followupVisibility: changed,
    });
    email = 'other';
    expect(service.value.fields['treatment']).toBeUndefined();
    await service.load();
    expect(api.post).toHaveBeenCalledTimes(3);
  });
  it('hides configured vitals without deleting their values', async () => {
    TestBed.configureTestingModule({ imports: [FollowupVitalsComponent] });
    const fixture = TestBed.createComponent(FollowupVitalsComponent);
    fixture.componentInstance.value = { weight: 72, systolic: 120, diastolic: 80 };
    const config = defaultFollowupVisibility();
    config.fields = { 'vitals.weight': false, 'vitals.systolic': false };
    fixture.componentInstance.visibility = config;
    fixture.detectChanges();
    await fixture.whenStable();
    const text = fixture.nativeElement.textContent;
    expect(text).not.toContain('Sistólica');
    expect(text).toContain('Diastólica');
    expect(text).not.toContain('Peso');
    expect(fixture.componentInstance.value).toEqual({ weight: 72, systolic: 120, diastolic: 80 });
  });
  it('uses the actual specialty catalog and filters fields, table columns and map tools', () => {
    const c = new SpecialtyFieldsComponent();
    c.code = 'PED';
    c.visibility = defaultFollowupVisibility();
    const table = customizationGroups('PED')
      .flatMap((g: any) => g.fields)
      .find((f: any) => f.key.includes('.vaccines.'));
    expect(table).toBeTruthy();
    c.visibility.fields[table.key] = false;
    const group = c.groups.flatMap((g: any) => g.fields).find((f: any) => f.key === 'vaccines');
    expect(group.columns.some((col: any) => table.key.endsWith('.' + col.key))).toBe(false);
    c.code = 'TRAUM';
    c.visibility.fields['specialty.TRAUM.widget.bodyMap'] = false;
    expect(c.widgetVisible('bodyMap')).toBe(false);
    const first = c.groups[0].fields[0].key;
    c.visibility.fields['specialty.TRAUM.' + first] = false;
    expect(c.groups.flatMap((g: any) => g.fields).some((f: any) => f.key === first)).toBe(false);
  });
});
