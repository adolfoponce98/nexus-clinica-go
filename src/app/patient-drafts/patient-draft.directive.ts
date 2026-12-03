import {
  Directive,
  inject,
  Input,
  Output,
  EventEmitter,
  AfterViewInit,
  OnChanges,
  OnDestroy,
  HostListener,
} from '@angular/core';
import { FormGroupDirective } from '@angular/forms';
import { Subscription } from 'rxjs';
import { PatientDraftRecoveryService } from './patient-draft-recovery.service';
@Directive({ selector: '[appPatientDraft]', standalone: true })
export class PatientDraftDirective implements AfterViewInit, OnChanges, OnDestroy {
  @Input() draftEnabled = true;
  @Input() draftKind = 'patient-identification';
  @Input() draftTab = 1;
  @Input() draftExtra: any;
  @Output() draftTabChange = new EventEmitter<number>();
  @Output() draftExtraChange = new EventEmitter<any>();
  private readonly group = inject(FormGroupDirective, { self: true });
  private readonly recovery = inject(PatientDraftRecoveryService);
  private scope: string | null = null;
  private ready = false;
  private completed = false;
  private initial = '';
  private subscription?: Subscription;
  requestId: string = crypto.randomUUID();
  async ngAfterViewInit() {
    if (!this.draftEnabled) return;
    this.scope = this.recovery.store.scope();
    if (!this.scope) return;
    this.initial = JSON.stringify({ value: this.group.form.getRawValue(), extra: this.draftExtra });
    const draft = await this.recovery.forForm(this.draftKind, this.scope);
    if (this.completed) return;
    if (draft) {
      if (draft.value === null) return;
      this.group.form.patchValue(draft.value, { emitEvent: false });
      this.group.form.markAsDirty();
      this.requestId = draft.requestId;
      this.draftTabChange.emit(draft.tab || 1);
      if (draft.extra !== undefined) this.draftExtraChange.emit(draft.extra);
    }
    this.ready = true;
    this.subscription = this.group.form.valueChanges.subscribe(() => this.persist());
  }
  ngOnChanges() {
    this.persist();
  }
  @HostListener('window:pagehide') persist() {
    if (!this.draftEnabled || !this.ready || this.completed || !this.scope) return;
    const value = this.group.form.getRawValue();
    if (
      !this.group.form.dirty &&
      JSON.stringify({ value, extra: this.draftExtra }) === this.initial
    )
      return;
    void this.recovery
      .save(
        {
          kind: this.draftKind,
          value,
          tab: this.draftTab,
          extra: this.draftExtra,
          requestId: this.requestId,
          updatedAt: Date.now(),
        },
        this.scope,
      )
      .catch(() =>
        this.recovery.error.set(
          'No se pudo guardar el borrador local. Revisa el almacenamiento de tu navegador.',
        ),
      );
  }
  complete() {
    if (!this.draftEnabled) return;
    this.completed = true;
    this.subscription?.unsubscribe();
    this.recovery.store.clear(this.draftKind, this.scope);
  }
  ngOnDestroy() {
    this.persist();
    this.completed = true;
    this.subscription?.unsubscribe();
  }
}
