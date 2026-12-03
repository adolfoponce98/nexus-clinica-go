import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { LucideAngularModule, ClipboardList, RotateCcw, Trash2 } from 'lucide-angular';
@Component({
  selector: 'app-patient-draft-recovery',
  standalone: true,
  imports: [LucideAngularModule],
  template: `<section>
    <span class="emblem"><lucide-icon [img]="icons.ClipboardList" [size]="28" /></span>
    <span class="eyebrow">Registro pendiente</span>
    <h2>¿Continuamos con tu paciente?</h2>
    <p>
      Encontramos información de un paciente que todavía no se ha enviado. Puedes recuperar lo que
      capturaste o descartarlo para comenzar un registro nuevo.
    </p>
    <small>Guardado en este dispositivo · {{ date }}</small>
    <div>
      <button class="secondary" (click)="dialog.close('discard')">
        <lucide-icon [img]="icons.Trash2" [size]="16" />Descartar datos
      </button>
      <button class="primary" (click)="dialog.close('resume')">
        <lucide-icon [img]="icons.RotateCcw" [size]="16" />Continuar registro
      </button>
    </div>
  </section>`,
  styles: [
    `
      section {
        padding: 28px;
        text-align: center;
        background: var(--bg-secondary);
        color: var(--text-main);
      }
      .emblem {
        display: grid;
        place-items: center;
        width: 62px;
        height: 62px;
        margin: 0 auto 16px;
        border-radius: 20px;
        background: var(--brand-gradient);
        color: white;
      }
      .eyebrow {
        color: var(--accent-color);
        font-size: 10px;
        text-transform: uppercase;
        letter-spacing: 0.12em;
        font-weight: 800;
      }
      h2 {
        font-size: 22px;
        font-weight: 800;
        margin: 8px 0 12px;
      }
      p {
        font-size: 13px;
        line-height: 1.7;
        color: var(--text-muted);
      }
      small {
        display: block;
        margin: 16px 0;
        font-size: 11px;
        color: var(--text-muted);
      }
      section > div {
        display: flex;
        gap: 10px;
        justify-content: center;
        flex-wrap: wrap;
      }
      button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        padding: 12px 16px;
        border-radius: 13px;
        font-size: 12px;
        font-weight: 750;
        cursor: pointer;
      }
      .primary {
        background: var(--brand-gradient);
        color: white;
      }
      .secondary {
        background: var(--bg-primary);
        border: 1px solid var(--border-color);
        color: var(--text-main);
      }
    `,
  ],
})
export class PatientDraftRecoveryComponent {
  readonly icons = { ClipboardList, RotateCcw, Trash2 };
  readonly dialog = inject(MatDialogRef<PatientDraftRecoveryComponent>);
  readonly data = inject<{ updatedAt: number }>(MAT_DIALOG_DATA);
  readonly date = new Date(this.data.updatedAt).toLocaleString('es-MX');
}
