import { encodeContextId } from '../expediente/shared-followup/followup-utils';
import { Component, OnInit, OnDestroy, ViewChild, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import {
  LucideAngularModule,
  FolderOpen,
  Upload,
  FileText,
  X,
  Sparkles,
  Check,
  ArrowLeft,
  UserRound,
  Building2,
  TriangleAlert,
} from 'lucide-angular';
import { PatientIdentificationComponent } from '../expediente/baseFormPersonaldentification/patient-identification.component';
import { ClinicApiService } from '../reporting/clinic-api.service';
import { AuthService } from '../auth/auth.service';
import { PermissionService } from '../auth/permission.service';
import { BillingService } from '../planes/billing.service';
import { CreationAccessService } from '../planes/creation-access.service';
import { patientSummary } from '../patient/patient-summary';
import { API_URLS } from '../config/api-urls';
import { SPECIALTIES_CATALOG } from '../utils/specialties.constants';
import { validatePatientImportFiles } from './patient-import-files';
@Component({
  selector: 'app-patient-import-dialog',
  standalone: true,
  imports: [FormsModule, LucideAngularModule, PatientIdentificationComponent],
  templateUrl: './patient-import-dialog.component.html',
  styleUrl: './patient-import-dialog.component.css',
})
export class PatientImportDialogComponent implements OnInit, OnDestroy {
  private api = inject(ClinicApiService);
  private auth = inject(AuthService);
  private billing = inject(BillingService);
  private access = inject(CreationAccessService);
  private router = inject(Router);
  private ref = inject(MatDialogRef<PatientImportDialogComponent>);
  readonly permissions = inject(PermissionService);
  @ViewChild(PatientIdentificationComponent) identification?: PatientIdentificationComponent;
  readonly icons = {
    FolderOpen,
    Upload,
    FileText,
    X,
    Sparkles,
    Check,
    ArrowLeft,
    UserRound,
    Building2,
    TriangleAlert,
  };
  readonly specialties = SPECIALTIES_CATALOG;
  files = signal<{ file: File; preview: string }[]>([]);
  reading = signal(false);
  generating = signal(false);
  saving = signal(false);
  error = signal('');
  notice = signal('');
  proposal = signal<any>(null);
  created = signal<any>(null);
  warnings: string[] = [];
  externalRecordNumber = '';
  specialty = 'GEN';
  confirmed = false;
  private officeId = this.api.branchId();
  private account = this.accountKey();
  private destroyed = false;
  private extractionId = crypto.randomUUID();
  private registrationId = crypto.randomUUID();
  get officeName() {
    return this.auth.getSucursal()?.name || 'Consultorio';
  }
  get busy() {
    return this.reading() || this.generating() || this.saving();
  }
  get canImport() {
    return (
      this.permissions.can('nexusI', 'write') &&
      this.permissions.can('records', 'write') &&
      this.permissions.can('patients', 'write')
    );
  }
  get duplicates() {
    const value = this.identification?.patientForm.getRawValue() || this.proposal()?.form || {};
    const name = [value.firstName, value.paternalSurname, value.maternalSurname]
      .filter(Boolean)
      .join(' ')
      .trim()
      .toLocaleLowerCase('es-MX');
    return this.auth
      .getCachedPatients()
      .filter((p: any) => {
        const n = String(p.nombre || p.fichaDeIdentificacion?.nombreCompleto || '')
          .trim()
          .toLocaleLowerCase('es-MX');
        const phone = String(p.telefono || p.fichaDeIdentificacion?.telefono || '').replace(
          /\D/g,
          '',
        );
        return (!!name && n === name) || (!!value.cellphone && phone === value.cellphone);
      })
      .slice(0, 3);
  }
  private accountKey() {
    const s = this.auth.getSession();
    return JSON.stringify([s?.email, s?.idDoctor || s?.email]);
  }
  private assertScope() {
    if (this.api.branchId() !== this.officeId || this.accountKey() !== this.account)
      throw new Error(
        'La sesión o el consultorio cambiaron. Cierra este diálogo y vuelve a abrirlo.',
      );
  }
  ngOnInit() {
    if (!this.canImport) {
      this.error.set('No tienes permiso para importar y registrar expedientes.');
      return;
    }
    if (!this.access.allow('patients')) this.ref.close();
  }
  ngOnDestroy() {
    this.destroyed = true;
    this.files().forEach((f) => {
      if (f.preview) URL.revokeObjectURL(f.preview);
    });
  }
  close() {
    if (!this.busy) this.ref.close(this.created());
  }
  async select(event: Event) {
    const input = event.target as HTMLInputElement;
    const incoming = Array.from(input.files || []);
    input.value = '';
    if (!incoming.length || this.busy) return;
    this.error.set('');
    try {
      this.assertScope();
      const combined = [...this.files().map((f) => f.file), ...incoming];
      validatePatientImportFiles(combined);
      this.files.update((current) => [
        ...current,
        ...incoming.map((file) => ({
          file,
          preview: file.type.startsWith('image/') ? URL.createObjectURL(file) : '',
        })),
      ]);
      this.invalidate();
    } catch (e: any) {
      this.error.set(e.message);
    }
  }
  remove(index: number) {
    if (this.busy) return;
    const file = this.files()[index];
    if (file?.preview) URL.revokeObjectURL(file.preview);
    this.files.update((files) => files.filter((_, i) => i !== index));
    this.invalidate();
  }
  private invalidate() {
    this.proposal.set(null);
    this.warnings = [];
    this.confirmed = false;
    this.externalRecordNumber = '';
    this.extractionId = crypto.randomUUID();
  }
  private read(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result).split(',')[1]);
      r.onerror = () => reject(new Error('No se pudo leer ' + file.name));
      r.readAsDataURL(file);
    });
  }
  async extract() {
    if (this.busy || !this.canImport || !this.files().length) return;
    this.generating.set(true);
    this.error.set('');
    try {
      this.assertScope();
      if (!this.billing.allows('ai'))
        throw new Error('Necesitas una suscripción activa para importar expedientes con IA.');
      validatePatientImportFiles(this.files().map((f) => f.file));
      const files = await Promise.all(
        this.files().map(async (f) => ({ mimeType: f.file.type, data: await this.read(f.file) })),
      );
      this.assertScope();
      const result = await this.api.post(API_URLS.EXTRACTEXPEDIENT, {
        idConsultorio: this.officeId,
        requestId: this.extractionId,
        files,
      });
      if (this.destroyed) return;
      this.assertScope();
      if (!result.form || typeof result.form !== 'object')
        throw new Error(
          'El servicio no devolvió los datos del formulario. Actualiza extractExpedient.',
        );
      this.warnings = Array.isArray(result.warnings) ? result.warnings : [];
      this.externalRecordNumber = result.externalRecordNumber || '';
      this.confirmed = false;
      this.proposal.set(result);
      void this.billing.refresh().catch(() => {});
    } catch (e: any) {
      if (!this.destroyed) this.error.set(e.message || 'No se pudo analizar el expediente.');
    } finally {
      if (!this.destroyed) this.generating.set(false);
    }
  }
  back() {
    if (!this.busy) {
      this.proposal.set(null);
      this.confirmed = false;
    }
  }
  async save(form: any) {
    if (this.busy || !this.confirmed || !this.canImport || this.created()) return;
    this.error.set('');
    this.saving.set(true);
    try {
      this.assertScope();
      if (!this.access.allow('patients')) return;
      const s = this.auth.getSession();
      const result = await this.api.post(API_URLS.REGISTERNEWPATIENT, {
        idDoctor: String(s.idDoctor || s.email)
          .trim()
          .toLowerCase()
          .replace(/[\/\\]/g, '_'),
        idConsultorio: this.officeId,
        requestId: this.registrationId,
        especialidad: this.specialty,
        externalRecordNumber: this.externalRecordNumber.trim(),
        generalIdentificationData: Object.fromEntries(
          [
            'firstName',
            'paternalSurname',
            'maternalSurname',
            'birthDate',
            'age',
            'gender',
            'curp',
            'cellphone',
            'homePhone',
            'email',
            'streetAndNumber',
            'neighborhood',
            'municipality',
            'state',
            'country',
            'maritalStatus',
            'educationLevel',
            'religion',
            'occupation',
            'additionalNote',
          ].map((key) => [key, form[key] ?? '']),
        ),
        clinicalCore: form.clinicalCore || {},
        hereditaryFamilyBackground: {
          selections: form.familyBackground,
          otherDiseases: form.familyBackgroundOther,
          details: form.familyBackgroundDetails,
        },
        pathologicalBackground: {
          selections: form.pathologicalBackground,
          otherConditions: form.pathologicalBackgroundOther,
          allergyDetails: form.allergyDetails,
          priorTreatments: form.priorTreatments,
        },
        nonPathologicalBackground: {
          selections: form.nonPathologicalBackground,
          otherHabits: form.nonPathologicalBackgroundOther,
          housing: form.housing,
          hygiene: form.hygiene,
          nutrition: form.nutrition,
          physicalActivity: form.physicalActivity,
        },
      });
      if (this.destroyed) return;
      this.created.set(result);
      if (this.accountKey() === this.account && this.api.branchId() === this.officeId) {
        const patient = patientSummary(result.patient || result);
        this.auth.saveCachedPatients([
          ...this.auth
            .getCachedPatients()
            .filter((p: any) => (p.idPaciente || p.id) !== (patient.idPaciente || patient.id)),
          patient,
        ]);
      }
      void this.billing.refresh().catch(() => {});
    } catch (e: any) {
      if (!this.destroyed) this.error.set(e.message || 'No se pudo guardar al paciente.');
    } finally {
      if (!this.destroyed) this.saving.set(false);
    }
  }
  viewPatient() {
    const patient = this.created();
    if (!patient) return;
    try {
      this.assertScope();
      this.ref.close(patient);
      void this.router.navigate([
        '/expediente',
        encodeContextId(patient.patientId || patient.idPaciente),
      ]);
    } catch (e: any) {
      this.error.set(e.message);
    }
  }
}
