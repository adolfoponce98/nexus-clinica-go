import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from './auth.service';
@Injectable({ providedIn: 'root' })
export class OfficeRequirementService {
  private readonly auth = inject(AuthService);
  readonly requested = signal(false);
  hasOffice(): boolean {
    return (this.auth.getAllBranches() || []).some(
      (office) =>
        !!(office.idConsultorio || office.id) &&
        office.active !== false &&
        office.disabled !== true &&
        office.status !== 'disabled' &&
        office.activo !== false,
    );
  }
  requireOffice(): boolean {
    if (this.hasOffice()) return true;
    this.requested.set(true);
    return false;
  }
}
