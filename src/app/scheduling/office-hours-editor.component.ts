import { OfficeTimeInputComponent } from './office-time-input.component';
import { Component, Input, Output, EventEmitter, OnChanges } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  Clock,
  Utensils,
  CalendarDays,
  Copy,
  Plus,
  X,
  ChevronDown,
} from 'lucide-angular';
import { defaultOfficeHours, normalizeOfficeHours, timeMinutes } from './office-hours';
interface Period {
  start: string;
  end: string;
}
interface DayHours {
  day: number;
  closed: boolean;
  periods: Period[];
}
let sequence = 0;
@Component({
  selector: 'app-office-hours-editor',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, OfficeTimeInputComponent],
  templateUrl: './office-hours-editor.component.html',
  styleUrl: './office-hours-editor.component.css',
})
export class OfficeHoursEditorComponent implements OnChanges {
  @Input() value: any;
  @Input() disabled = false;
  @Output() valueChange = new EventEmitter<any>();
  readonly id = 'office-hours-' + ++sequence;
  readonly icons = { Clock, Utensils, CalendarDays, Copy, Plus, X, ChevronDown };
  readonly days = [
    { id: 1, name: 'Lunes' },
    { id: 2, name: 'Martes' },
    { id: 3, name: 'Miércoles' },
    { id: 4, name: 'Jueves' },
    { id: 5, name: 'Viernes' },
    { id: 6, name: 'Sábado' },
    { id: 0, name: 'Domingo' },
  ];
  schedule: DayHours[] = defaultOfficeHours().days;
  bulkOpen = false;
  selected: number[] = [1, 2, 3, 4, 5];
  opening = '07:00';
  closing = '22:00';
  hasLunch = false;
  lunchStart = '14:00';
  lunchEnd = '15:00';
  bulkError = '';
  notice = '';
  private last = '';
  private timeZone = 'America/Mexico_City';
  ngOnChanges() {
    const source = this.value || defaultOfficeHours(),
      serialized = JSON.stringify(source);
    if (serialized === this.last) return;
    this.last = serialized;
    this.notice = '';
    this.bulkError = '';
    this.timeZone = source.timeZone || 'America/Mexico_City';
    this.schedule = this.days.map((day) => {
      const saved = source.days?.find((entry: any) => entry.day === day.id);
      return {
        day: day.id,
        closed: saved?.closed === true,
        periods: structuredClone(
          saved?.periods?.length ? saved.periods : [{ start: '07:00', end: '22:00' }],
        ),
      };
    });
    const opened = this.schedule.filter((day) => !day.closed);
    this.selected = opened.length ? opened.map((day) => day.day) : [1, 2, 3, 4, 5];
    const sample = opened[0]?.periods;
    this.opening = sample?.[0]?.start || '07:00';
    this.closing = sample?.at(-1)?.end || '22:00';
    this.hasLunch = sample?.length === 2;
    if (this.hasLunch) {
      this.lunchStart = sample![0].end;
      this.lunchEnd = sample![1].start;
    }
  }
  day(id: number) {
    return this.schedule.find((day) => day.day === id)!;
  }
  get openedCount() {
    return this.schedule.filter((day) => !day.closed).length;
  }
  periodError(periods: Period[]) {
    let previous = -1;
    for (const period of periods) {
      const start = timeMinutes(period.start),
        end = period.end === '24:00' ? 1440 : timeMinutes(period.end);
      if (start === null || end === null || start >= end)
        return 'La apertura debe ser anterior al cierre.';
      if (start < previous) return 'Los horarios no deben superponerse y deben estar ordenados.';
      previous = end;
    }
    return periods.length ? '' : 'Agrega un horario de atención.';
  }
  dayError(id: number) {
    const day = this.day(id);
    return day.closed ? '' : this.periodError(day.periods);
  }
  get error() {
    if (!this.openedCount) return 'Activa al menos un día de atención.';
    const invalidDay = this.days.find((day) => this.dayError(day.id));
    if (invalidDay) return invalidDay.name + ': ' + this.dayError(invalidDay.id);
    try {
      normalizeOfficeHours(this.output());
      return '';
    } catch (e: any) {
      return e.message;
    }
  }
  get generalError() {
    if (!this.selected.length) return 'Selecciona los días a los que aplicarás el horario.';
    const start = timeMinutes(this.opening),
      end = this.closing === '24:00' ? 1440 : timeMinutes(this.closing);
    if (start === null || end === null || start >= end)
      return 'La apertura debe ser anterior al cierre.';
    if (this.hasLunch) {
      const a = timeMinutes(this.lunchStart),
        b = timeMinutes(this.lunchEnd);
      if (a === null || b === null || start >= a || a >= b || b >= end)
        return 'La comida debe iniciar y terminar dentro del horario de atención.';
    }
    return '';
  }
  private output() {
    return {
      version: 1,
      timeZone: this.timeZone,
      days: [...this.schedule]
        .sort((a, b) => a.day - b.day)
        .map((day) => ({ ...day, periods: day.closed ? [] : structuredClone(day.periods) })),
    };
  }
  emit() {
    if (this.disabled) return;
    this.notice = '';
    const value = this.output();
    this.last = JSON.stringify(value);
    this.valueChange.emit(value);
  }
  setTime(id: number, index: number, key: 'start' | 'end', value: string) {
    if (this.disabled) return;
    this.day(id).periods[index][key] = value;
    this.emit();
  }
  toggleDay(id: number, opened: boolean) {
    if (this.disabled) return;
    this.day(id).closed = !opened;
    this.emit();
  }
  addBreak(id: number) {
    if (this.disabled) return;
    const day = this.day(id);
    if (day.closed || day.periods.length !== 1) return;
    const first = day.periods[0];
    day.periods = [
      { start: first.start, end: '' },
      { start: '', end: first.end },
    ];
    this.emit();
  }
  removePeriod(id: number, index: number) {
    if (this.disabled) return;
    const day = this.day(id);
    if (day.periods.length < 2) return;
    if (day.periods.length === 2)
      day.periods = [{ start: day.periods[0].start, end: day.periods[1].end }];
    else day.periods.splice(index, 1);
    this.emit();
  }
  toggleBulkDay(id: number, checked: boolean) {
    if (this.disabled) return;
    this.selected = checked
      ? [...new Set([...this.selected, id])]
      : this.selected.filter((day) => day !== id);
    this.bulkError = '';
  }
  selectWeekdays(all = false) {
    if (!this.disabled) this.selected = all ? this.days.map((day) => day.id) : [1, 2, 3, 4, 5];
  }
  applyBulk() {
    if (this.disabled) return;
    this.bulkError = this.generalError;
    if (this.bulkError) return;
    const periods = this.hasLunch
      ? [
          { start: this.opening, end: this.lunchStart },
          { start: this.lunchEnd, end: this.closing },
        ]
      : [{ start: this.opening, end: this.closing }];
    for (const id of this.selected) {
      const day = this.day(id);
      day.closed = false;
      day.periods = structuredClone(periods);
    }
    this.emit();
    this.notice =
      'Horario aplicado a ' +
      this.selected.length +
      ' días. Puedes ajustar cada día a continuación.';
  }
}
