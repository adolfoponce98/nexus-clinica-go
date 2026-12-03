import { versionedFetch } from '../auth/sync-cache';
import { Injectable, inject } from '@angular/core';
import CryptoJS from 'crypto-js';
import { AuthService } from '../auth/auth.service';
import { TokenInterceptorService } from '../auth/token-interceptor.service';
import { SECURITY_CONFIG } from '../config/security.config';

@Injectable({ providedIn: 'root' })
export class ClinicApiService {
  private readonly auth = inject(AuthService);
  private readonly tokens = inject(TokenInterceptorService);
  async post(url: string, payload: unknown): Promise<any> {
    const encryptedData = CryptoJS.AES.encrypt(
      JSON.stringify(payload),
      SECURITY_CONFIG.ENCRYPTION_KEY,
    ).toString();
    const response = await this.tokens.executeWithAuth((token) =>
      versionedFetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-app-signature': SECURITY_CONFIG.APP_SECRET_HEADER,
          'x-client-source': 'angular',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ encryptedData }),
      }),
    );
    let envelope: any;
    try {
      envelope = await response.json();
    } catch {
      envelope = null;
    }
    let data: any;
    if (typeof envelope?.encryptedData === 'string') {
      try {
        data = JSON.parse(
          CryptoJS.AES.decrypt(envelope.encryptedData, SECURITY_CONFIG.ENCRYPTION_KEY).toString(
            CryptoJS.enc.Utf8,
          ),
        );
      } catch {
        /* Use the HTTP status when the body is not a valid encrypted response. */
      }
    }
    if (!response.ok || !data?.success) {
      const fallback =
        response.status === 404
          ? 'El servicio solicitado no está desplegado en este ambiente (HTTP 404).'
          : [502, 503, 504].includes(response.status)
            ? 'El servicio está temporalmente no disponible. Intenta nuevamente en unos minutos (HTTP ' +
              response.status +
              ').'
            : response.status === 429
              ? 'Se alcanzó el límite de solicitudes. Intenta nuevamente más tarde (HTTP 429).'
              : response.status === 403
                ? 'No tienes permiso para realizar esta operación (HTTP 403).'
                : response.ok
                  ? 'El servicio devolvió una respuesta inválida. Intenta nuevamente.'
                  : 'No se pudo completar la solicitud (HTTP ' + response.status + ').';
      const message =
        typeof data?.error === 'string' && data.error.trim()
          ? data.error
          : typeof envelope?.error === 'string' && envelope.error.trim()
            ? envelope.error
            : fallback;
      throw Object.assign(new Error(message), {
        name: 'ClinicApiResponseError',
        status: response.status,
        code: data?.code,
      });
    }
    return data;
  }
  branchId(): string {
    const branch = this.auth.getSucursal();
    return branch?.idConsultorio || branch?.id || '';
  }
  mergeAppointment(appointment: any, branchId: string): void {
    if (branchId !== this.branchId()) return;
    const cached = this.auth.getCachedAppointments();
    const index = cached.findIndex((a) =>
      appointment.appointmentId && a.appointmentId
        ? a.appointmentId === appointment.appointmentId
        : a.date === appointment.date && a.time === appointment.time,
    );
    if (index >= 0) cached[index] = { ...cached[index], ...appointment };
    else cached.push(appointment);
    this.auth.saveCachedAppointments(cached, true);
  }
}
