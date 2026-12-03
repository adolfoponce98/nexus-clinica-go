import { Component, inject } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { LucideAngularModule, PenLine, FileCheck2, ArrowRight } from 'lucide-angular';
@Component({
  selector: 'app-missing-signature-dialog',
  standalone: true,
  imports: [LucideAngularModule],
  template: `<section aria-labelledby="missing-signature-title">
    <span class="signature-icon"><lucide-icon [img]="icons.PenLine" [size]="28" /></span>
    <span class="eyebrow">Firma pendiente</span>
    <h2 id="missing-signature-title">Aún no has configurado tu firma</h2>
    <p>Puedes cargarla en <strong>Configuración → Identidad y firma</strong>.</p>
    <div class="saved-note">
      <lucide-icon [img]="icons.FileCheck2" [size]="22" />
      <div>
        <strong>Tu consulta quedó guardada</strong>
        <p>
          Se conserva como borrador, sin firma. Después podrás abrirla desde el expediente del
          paciente y firmarla cuando hayas configurado tu firma.
        </p>
      </div>
    </div>
    <button type="button" (click)="dialog.close(true)">
      Aceptar<lucide-icon [img]="icons.ArrowRight" [size]="17" />
    </button>
  </section>`,
  styles: [
    `
      section {
        padding: 28px;
        text-align: center;
        background: var(--bg-secondary);
        color: var(--text-main);
      }
      .signature-icon {
        display: grid;
        place-items: center;
        width: 66px;
        height: 66px;
        margin: 0 auto 17px;
        border-radius: 22px;
        background: var(--brand-gradient);
        color: white;
      }
      .eyebrow {
        color: var(--accent-color);
        font-size: 10px;
        font-weight: 800;
        text-transform: uppercase;
        letter-spacing: 0.12em;
      }
      h2 {
        font-size: 23px;
        font-weight: 800;
        line-height: 1.25;
        margin: 9px 0 13px;
      }
      p {
        font-size: 13px;
        line-height: 1.65;
        color: var(--text-muted);
      }
      p strong {
        color: var(--text-main);
      }
      .saved-note {
        display: flex;
        gap: 12px;
        text-align: left;
        padding: 17px;
        border: 1px solid var(--border-color);
        border-radius: 17px;
        background: var(--bg-primary);
        margin: 20px 0;
      }
      .saved-note > lucide-icon {
        flex-shrink: 0;
        color: var(--accent-color);
      }
      .saved-note strong {
        font-size: 13px;
      }
      .saved-note p {
        margin-top: 6px;
        font-size: 12px;
      }
      button {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 9px;
        width: 100%;
        padding: 13px;
        border-radius: 14px;
        background: var(--brand-gradient);
        color: white;
        font-size: 13px;
        font-weight: 800;
        cursor: pointer;
      }
      button:focus-visible {
        outline: 2px solid var(--accent-color);
        outline-offset: 4px;
      }
    `,
  ],
})
export class MissingSignatureDialogComponent {
  readonly icons = { PenLine, FileCheck2, ArrowRight };
  readonly dialog = inject(MatDialogRef<MissingSignatureDialogComponent>);
}
