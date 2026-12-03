import { Injectable, inject, signal } from '@angular/core';
import { AuthService } from '../../auth/auth.service';
import { environment } from '../../../environments/environment';

export interface ContextHelpTip {
  id: string;
  title: string;
  description: string;
}
export interface ContextHelpTarget {
  tip: ContextHelpTip;
  element: HTMLElement;
}

@Injectable({ providedIn: 'root' })
export class ContextHelpService {
  private readonly auth = inject(AuthService);
  private readonly targets = new Set<ContextHelpTarget>();
  private readonly closed = new Set<string>();
  readonly revision = signal(0);
  readonly active = signal<ContextHelpTarget | null>(null);
  private key(id: string): string {
    const session = this.auth.getSession();
    return `clinica-go:help:v1:${environment.firebaseConfig.projectId}:${JSON.stringify([session?.email || '', session?.idDoctor || session?.email || ''])}:${id}`;
  }
  register(target: ContextHelpTarget): () => void {
    this.targets.add(target);
    this.revision.update((n) => n + 1);
    return () => {
      this.targets.delete(target);
      if (this.active() === target) this.active.set(null);
      this.revision.update((n) => n + 1);
    };
  }
  private dismissed(id: string): boolean {
    const key = this.key(id);
    try {
      return this.closed.has(key) || localStorage.getItem(key) === 'closed';
    } catch {
      return this.closed.has(key);
    }
  }
  refresh(): void {
    // Never cover another dialog, or teach actions the user cannot perform.
    if (document.querySelector('.cdk-overlay-backdrop, dialog[open]')) {
      this.active.set(null);
      return;
    }
    const target = [...this.targets].reverse().find(({ tip, element }) => {
      if (
        this.dismissed(tip.id) ||
        !element.isConnected ||
        element.matches(':disabled, [aria-disabled="true"]')
      )
        return false;
      const r = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        r.width > 0 &&
        r.height > 0 &&
        r.bottom > 0 &&
        r.top < innerHeight &&
        r.right > 0 &&
        r.left < innerWidth &&
        style.visibility !== 'hidden' &&
        !element.closest('[hidden], [inert]')
      );
    });
    this.active.set(target || null);
  }
  dismiss(): void {
    const target = this.active();
    if (!target) return;
    const key = this.key(target.tip.id);
    this.closed.add(key);
    try {
      localStorage.setItem(key, 'closed');
    } catch {
      /* Keep dismissal for this session. */
    }
    this.active.set(null);
    this.revision.update((n) => n + 1);
  }
  replay(): void {
    for (const id of ['new-patient', 'new-consultation', 'consultation-dictation']) {
      const key = this.key(id);
      this.closed.delete(key);
      try {
        localStorage.removeItem(key);
      } catch {
        /* Storage may be unavailable. */
      }
    }
    this.revision.update((n) => n + 1);
    this.refresh();
  }
}
