import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { BirthDateInputComponent } from './birth-date-input.component';
@Component({
  standalone: true,
  imports: [ReactiveFormsModule, BirthDateInputComponent],
  template: `<app-birth-date-input [formControl]="date" maxDate="2026-11-29" />`,
})
class Host {
  date = new FormControl('', Validators.required);
}
const clipboard = (text: string) =>
  ({
    clipboardData: { getData: () => text },
    preventDefault: vi.fn(),
  }) as unknown as ClipboardEvent;
describe('Birth date entry', () => {
  it('writes digits without separators into the existing ISO form value and rejects impossible/future dates', async () => {
    TestBed.configureTestingModule({ imports: [Host] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    const inputs = fixture.nativeElement.querySelectorAll('input') as NodeListOf<HTMLInputElement>;
    for (const [index, value] of ['29', '02', '2000'].entries()) {
      inputs[index].value = value;
      inputs[index].dispatchEvent(new Event('input'));
    }
    expect(fixture.componentInstance.date.value).toBe('2000-02-29');
    expect(fixture.componentInstance.date.valid).toBe(true);
    inputs[2].value = '2001';
    inputs[2].dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.date.hasError('birthDate')).toBe(true);
    fixture.componentInstance.date.setValue('2026-11-30');
    fixture.detectChanges();
    expect(fixture.componentInstance.date.hasError('birthDate')).toBe(true);
    fixture.componentInstance.date.disable();
    fixture.detectChanges();
    expect([...inputs].every((input) => input.disabled)).toBe(true);
  });
  it('accepts pasted dates, restores existing values without emitting and clears incomplete dates', () => {
    const c = new BirthDateInputComponent();
    c.maxDate = '2026-11-29';
    const change = vi.fn();
    c.registerOnChange(change);
    c.writeValue('1988-04-09');
    expect(change).not.toHaveBeenCalled();
    expect([c.day, c.month, c.year]).toEqual(['09', '04', '1988']);
    c.paste(clipboard('15021990'));
    expect(change).toHaveBeenLastCalledWith('1990-02-15');
    c.paste(clipboard('9/4/1988'));
    expect(change).toHaveBeenLastCalledWith('1988-04-09');
    c.input('year', { target: { value: '' } } as unknown as Event);
    expect(change).toHaveBeenLastCalledWith('');
    expect(c.validate()).toEqual({ birthDate: true });
  });
  it('opens without choosing a birth date and selects a day only after direct year/month navigation', () => {
    const c = new BirthDateInputComponent();
    c.maxDate = '2026-11-29';
    const change = vi.fn();
    c.registerOnChange(change);
    c.toggle();
    expect(c.opened).toBe(true);
    expect(change).not.toHaveBeenCalled();
    c.yearChanged('1990');
    c.monthChanged('1');
    expect(c.cells().filter(Boolean)).toHaveLength(28);
    c.choose('1990-02-15');
    expect(change).toHaveBeenCalledWith('1990-02-15');
    expect(c.opened).toBe(false);
    c.choose('2027-01-01');
    expect(change).toHaveBeenCalledTimes(1);
    c.monthChanged('11');
    c.yearChanged('2026');
    expect(c.viewMonth.getMonth()).toBe(10);
    expect(c.canShift(1)).toBe(false);
  });
});
