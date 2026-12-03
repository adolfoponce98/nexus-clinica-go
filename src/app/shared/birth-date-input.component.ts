import {
  Component,
  Input,
  ViewChild,
  ElementRef,
  forwardRef,
  OnChanges,
  OnDestroy,
} from '@angular/core';
import {
  ControlValueAccessor,
  Validator,
  ValidationErrors,
  NG_VALUE_ACCESSOR,
  NG_VALIDATORS,
} from '@angular/forms';
import { OverlayModule, ConnectedPosition } from '@angular/cdk/overlay';
import { A11yModule } from '@angular/cdk/a11y';
import { LucideAngularModule, CalendarDays, ChevronLeft, ChevronRight, X } from 'lucide-angular';
let sequence = 0;
const dateKey = (date: Date) =>
  `${String(date.getFullYear()).padStart(4, '0')}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
@Component({
  selector: 'app-birth-date-input',
  standalone: true,
  imports: [OverlayModule, A11yModule, LucideAngularModule],
  templateUrl: './birth-date-input.component.html',
  styleUrl: './birth-date-input.component.css',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => BirthDateInputComponent),
      multi: true,
    },
    { provide: NG_VALIDATORS, useExisting: forwardRef(() => BirthDateInputComponent), multi: true },
  ],
})
export class BirthDateInputComponent
  implements ControlValueAccessor, Validator, OnChanges, OnDestroy
{
  @Input() maxDate = dateKey(new Date());
  @Input() disabled = false;
  @ViewChild('dayInput') dayInput?: ElementRef<HTMLInputElement>;
  @ViewChild('monthInput') monthInput?: ElementRef<HTMLInputElement>;
  @ViewChild('yearInput') yearInput?: ElementRef<HTMLInputElement>;
  @ViewChild('trigger') trigger?: ElementRef<HTMLButtonElement>;
  @ViewChild('panel') panel?: ElementRef<HTMLElement>;
  readonly id = 'birth-date-' + ++sequence;
  readonly icons = { CalendarDays, ChevronLeft, ChevronRight, X };
  readonly positions: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top', offsetY: 8 },
    { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom', offsetY: -8 },
  ];
  readonly monthNames = [
    'Enero',
    'Febrero',
    'Marzo',
    'Abril',
    'Mayo',
    'Junio',
    'Julio',
    'Agosto',
    'Septiembre',
    'Octubre',
    'Noviembre',
    'Diciembre',
  ];
  readonly weekDays = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
  day = '';
  month = '';
  year = '';
  opened = false;
  viewMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  focusDate = this.maxDate;
  private formDisabled = false;
  private frame = 0;
  private onChange: (value: string) => void = () => {};
  private onTouched: () => void = () => {};
  private validatorChanged: () => void = () => {};
  get isDisabled() {
    return this.disabled || this.formDisabled;
  }
  get iso() {
    return this.day && this.month && this.year.length === 4
      ? `${this.year}-${this.month.padStart(2, '0')}-${this.day.padStart(2, '0')}`
      : '';
  }
  get complete() {
    return !!this.iso;
  }
  get validDate() {
    const iso = this.iso;
    if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso) || Number(this.year) < 1) return false;
    const date = new Date(iso + 'T12:00:00Z');
    return (
      Number.isFinite(date.getTime()) &&
      date.toISOString().slice(0, 10) === iso &&
      iso <= this.maxDate
    );
  }
  get years() {
    const last = Number(this.maxDate.slice(0, 4));
    const first = Math.min(1800, this.validDate ? Number(this.year) : 1800);
    return Array.from({ length: last - first + 1 }, (_, i) => last - i);
  }
  writeValue(value: any): void {
    const match = typeof value === 'string' ? value.match(/^(\d{4})-(\d{2})-(\d{2})$/) : null;
    [this.year, this.month, this.day] = match ? [match[1], match[2], match[3]] : ['', '', ''];
  }
  registerOnChange(fn: (value: string) => void) {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void) {
    this.onTouched = fn;
  }
  registerOnValidatorChange(fn: () => void) {
    this.validatorChanged = fn;
  }
  setDisabledState(disabled: boolean) {
    this.formDisabled = disabled;
    if (disabled) this.opened = false;
  }
  validate(): ValidationErrors | null {
    return !this.day && !this.month && !this.year
      ? null
      : this.validDate
        ? null
        : { birthDate: true };
  }
  ngOnChanges() {
    if (this.isDisabled) this.opened = false;
    this.validatorChanged();
  }
  input(part: 'day' | 'month' | 'year', event: Event) {
    if (this.isDisabled) return;
    const input = event.target as HTMLInputElement;
    this[part] = input.value.replace(/\D/g, '').slice(0, part === 'year' ? 4 : 2);
    input.value = this[part];
    this.emit();
    if (this[part].length === 2) {
      if (part === 'day') this.monthInput?.nativeElement.focus();
      if (part === 'month') this.yearInput?.nativeElement.focus();
    }
  }
  blurPart(part: 'day' | 'month') {
    if (this[part]) this[part] = this[part].padStart(2, '0');
  }
  blurGroup(event: FocusEvent) {
    if (!(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null))
      this.onTouched();
  }
  private emit() {
    this.onChange(this.iso);
    this.validatorChanged();
  }
  paste(event: ClipboardEvent) {
    if (this.isDisabled) return;
    const text = event.clipboardData?.getData('text').trim() || '';
    const iso = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    const local = text.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    const digits = text.match(/^(\d{2})(\d{2})(\d{4})$/);
    if (!iso && !local && !digits) return;
    event.preventDefault();
    [this.day, this.month, this.year] = iso
      ? [iso[3], iso[2], iso[1]]
      : [
          (local || digits)![1].padStart(2, '0'),
          (local || digits)![2].padStart(2, '0'),
          (local || digits)![3],
        ];
    this.emit();
    this.yearInput?.nativeElement.focus();
  }
  toggle() {
    if (this.isDisabled) return;
    if (this.opened) {
      this.close();
      return;
    }
    const selected = this.validDate
      ? new Date(this.iso + 'T12:00:00')
      : new Date(this.maxDate + 'T12:00:00');
    this.viewMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
    this.focusDate = dateKey(selected);
    this.opened = true;
  }
  close() {
    this.opened = false;
    this.onTouched();
    this.trigger?.nativeElement.focus();
  }
  monthChanged(value: string) {
    this.viewMonth = new Date(this.viewMonth.getFullYear(), Number(value), 1);
    this.focusDate = dateKey(this.viewMonth);
  }
  yearChanged(value: string) {
    const maxYear = Number(this.maxDate.slice(0, 4));
    const month =
      Number(value) === maxYear
        ? Math.min(this.viewMonth.getMonth(), Number(this.maxDate.slice(5, 7)) - 1)
        : this.viewMonth.getMonth();
    this.viewMonth = new Date(Number(value), month, 1);
    this.focusDate = dateKey(this.viewMonth);
  }
  canShift(delta: number) {
    const candidate = new Date(this.viewMonth.getFullYear(), this.viewMonth.getMonth() + delta, 1);
    return candidate.getFullYear() >= 1800 && dateKey(candidate) <= this.maxDate;
  }
  shift(delta: number) {
    if (this.canShift(delta)) {
      this.viewMonth = new Date(this.viewMonth.getFullYear(), this.viewMonth.getMonth() + delta, 1);
      this.focusDate = dateKey(this.viewMonth);
    }
  }
  cells() {
    const year = this.viewMonth.getFullYear(),
      month = this.viewMonth.getMonth(),
      offset = (this.viewMonth.getDay() + 6) % 7;
    const result: ({ day: number; key: string } | null)[] = Array(offset).fill(null);
    for (let day = 1; day <= new Date(year, month + 1, 0).getDate(); day++)
      result.push({ day, key: dateKey(new Date(year, month, day)) });
    return result;
  }
  choose(key: string) {
    if (this.isDisabled || key > this.maxDate) return;
    [this.year, this.month, this.day] = key.split('-');
    this.emit();
    this.close();
  }
  keydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.close();
    }
  }
  gridKey(event: KeyboardEvent, key: string) {
    const steps: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    const step = steps[event.key];
    if (!step) return;
    event.preventDefault();
    const next = new Date(key + 'T12:00:00');
    next.setDate(next.getDate() + step);
    const nextKey = dateKey(next);
    if (nextKey > this.maxDate || next.getFullYear() < 1800) return;
    this.viewMonth = new Date(next.getFullYear(), next.getMonth(), 1);
    this.focusDate = nextKey;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      if (this.opened)
        this.panel?.nativeElement
          .querySelector<HTMLButtonElement>(`[data-date="${nextKey}"]`)
          ?.focus();
    });
  }
  ngOnDestroy() {
    cancelAnimationFrame(this.frame);
  }
}
