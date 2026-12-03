import { OfficeTimeInputComponent } from './office-time-input.component';
import { SimpleChange, ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
const input = (value: string) => ({ target: { value } }) as unknown as Event;
function load(c: OfficeTimeInputComponent, value: string) {
  c.value = value;
  c.ngOnChanges({ value: new SimpleChange('', value, true) });
}
describe('Manual office time and clock', () => {
  it('converts 12-hour AM/PM entry to the stored 24-hour format including noon and midnight', () => {
    const c = new OfficeTimeInputComponent();
    const emit = vi.fn();
    c.valueChange.subscribe(emit);
    load(c, '07:13');
    expect([c.hour, c.minute, c.meridiem]).toEqual(['07', '13', 'AM']);
    c.input('hour', input('9'));
    c.input('minute', input('30'));
    c.setPeriod('PM');
    expect(emit).toHaveBeenLastCalledWith('21:30');
    c.input('hour', input('12'));
    c.input('minute', input('00'));
    expect(emit).toHaveBeenLastCalledWith('12:00');
    c.setPeriod('AM');
    expect(emit).toHaveBeenLastCalledWith('00:00');
    c.allowMidnight = true;
    c.setPeriod('AM');
    expect(emit).toHaveBeenLastCalledWith('24:00');
    load(c, '24:00');
    expect([c.hour, c.minute, c.meridiem]).toEqual(['12', '00', 'AM']);
  });
  it('keeps incomplete/invalid input editable and accepts a pasted full time', () => {
    const c = new OfficeTimeInputComponent(),
      emit = vi.fn();
    c.valueChange.subscribe(emit);
    c.input('minute', input('15'));
    expect(emit).toHaveBeenLastCalledWith('');
    c.value = '';
    c.ngOnChanges({ value: new SimpleChange('07:00', '', false) });
    expect(c.minute).toBe('15');
    c.input('hour', input('13'));
    expect(c.invalid).toBe(true);
    expect(emit).toHaveBeenLastCalledWith('');
    c.input('hour', input('1'));
    expect(emit).toHaveBeenLastCalledWith('01:15');
    c.input('minute', input('60'));
    expect(c.invalid).toBe(true);
    c.paste({
      clipboardData: { getData: () => '1:45 pm' },
      preventDefault: vi.fn(),
    } as unknown as ClipboardEvent);
    expect(emit).toHaveBeenLastCalledWith('13:45');
  });
  it('keeps clock choices provisional until confirmation and discards canceled changes', () => {
    const c = new OfficeTimeInputComponent(),
      emit = vi.fn();
    c.valueChange.subscribe(emit);
    load(c, '08:13');
    c.openClock();
    c.pick(6);
    expect(c.mode).toBe('minute');
    c.pick(35);
    c.draftMeridiem = 'PM';
    expect(emit).not.toHaveBeenCalled();
    c.cancelClock();
    expect(c.value).toBe('08:13');
    c.openClock();
    expect(c.draftMinute).toBe(13);
    c.pick(9);
    c.pick(45);
    c.draftMeridiem = 'PM';
    c.confirmClock();
    expect(emit).toHaveBeenCalledExactlyOnceWith('21:45');
    expect(c.clockOpen).toBe(false);
  });
  it('blocks editing while disabled and closes the clock when permissions change', () => {
    const c = new OfficeTimeInputComponent(),
      emit = vi.fn();
    c.valueChange.subscribe(emit);
    load(c, '07:00');
    c.openClock();
    c.disabled = true;
    c.ngOnChanges({ disabled: new SimpleChange(false, true, false) });
    expect(c.clockOpen).toBe(false);
    c.input('hour', input('9'));
    c.setPeriod('PM');
    c.openClock();
    c.pick(8);
    c.confirmClock();
    expect(emit).not.toHaveBeenCalled();
    expect(c.hour).toBe('07');
  });
  it('opens a modal clock without publishing selections, then confirms using its buttons', async () => {
    TestBed.configureTestingModule({ imports: [OfficeTimeInputComponent] });
    const fixture = TestBed.createComponent(OfficeTimeInputComponent);
    fixture.componentRef.setInput('value', '07:00');
    fixture.componentRef.setInput('label', 'Lunes · Apertura');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement,
      dialog = el.querySelector('dialog')!;
    dialog.showModal = vi.fn(() => dialog.setAttribute('open', ''));
    dialog.close = vi.fn(() => dialog.removeAttribute('open'));
    const emit = vi.fn();
    fixture.componentInstance.valueChange.subscribe(emit);
    (el.querySelector('.clock-trigger') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    (el.querySelector('[aria-label="9 horas"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    (el.querySelector('[aria-label="30 minutos"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(emit).not.toHaveBeenCalled();
    (el.querySelector('.confirm') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(emit).toHaveBeenCalledExactlyOnceWith('09:30');
    expect(dialog.close).toHaveBeenCalledOnce();
  });
});
