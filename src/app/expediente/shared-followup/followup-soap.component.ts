import { FollowupVisibility, defaultFollowupVisibility, fieldVisible } from './followup-visibility';
import { FollowupVitalsComponent } from './followup-vitals.component';
import { LucideAngularModule, MessageSquare, HeartPulse, Pill } from 'lucide-angular';
import { Component, Input, Output, EventEmitter } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { FollowupInputComponent } from './followup-input.component';
import { bmi } from './followup-utils';
@Component({
  selector: 'app-followup-soap',
  standalone: true,
  imports: [LucideAngularModule, FormsModule, FollowupInputComponent, FollowupVitalsComponent],
  templateUrl: './followup-soap.component.html',
  styleUrls: ['./followup-ui.css', './followup-soap-layout.css'],
  host: { '[class.consultation-soap]': "section === 'consultation'" },
})
export class FollowupSoapComponent {
  @Input() visibility: FollowupVisibility = defaultFollowupVisibility();
  visible(key: string) {
    return fieldVisible(this.visibility, key);
  }
  readonly icons = { MessageSquare, HeartPulse, Pill };
  @Input({ required: true }) data: any;
  @Input() section: 'consultation' | 'vitals' = 'vitals';
  @Input() disabled = false;
  @Input() optionalVitals = false;
  @Output() changed = new EventEmitter<void>();
  bmi = bmi;
  common = [
    { key: 'chiefComplaint', label: 'Motivo de consulta', type: 'textarea' },
    { key: 'evolution', label: 'Evolución desde la última consulta', type: 'textarea' },
  ];
}
