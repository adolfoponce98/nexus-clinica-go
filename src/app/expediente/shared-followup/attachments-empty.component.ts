import { Component, Input, Output, EventEmitter } from '@angular/core';
import { LucideAngularModule, Paperclip, FileImage, FileText, Plus } from 'lucide-angular';
@Component({
  selector: 'app-attachments-empty',
  standalone: true,
  imports: [LucideAngularModule],
  template: `<section class="empty" aria-label="Sin archivos adjuntos">
    <div class="preview" aria-hidden="true">
      <span><lucide-icon [img]="icons.FileImage" [size]="22" /></span>
      <div><i></i><i></i></div>
      <span><lucide-icon [img]="icons.FileText" [size]="22" /></span>
    </div>
    <div class="copy">
      <strong>Aún no hay archivos adjuntos</strong>
      <p>
        {{
          canAdd
            ? 'Añade imágenes, documentos o recetas solo si los necesitas.'
            : 'Esta consulta no tiene archivos adjuntos.'
        }}
      </p>
    </div>
    @if (canAdd) {
      <button type="button" (click)="addFiles.emit()">
        <lucide-icon [img]="icons.Plus" [size]="15" />Adjuntar archivo
      </button>
    }
  </section>`,
  styleUrl: './attachments-empty.component.css',
})
export class AttachmentsEmptyComponent {
  @Input() canAdd = false;
  @Output() addFiles = new EventEmitter<void>();
  readonly icons = { Paperclip, FileImage, FileText, Plus };
}
