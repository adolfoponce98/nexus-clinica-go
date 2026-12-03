import { FollowupVisibility, defaultFollowupVisibility, fieldVisible } from './followup-visibility';
import { Component, Input, Output, EventEmitter } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  Weight,
  Ruler,
  Gauge,
  HeartPulse,
  Wind,
  Thermometer,
  Droplets,
} from 'lucide-angular';
let sequence = 0;
@Component({
  selector: 'app-followup-vitals',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './followup-vitals.component.html',
  styleUrl: './followup-vitals.component.css',
})
export class FollowupVitalsComponent {
  @Input() visibility: FollowupVisibility = defaultFollowupVisibility();
  visible(key: string) {
    return fieldVisible(this.visibility, key);
  }
  @Input({ required: true }) value: Record<string, any> = {};
  @Input() disabled = false;
  @Output() changed = new EventEmitter<void>();
  readonly id = 'clinical-vitals-' + ++sequence;
  readonly pressureIcon = Gauge;
  readonly measures = [
    {
      key: 'weight',
      label: 'Peso',
      unit: 'kg',
      icon: Weight,
      step: 0.1,
      min: 0.2,
      max: 700,
      hint: 'Ej. 72.5',
    },
    {
      key: 'heightCm',
      label: 'Talla',
      unit: 'cm',
      icon: Ruler,
      step: 0.1,
      min: 20,
      max: 260,
      hint: 'Ej. 170',
    },
    {
      key: 'heartRate',
      label: 'Frecuencia cardiaca',
      unit: 'lpm',
      icon: HeartPulse,
      step: 1,
      min: 10,
      max: 300,
      hint: 'Ej. 75',
    },
    {
      key: 'respiratoryRate',
      label: 'Frecuencia respiratoria',
      unit: 'rpm',
      icon: Wind,
      step: 1,
      min: 1,
      max: 120,
      hint: 'Ej. 18',
    },
    {
      key: 'temperature',
      label: 'Temperatura',
      unit: '°C',
      icon: Thermometer,
      step: 0.1,
      min: 25,
      max: 45,
      hint: 'Ej. 36.5',
    },
    {
      key: 'oxygenSaturation',
      label: 'Saturación de oxígeno',
      unit: '%',
      icon: Droplets,
      step: 1,
      min: 0,
      max: 100,
      hint: 'Ej. 98',
    },
  ];
  set(key: string, value: number | string | null) {
    if (this.disabled) return;
    const number = value === '' || value === null ? null : Number(value);
    if (number !== null && !Number.isFinite(number)) return;
    this.value[key] = number;
    this.changed.emit();
  }
  pastePressure(event: ClipboardEvent) {
    if (this.disabled) return;
    const match = event.clipboardData
      ?.getData('text')
      .match(/^\s*(\d{2,3})\s*[\/⁄]\s*(\d{2,3})(?:\s*mm\s*hg)?\s*$/i);
    if (!match) return;
    event.preventDefault();
    this.value['systolic'] = Number(match[1]);
    this.value['diastolic'] = Number(match[2]);
    this.changed.emit();
  }
  pasteMeasure(event: ClipboardEvent, key: string) {
    if (this.disabled) return;
    const text = event.clipboardData?.getData('text').trim() || '';
    if (!/^\d+(?:[.,]\d+)?$/.test(text)) return;
    event.preventDefault();
    this.set(key, Number(text.replace(',', '.')));
  }
}
