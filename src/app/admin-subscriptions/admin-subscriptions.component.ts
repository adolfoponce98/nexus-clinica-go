import { Component, ElementRef, OnInit, ViewChild, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  LucideAngularModule,
  ShieldCheck,
  Search,
  RefreshCw,
  Gift,
  CalendarDays,
  UserRound,
  Mail,
  Crown,
  X,
  LoaderCircle,
  History,
  CircleAlert,
  Check,
  ArrowDown,
} from 'lucide-angular';
import { AuthService } from '../auth/auth.service';
import { ClinicApiService } from '../reporting/clinic-api.service';
import { API_URLS } from '../config/api-urls';
interface ManualPlan {
  id: string;
  title: string;
  months: number;
  limits: Record<string, number | null>;
}
interface Doctor {
  id: string;
  name: string;
  email: string;
  revision: number;
  hasStripeSubscription: boolean;
  entitlements: {
    active: boolean;
    planName: string;
    expiresAt: string | null;
    paidThrough: string | null;
    source: string;
    status: string;
  };
  manual: {
    title: string;
    status: string;
    active: boolean;
    grantedAt: string;
    grantedBy: string;
    reason: string;
    accessExpiresAt: string;
  } | null;
}
@Component({
  selector: 'app-admin-subscriptions',
  standalone: true,
  imports: [CommonModule, FormsModule, LucideAngularModule],
  templateUrl: './admin-subscriptions.component.html',
  styleUrl: './admin-subscriptions.component.css',
})
export class AdminSubscriptionsComponent implements OnInit {
  private readonly api = inject(ClinicApiService);
  private readonly auth = inject(AuthService);
  @ViewChild('editor') editor?: ElementRef<HTMLDialogElement>;
  readonly icons = {
    ShieldCheck,
    Search,
    RefreshCw,
    Gift,
    CalendarDays,
    UserRound,
    Mail,
    Crown,
    X,
    LoaderCircle,
    History,
    CircleAlert,
    Check,
    ArrowDown,
  };
  readonly authorized =
    !this.auth.getSession()?.idDoctor &&
    Number(this.auth.getSession()?.typeUser ?? this.auth.getSession()?.role) === 1 &&
    ['ponceadolfo00@gmail.com', 'erik.poncemeza@hotmail.com'].includes(
      String(this.auth.getSession()?.email || '')
        .trim()
        .toLowerCase(),
    );
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly doctors = signal<Doctor[]>([]);
  readonly plans = signal<ManualPlan[]>([]);
  readonly nextCursor = signal<string | null>(null);
  readonly error = signal('');
  readonly notice = signal('');
  readonly modalError = signal('');
  readonly query = signal('');
  readonly selected = signal<Doctor | null>(null);
  readonly action = signal<'assign' | 'revoke'>('assign');
  readonly visibleDoctors = computed(() => {
    const q = this.query().trim().toLocaleLowerCase('es-MX');
    return this.doctors().filter(
      (d) => !q || `${d.name} ${d.email}`.toLocaleLowerCase('es-MX').includes(q),
    );
  });
  readonly periods = [
    { months: 1, label: 'Mensual · 30 días' },
    { months: 3, label: 'Trimestral · 3 meses' },
    { months: 6, label: 'Semestral · 6 meses' },
    { months: 12, label: 'Anual · 12 meses' },
  ];
  planId = '';
  months = 1;
  reason = '';
  private pending: { key: string; id: string } | null = null;
  ngOnInit() {
    if (this.authorized) void this.load();
  }
  periodLabel(months: number) {
    return this.periods.find((p) => p.months === months)?.label || 'Vigencia a elegir';
  }
  selectedPlan() {
    return this.plans().find((p) => p.id === this.planId);
  }
  planChanged() {
    this.months = this.selectedPlan()?.months || 1;
  }
  valid() {
    return (
      !!this.selected() &&
      this.reason.trim().length >= 5 &&
      this.reason.trim().length <= 500 &&
      (this.action() === 'revoke' || (!!this.selectedPlan() && [1, 3, 6, 12].includes(this.months)))
    );
  }
  async load(more = false, exactEmail = '') {
    if (this.loading() || this.saving() || !this.authorized) return;
    this.loading.set(true);
    this.error.set('');
    try {
      const result = await this.api.post(API_URLS.ADMIN_CLINICA_GO_SUBSCRIPTIONS, {
        action: 'list',
        ...(more ? { cursor: this.nextCursor() } : {}),
        ...(exactEmail ? { doctorId: exactEmail.trim().toLowerCase() } : {}),
        includePlans: !more,
      });
      this.doctors.update((rows) =>
        more
          ? [...new Map([...rows, ...result.doctors].map((d) => [d.id, d])).values()]
          : result.doctors,
      );
      this.nextCursor.set(result.nextCursor || null);
      if (result.plans) this.plans.set(result.plans);
    } catch (error: any) {
      this.error.set(error.message || 'No se pudo cargar el panel.');
    } finally {
      this.loading.set(false);
    }
  }
  lookup() {
    if (this.query().trim().includes('@')) void this.load(false, this.query());
  }
  resetSearch() {
    this.query.set('');
    void this.load();
  }
  open(doctor: Doctor, action: 'assign' | 'revoke') {
    if (this.saving()) return;
    this.selected.set(doctor);
    this.action.set(action);
    this.planId = this.plans()[0]?.id || '';
    this.planChanged();
    this.reason = '';
    this.modalError.set('');
    this.pending = null;
    this.editor?.nativeElement.showModal();
  }
  close(event?: Event) {
    event?.preventDefault();
    if (this.saving()) return;
    this.editor?.nativeElement.close();
    this.selected.set(null);
    this.pending = null;
  }
  async save() {
    if (this.saving() || !this.valid()) return;
    const doctor = this.selected()!;
    const payload = {
      action: this.action(),
      doctorId: doctor.id,
      revision: doctor.revision,
      reason: this.reason.trim(),
      ...(this.action() === 'assign' ? { planId: this.planId, months: this.months } : {}),
    };
    const key = JSON.stringify(payload);
    if (this.pending?.key !== key) this.pending = { key, id: crypto.randomUUID() };
    this.saving.set(true);
    this.modalError.set('');
    this.notice.set('');
    try {
      const result = await this.api.post(API_URLS.ADMIN_CLINICA_GO_SUBSCRIPTIONS, {
        ...payload,
        requestId: this.pending!.id,
      });
      this.doctors.update((rows) =>
        rows.map((row) => (row.id === result.doctor.id ? result.doctor : row)),
      );
      this.notice.set(
        this.action() === 'assign'
          ? `Cortesía activada para ${doctor.name}.`
          : `Cortesía retirada de ${doctor.name}.`,
      );
      if (doctor.id === this.auth.getSession()?.email)
        window.dispatchEvent(new Event('clinic-billing-refresh'));
      this.editor?.nativeElement.close();
      this.selected.set(null);
      this.pending = null;
    } catch (error: any) {
      this.modalError.set(error.message || 'No se pudo guardar la asignación.');
    } finally {
      this.saving.set(false);
    }
  }
}
