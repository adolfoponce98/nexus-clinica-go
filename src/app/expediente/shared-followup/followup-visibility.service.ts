import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from '../../auth/auth.service';
import { ClinicApiService } from '../../reporting/clinic-api.service';
import { API_URLS } from '../../config/api-urls';
import {
  FollowupVisibility,
  defaultFollowupVisibility,
  normalizeVisibility,
} from './followup-visibility';
@Injectable({ providedIn: 'root' })
export class FollowupVisibilityService {
  private auth = inject(AuthService);
  private api = inject(ClinicApiService);
  private scope = '';
  private pending?: Promise<FollowupVisibility>;
  private loadedAt = 0;
  private current = signal(defaultFollowupVisibility());
  private key() {
    const s = this.auth.getSession();
    return JSON.stringify([s?.email, s?.idDoctor || s?.email]);
  }
  private ensureScope() {
    const key = this.key();
    if (key !== this.scope) {
      this.scope = key;
      this.loadedAt = 0;
      this.pending = undefined;
      this.current.set(defaultFollowupVisibility());
    }
    return key;
  }
  get value() {
    this.ensureScope();
    return this.current();
  }
  async load(force = false): Promise<FollowupVisibility> {
    const scope = this.ensureScope();
    if (!force && this.loadedAt && Date.now() - this.loadedAt < 300_000) return this.current();
    if (this.pending) return this.pending;
    const pending = this.api
      .post(API_URLS.SYNC_CLINIC_DATA, { resources: ['followupSettings'] })
      .then((r) => {
        const settings = normalizeVisibility(r.resources?.followupSettings?.settings);
        if (scope === this.key()) {
          this.current.set(settings);
          this.loadedAt = Date.now();
        }
        return settings;
      });
    this.pending = pending;
    try {
      return await pending;
    } finally {
      if (this.pending === pending) this.pending = undefined;
    }
  }
  async save(settings: FollowupVisibility) {
    const scope = this.ensureScope();
    const normalized = normalizeVisibility(settings);
    await this.api.post(API_URLS.UPDATE_DOCTOR_PROFILE, { followupVisibility: normalized });
    if (scope !== this.key()) throw new Error('La sesión cambió. Vuelve a abrir la configuración.');
    this.current.set(normalized);
    this.loadedAt = Date.now();
  }
}
