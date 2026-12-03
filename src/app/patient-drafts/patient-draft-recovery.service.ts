import { Injectable, inject, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { PatientDraftStore, PatientDraft } from './patient-draft.store';
import { PatientDraftRecoveryComponent } from './patient-draft-recovery.component';
@Injectable({ providedIn: 'root' })
export class PatientDraftRecoveryService {
  readonly store = inject(PatientDraftStore);
  private readonly dialogs = inject(MatDialog);
  private readonly router = inject(Router);
  readonly error = signal('');
  private pendingWrite: Promise<void> = Promise.resolve();
  private reviewing = false;
  private resumeKind = '';
  private async choose(draft: PatientDraft): Promise<'resume' | 'discard' | undefined> {
    const ref = this.dialogs.open(PatientDraftRecoveryComponent, {
      data: { updatedAt: draft.updatedAt },
      disableClose: true,
      width: '540px',
      maxWidth: '94vw',
      maxHeight: '90dvh',
      panelClass: 'nexus-asset-dialog',
      autoFocus: 'first-tabbable',
      restoreFocus: true,
      ariaLabel: 'Recuperar registro de paciente pendiente',
    });
    return firstValueFrom(ref.afterClosed());
  }
  async forForm(kind: string, scope: string | null): Promise<PatientDraft | null> {
    try {
      const draft = await this.store.load(kind, scope);
      if (!draft) return null;
      if (this.resumeKind === kind) {
        this.resumeKind = '';
        return draft;
      }
      const result = await this.choose(draft);
      if (result === 'resume') return draft;
      if (result === 'discard') {
        this.store.clear(kind, scope);
        return null;
      }
      // Leave an existing draft intact if the dialog is dismissed.
      return { ...draft, value: null };
    } catch {
      this.error.set('No se pudo recuperar el borrador de este dispositivo.');
      return null;
    }
  }
  save(draft: PatientDraft, scope: string | null): Promise<void> {
    this.pendingWrite = this.store.save(draft, scope);
    return this.pendingWrite;
  }
  async offerList(): Promise<void> {
    if (this.reviewing) return;
    this.reviewing = true;
    try {
      await this.pendingWrite.catch(() => {});
      const scope = this.store.scope(),
        draft = await this.store.latest();
      if (!draft) return;
      const result = await this.choose(draft);
      if (this.store.scope() !== scope) return;
      if (result === 'discard') this.store.clear(draft.kind, scope);
      if (result === 'resume') {
        this.resumeKind = draft.kind;
        await this.router.navigate(['/expediente/nuevo'], { queryParams: { reanudar: 1 } });
      }
    } catch {
      this.error.set('No se pudo recuperar el borrador de este dispositivo.');
    } finally {
      this.reviewing = false;
    }
  }
}
