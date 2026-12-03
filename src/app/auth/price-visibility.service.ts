import { Injectable, inject } from '@angular/core';
import { AuthService } from './auth.service';
@Injectable({ providedIn: 'root' })
export class PriceVisibilityService {
  private readonly auth = inject(AuthService);
  isOwner(): boolean {
    const s = this.auth.getSession();
    return !!s && !s.idDoctor && ![2, 3].includes(Number(s.typeUser ?? s.role));
  }
  visible(office?: any): boolean {
    return this.isOwner() && (office || this.auth.getSucursal())?.showServicePricesToOwner === true;
  }
  format(value: any, office?: any): string {
    if (!this.visible(office)) return '***';
    return value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value))
      ? new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' }).format(Number(value))
      : 'Por definir';
  }
}
