import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnChanges,
  SimpleChanges,
  ViewChild,
  ElementRef,
} from '@angular/core';
import { LucideAngularModule, Clock3, X, ChevronLeft, ChevronRight } from 'lucide-angular';
let sequence = 0;
type Meridiem = 'AM' | 'PM';
@Component({
  selector: 'app-office-time-input',
  standalone: true,
  imports: [LucideAngularModule],
  templateUrl: './office-time-input.component.html',
  styleUrl: './office-time-input.component.css',
})
export class OfficeTimeInputComponent implements OnChanges {
  @Input() value = '';
  @Input() disabled = false;
  @Input() allowMidnight = false;
  @Input() label = 'Horario';
  @Output() valueChange = new EventEmitter<string>();
  @ViewChild('clockDialog') dialog?: ElementRef<HTMLDialogElement>;
  @ViewChild('clockTrigger') trigger?: ElementRef<HTMLButtonElement>;
  readonly icons = { Clock3, X, ChevronLeft, ChevronRight };
  readonly id = 'office-clock-' + ++sequence;
  readonly meridiems: Meridiem[] = ['AM', 'PM'];
  hour = '';
  minute = '';
  meridiem: Meridiem = 'AM';
  clockOpen = false;
  mode: 'hour' | 'minute' = 'hour';
  draftHour = 12;
  draftMinute = 0;
  draftMeridiem: Meridiem = 'AM';
  private lastEmitted: string | null = null;
  ngOnChanges(changes: SimpleChanges) {
    if (this.disabled && this.clockOpen) this.cancelClock();
    if (!changes['value'] && !changes['allowMidnight']) return;
    if (changes['value']?.currentValue === this.lastEmitted && !changes['value']?.firstChange)
      return;
    const match = String(this.value || '').match(/^(\d{2}):(\d{2})$/);
    if (!match) {
      this.hour = '';
      this.minute = '';
      return;
    }
    const h = Number(match[1]);
    this.hour = String(h % 12 || 12).padStart(2, '0');
    this.minute = match[2];
    this.meridiem = h >= 12 && h < 24 ? 'PM' : 'AM';
  }
  get valid() {
    return (
      /^\d{1,2}$/.test(this.hour) &&
      Number(this.hour) >= 1 &&
      Number(this.hour) <= 12 &&
      /^\d{1,2}$/.test(this.minute) &&
      Number(this.minute) <= 59
    );
  }
  get invalid() {
    return !!(this.hour || this.minute) && !this.valid;
  }
  private canonical(hour: number, minute: number, period: Meridiem) {
    const h = (hour % 12) + (period === 'PM' ? 12 : 0);
    return (
      (h === 0 && minute === 0 && this.allowMidnight ? '24' : String(h).padStart(2, '0')) +
      ':' +
      String(minute).padStart(2, '0')
    );
  }
  input(part: 'hour' | 'minute', event: Event) {
    if (this.disabled) return;
    const input = event.target as HTMLInputElement;
    this[part] = input.value.replace(/\D/g, '').slice(0, 2);
    input.value = this[part];
    this.emit();
  }
  blur(part: 'hour' | 'minute') {
    if (this[part]) this[part] = this[part].padStart(2, '0');
  }
  setPeriod(period: Meridiem) {
    if (this.disabled) return;
    this.meridiem = period;
    this.emit();
  }
  private emit() {
    const value = this.valid
      ? this.canonical(Number(this.hour), Number(this.minute), this.meridiem)
      : '';
    this.lastEmitted = value;
    this.valueChange.emit(value);
  }
  paste(event: ClipboardEvent) {
    if (this.disabled) return;
    const text = event.clipboardData?.getData('text').trim() || '';
    const m = text.match(/^(\d{1,2}):([0-5]\d)\s*(a\.?\s*m\.?|p\.?\s*m\.?)?$/i);
    if (!m) return;
    const h = Number(m[1]),
      min = Number(m[2]);
    if (h > 24 || (h === 24 && min !== 0) || (m[3] && (h < 1 || h > 12))) return;
    event.preventDefault();
    this.hour = String(h % 12 || 12).padStart(2, '0');
    this.minute = m[2];
    this.meridiem = m[3]
      ? m[3].toLowerCase().startsWith('p')
        ? 'PM'
        : 'AM'
      : h >= 12 && h < 24
        ? 'PM'
        : 'AM';
    this.emit();
  }
  openClock() {
    if (this.disabled) return;
    this.draftHour = this.valid ? Number(this.hour) : 12;
    this.draftMinute = this.valid ? Number(this.minute) : 0;
    this.draftMeridiem = this.meridiem;
    this.mode = 'hour';
    this.clockOpen = true;
    this.dialog?.nativeElement.showModal();
  }
  cancelClock() {
    this.clockOpen = false;
    this.dialog?.nativeElement.close();
    this.trigger?.nativeElement.focus();
  }
  confirmClock() {
    if (this.disabled) return;
    this.hour = String(this.draftHour).padStart(2, '0');
    this.minute = String(this.draftMinute).padStart(2, '0');
    this.meridiem = this.draftMeridiem;
    this.emit();
    this.cancelClock();
  }
  get ticks() {
    return Array.from({ length: 12 }, (_, i) => {
      const value = this.mode === 'hour' ? i || 12 : i * 5;
      const angle = (i * Math.PI) / 6;
      return {
        value,
        label: this.mode === 'hour' ? String(value) : String(value).padStart(2, '0'),
        left: 50 + Math.sin(angle) * 39,
        top: 50 - Math.cos(angle) * 39,
      };
    });
  }
  get angle() {
    return this.mode === 'hour' ? (this.draftHour % 12) * 30 : this.draftMinute * 6;
  }
  pick(value: number, event?: Event) {
    event?.stopPropagation();
    if (this.disabled) return;
    if (this.mode === 'hour') {
      this.draftHour = value;
      this.mode = 'minute';
    } else this.draftMinute = value;
  }
  dialClick(event: MouseEvent) {
    if (this.disabled) return;
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const x = event.clientX - rect.left - rect.width / 2,
      y = event.clientY - rect.top - rect.height / 2;
    if (Math.hypot(x, y) < rect.width * 0.13) return;
    const turns = ((Math.atan2(y, x) + Math.PI / 2 + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
    this.pick(
      this.mode === 'hour' ? Math.round(turns * 12) % 12 || 12 : Math.round(turns * 60) % 60,
    );
  }
  adjustMinute(delta: number) {
    if (!this.disabled) this.draftMinute = (this.draftMinute + delta + 60) % 60;
  }
  backdrop(event: MouseEvent) {
    if (event.target !== this.dialog?.nativeElement) return;
    const r = this.dialog.nativeElement.getBoundingClientRect();
    if (
      event.clientX < r.left ||
      event.clientX > r.right ||
      event.clientY < r.top ||
      event.clientY > r.bottom
    )
      this.cancelClock();
  }
}
