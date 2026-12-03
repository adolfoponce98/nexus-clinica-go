import { Component, Input, Output, EventEmitter, signal } from '@angular/core';
import { A11yModule } from '@angular/cdk/a11y';
import {
  LucideAngularModule,
  ShieldCheck,
  KeyRound,
  Copy,
  Download,
  Building2,
  Mail,
  User,
  Check,
  AlertCircle,
} from 'lucide-angular';

export interface EmployeeAccessOffice {
  name: string;
  code: string;
}
export interface EmployeeAccess {
  name: string;
  email: string;
  password: string;
  offices: EmployeeAccessOffice[];
}

export function employeeAccessOffices(ids: string[], offices: any[]): EmployeeAccessOffice[] {
  return [...new Set(ids)].map((id) => {
    const office = offices.find((o) => String(o?.idConsultorio || o?.id) === String(id));
    const raw = String(office?.codigoConsultorio ?? '').trim();
    return {
      name: office?.name || office?.nombreConsultorio || 'Consultorio asignado',
      code: /^\d{1,6}$/.test(raw) ? raw.padStart(6, '0') : '',
    };
  });
}

@Component({
  selector: 'app-employee-access-dialog',
  standalone: true,
  imports: [A11yModule, LucideAngularModule],
  templateUrl: './employee-access-dialog.component.html',
  styleUrl: './employee-access-dialog.component.css',
})
export class EmployeeAccessDialogComponent {
  @Input({ required: true }) access!: EmployeeAccess;
  @Input() title = '¡Colaborador registrado!';
  @Output() confirmed = new EventEmitter<void>();
  readonly icons = {
    ShieldCheck,
    KeyRound,
    Copy,
    Download,
    Building2,
    Mail,
    User,
    Check,
    AlertCircle,
  };
  readonly copying = signal(false);
  readonly copied = signal(false);
  readonly downloaded = signal(false);
  readonly acknowledged = signal(false);
  readonly error = signal('');
  async copyPassword(): Promise<void> {
    if (this.copying()) return;
    this.copying.set(true);
    this.error.set('');
    try {
      await navigator.clipboard.writeText(this.access.password);
      this.copied.set(true);
    } catch {
      this.error.set(
        'No se pudo copiar. Selecciona la contraseña para copiarla manualmente o descarga el archivo TXT.',
      );
    } finally {
      this.copying.set(false);
    }
  }
  accessText(): string {
    return [
      'CLÍNICA GO · ACCESO TEMPORAL',
      '',
      `Colaborador: ${this.access.name}`,
      `Correo: ${this.access.email}`,
      `Contraseña temporal: ${this.access.password}`,
      '',
      'CONSULTORIOS ASIGNADOS',
      ...this.access.offices.map(
        (o) =>
          `${o.name} · Código de sucursal: ${o.code || 'No disponible; solicítalo al administrador.'}`,
      ),
      '',
      'Para iniciar sesión, selecciona SOY COLABORADOR e introduce el código de sucursal, tu correo y esta contraseña.',
      'Debes cambiar la contraseña en el primer inicio de sesión.',
      'Guarda este archivo en un lugar privado y compártelo únicamente con el colaborador.',
    ].join('\r\n');
  }
  downloadAccess(): void {
    this.error.set('');
    let url = '';
    const anchor = document.createElement('a');
    try {
      const blob = new Blob(['\uFEFF', this.accessText()], { type: 'text/plain;charset=utf-8' });
      url = URL.createObjectURL(blob);
      anchor.href = url;
      anchor.download = `clinica-go-acceso-colaborador-${new Date().toISOString().replace(/[:.]/g, '-')}.txt`;
      document.body.appendChild(anchor);
      anchor.click();
      this.downloaded.set(true);
    } catch {
      this.error.set(
        'No se pudo descargar el archivo. Copia y guarda los datos antes de continuar.',
      );
    } finally {
      anchor.remove();
      if (url) setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
  }
  confirm(): void {
    if (this.acknowledged() && !this.copying()) this.confirmed.emit();
  }
}
