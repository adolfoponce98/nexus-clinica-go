import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { OfficeHoursEditorComponent } from './office-hours-editor.component';
import { defaultOfficeHours, isOfficeBookingAllowed } from './office-hours';
function setup(value = defaultOfficeHours()) {
  const c = new OfficeHoursEditorComponent();
  c.value = value;
  c.ngOnChanges();
  const emit = vi.fn();
  c.valueChange.subscribe(emit);
  return { c, emit };
}
describe('Per-day clinic schedule', () => {
  it('loads saved differences without emitting or replacing any day', () => {
    const saved = defaultOfficeHours();
    saved.days[2].periods = [{ start: '08:00', end: '17:00' }];
    saved.days[6] = { day: 6, closed: true, periods: [] };
    const before = structuredClone(saved);
    const { c, emit } = setup(saved);
    expect(c.bulkOpen).toBe(false);
    expect(c.day(1).periods[0].start).toBe('07:00');
    expect(c.day(2).periods[0].start).toBe('08:00');
    expect(c.day(6).closed).toBe(true);
    expect(emit).not.toHaveBeenCalled();
    expect(saved).toEqual(before);
  });
  it('edits one day and calendar availability respects only that day', () => {
    const { c, emit } = setup();
    c.day(2).periods = [{ start: '10:00', end: '16:00' }];
    c.emit();
    const value = emit.mock.calls[0][0];
    expect(value.days[1].periods).toEqual([{ start: '07:00', end: '22:00' }]);
    expect(value.days[2].periods).toEqual([{ start: '10:00', end: '16:00' }]);
    expect(isOfficeBookingAllowed({ officeHours: value }, '2026-12-01', '09:00', 60)).toBe(false);
    expect(isOfficeBookingAllowed({ officeHours: value }, '2026-11-30', '09:00', 60)).toBe(true);
    expect(c.error).toBe('');
  });
  it('adds lunch for one day, validates it and can remove the pause', () => {
    const { c, emit } = setup();
    c.addBreak(1);
    expect(c.dayError(1)).toContain('apertura');
    c.day(1).periods[0].end = '13:00';
    c.day(1).periods[1].start = '14:00';
    c.emit();
    const value = emit.mock.lastCall![0];
    expect(isOfficeBookingAllowed({ officeHours: value }, '2026-11-30', '13:00', 30)).toBe(false);
    expect(isOfficeBookingAllowed({ officeHours: value }, '2026-12-01', '13:00', 30)).toBe(true);
    c.removePeriod(1, 1);
    expect(c.day(1).periods).toEqual([{ start: '07:00', end: '22:00' }]);
  });
  it('applies a common schedule explicitly to selected weekdays and preserves other days', () => {
    const saved = defaultOfficeHours();
    saved.days[6].periods = [{ start: '08:00', end: '12:00' }];
    const { c, emit } = setup(saved);
    c.selected = [1, 2, 3, 4, 5];
    c.opening = '09:00';
    c.closing = '18:00';
    c.hasLunch = true;
    c.lunchStart = '13:00';
    c.lunchEnd = '14:00';
    expect(emit).not.toHaveBeenCalled();
    c.applyBulk();
    const value = emit.mock.lastCall![0];
    expect(value.days[1].periods).toEqual([
      { start: '09:00', end: '13:00' },
      { start: '14:00', end: '18:00' },
    ]);
    expect(value.days[5].periods).toEqual(value.days[1].periods);
    expect(value.days[6].periods).toEqual(saved.days[6].periods);
    c.day(1).periods[0].start = '10:00';
    expect(c.day(2).periods[0].start).toBe('09:00');
    expect(c.notice).toContain('5 días');
  });
  it('does not apply invalid common hours and identifies invalid weekdays', () => {
    const { c, emit } = setup();
    c.hasLunch = true;
    c.lunchStart = '06:00';
    c.applyBulk();
    expect(c.bulkError).toContain('dentro');
    expect(emit).not.toHaveBeenCalled();
    c.day(3).periods = [{ start: '15:00', end: '12:00' }];
    expect(c.error).toContain('Miércoles');
    c.day(3).periods = [
      { start: '09:00', end: '13:00' },
      { start: '12:00', end: '17:00' },
    ];
    expect(c.dayError(3)).toContain('superponerse');
  });
  it('closes and reopens days preserving entered hours, and never edits when disabled', () => {
    const { c, emit } = setup();
    c.day(1).periods = [{ start: '09:00', end: '18:00' }];
    c.toggleDay(1, false);
    expect(emit.mock.lastCall![0].days[1].periods).toEqual([]);
    c.value = emit.mock.lastCall![0];
    c.ngOnChanges();
    c.toggleDay(1, true);
    expect(c.day(1).periods).toEqual([{ start: '09:00', end: '18:00' }]);
    c.disabled = true;
    emit.mockClear();
    c.toggleDay(1, false);
    c.applyBulk();
    c.addBreak(1);
    c.removePeriod(1, 0);
    expect(emit).not.toHaveBeenCalled();
    expect(c.day(1).closed).toBe(false);
  });
  it('preserves multiple saved periods and midnight on edits to another day', () => {
    const saved = defaultOfficeHours();
    saved.days[1].periods = [
      { start: '07:00', end: '10:00' },
      { start: '11:00', end: '13:00' },
      { start: '15:00', end: '24:00' },
    ];
    const { c, emit } = setup(saved);
    c.day(2).periods[0].start = '09:00';
    c.emit();
    expect(emit.mock.lastCall![0].days[1].periods).toEqual(saved.days[1].periods);
    expect(c.error).toBe('');
  });
  it('shows individual days by default and opens the bulk editor only when requested', async () => {
    TestBed.configureTestingModule({ imports: [OfficeHoursEditorComponent] });
    const fixture = TestBed.createComponent(OfficeHoursEditorComponent);
    fixture.componentRef.setInput('value', defaultOfficeHours());
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.day-row').length).toBe(7);
    expect(el.querySelector('.bulk-panel')).toBeNull();
    (el.querySelector('.bulk-trigger') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(el.querySelector('.bulk-panel')).not.toBeNull();
  });
});

@Component({
  standalone: true,
  imports: [OfficeHoursEditorComponent],
  template: `<app-office-hours-editor [(value)]="hours" [disabled]="disabled" />`,
})
class HoursHost {
  hours = defaultOfficeHours();
  disabled = false;
}
describe('Editing daily clock controls', () => {
  it('stores manual hour/minute and AM/PM edits through parent binding without changing other days', async () => {
    TestBed.configureTestingModule({ imports: [HoursHost] });
    const fixture = TestBed.createComponent(HoursHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const type = async (label: string, value: string) => {
      const input = fixture.nativeElement.querySelector(
        '[aria-label="' + label + '"]',
      ) as HTMLInputElement;
      expect(input.disabled).toBe(false);
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(input.value).toBe(value);
    };
    await type('Lunes · Apertura 1 · Hora', '09');
    await type('Lunes · Apertura 1 · Minutos', '30');
    await type('Lunes · Cierre 1 · Hora', '06');
    await type('Lunes · Cierre 1 · Minutos', '45');
    (
      fixture.nativeElement.querySelector(
        '[aria-label="Lunes · Cierre 1 · PM"]',
      ) as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.hours.days[1].periods[0]).toEqual({
      start: '09:30',
      end: '18:45',
    });
    expect(fixture.componentInstance.hours.days[2].periods[0]).toEqual({
      start: '07:00',
      end: '22:00',
    });
  });
  it('edits lunch boundaries and applies the common time only on explicit confirmation', async () => {
    TestBed.configureTestingModule({ imports: [HoursHost] });
    const fixture = TestBed.createComponent(HoursHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const click = (selector: string) =>
      (fixture.nativeElement.querySelector(selector) as HTMLButtonElement).click();
    click('.day-row .add-break');
    fixture.detectChanges();
    await fixture.whenStable();
    const type = async (label: string, value: string) => {
      const input = fixture.nativeElement.querySelector(
        '[aria-label="' + label + '"]',
      ) as HTMLInputElement;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
      await fixture.whenStable();
    };
    await type('Lunes · Cierre 1 · Hora', '01');
    await type('Lunes · Cierre 1 · Minutos', '00');
    click('[aria-label="Lunes · Cierre 1 · PM"]');
    fixture.detectChanges();
    await fixture.whenStable();
    await type('Lunes · Apertura 2 · Hora', '02');
    await type('Lunes · Apertura 2 · Minutos', '00');
    click('[aria-label="Lunes · Apertura 2 · PM"]');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.hours.days[1].periods).toEqual([
      { start: '07:00', end: '13:00' },
      { start: '14:00', end: '22:00' },
    ]);
    click('.bulk-trigger');
    fixture.detectChanges();
    await fixture.whenStable();
    await type('Apertura del horario común · Hora', '08');
    expect(fixture.componentInstance.hours.days[1].periods[0].start).toBe('07:00');
    click('.apply-button');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(fixture.componentInstance.hours.days[1].periods[0].start).toBe('08:00');
  });
});
