import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  SlidersHorizontal,
  FileText,
  HeartPulse,
  Stethoscope,
  Eye,
  EyeOff,
  Save,
  LockKeyhole,
} from 'lucide-angular';
import { PermissionService } from '../../auth/permission.service';
import { FollowupVisibilityService } from '../../expediente/shared-followup/followup-visibility.service';
import { SPECIALTY_SCHEMAS } from '../../expediente/shared-followup/specialty-schemas';
import {
  CONSULTATION_FIELDS,
  VITAL_FIELDS,
  WIDGET_LABELS,
  customizationGroups,
  specialtyKey,
  fieldVisible,
  widgetFields,
  defaultFollowupVisibility,
} from '../../expediente/shared-followup/followup-visibility';
@Component({
  selector: 'app-medical-followup-view',
  standalone: true,
  imports: [FormsModule, LucideAngularModule],
  templateUrl: './medical-followup-view.html',
  styleUrl: './medical-followup-view.css',
})
export class MedicalFollowupViewComponent implements OnInit {
  readonly permissions = inject(PermissionService);
  private settings = inject(FollowupVisibilityService);
  readonly icons = {
    SlidersHorizontal,
    FileText,
    HeartPulse,
    Stethoscope,
    Eye,
    EyeOff,
    Save,
    LockKeyhole,
  };
  readonly specialties = Object.values(SPECIALTY_SCHEMAS);
  readonly consultation = CONSULTATION_FIELDS;
  readonly vitals = VITAL_FIELDS;
  readonly widgetLabels = WIDGET_LABELS;
  code = 'GEN';
  config = defaultFollowupVisibility();
  loadFailed = signal(false);
  loading = signal(true);
  saving = signal(false);
  error = signal('');
  notice = signal('');
  dirty = false;
  get canEdit() {
    return this.permissions.can('config', 'write');
  }
  get groups() {
    return customizationGroups(this.code);
  }
  get widgets() {
    return SPECIALTY_SCHEMAS[this.code].widgets;
  }
  get mapWidgets() {
    return this.widgets.filter((w: string) => ['bodyMap', 'odontogram'].includes(w));
  }
  get specialtyWidgets() {
    return this.widgets.filter((w: string) => !['bodyMap', 'odontogram'].includes(w));
  }
  specialtyKey = specialtyKey;
  widgetFields = widgetFields;
  visible(key: string) {
    return fieldVisible(this.config, key);
  }
  toggle(key: string, value: boolean) {
    if (!this.canEdit || key === 'medicalSummary') return;
    this.config.fields[key] = value;
    this.edited();
  }
  edited() {
    this.dirty = true;
    this.notice.set('');
  }
  async ngOnInit() {
    await this.load();
  }
  async load() {
    this.loading.set(true);
    this.loadFailed.set(false);
    this.error.set('');
    try {
      this.config = structuredClone(await this.settings.load(true));
    } catch (e: any) {
      this.loadFailed.set(true);
      this.error.set(e.message || 'No se pudo cargar la configuración.');
    } finally {
      this.loading.set(false);
    }
  }
  async save() {
    if (!this.canEdit || this.saving() || this.loading() || !this.dirty) return;
    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    try {
      await this.settings.save(this.config);
      this.dirty = false;
      this.notice.set('Configuración guardada. Se aplicará al abrir una nueva consulta.');
    } catch (e: any) {
      this.error.set(e.message || 'No se pudo guardar la configuración.');
    } finally {
      this.saving.set(false);
    }
  }
}
