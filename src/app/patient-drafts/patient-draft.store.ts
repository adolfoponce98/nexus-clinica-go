import { Injectable, inject } from '@angular/core';
import * as CryptoJS from 'crypto-js';
import { AuthService } from '../auth/auth.service';
import { environment } from '../../environments/environment';
export interface PatientDraft {
  kind: string;
  value: any;
  tab: number;
  extra?: any;
  requestId: string;
  updatedAt: number;
}
const PREFIX = 'clinica-go:patient-draft:v1:';
const b64 = (v: Uint8Array) => btoa(String.fromCharCode(...v));
const bytes = (v: string) => Uint8Array.from(atob(v), (c) => c.charCodeAt(0));
@Injectable({ providedIn: 'root' })
export class PatientDraftStore {
  private readonly auth = inject(AuthService);
  private keyPromise?: Promise<CryptoKey>;
  private readonly revisions = new Map<string, number>();
  scope(): string | null {
    const user = this.auth.getSession(),
      office = this.auth.getSucursal();
    const id = office?.idConsultorio || office?.id;
    return user?.email && id
      ? CryptoJS.SHA256(
          JSON.stringify([
            environment.firebaseConfig.projectId,
            user.email,
            user.idDoctor || user.email,
            id,
          ]),
        ).toString()
      : null;
  }
  private path(kind: string, scope: string) {
    return PREFIX + scope + ':' + kind;
  }
  private key(): Promise<CryptoKey> {
    if (this.keyPromise) return this.keyPromise;
    this.keyPromise = (async () => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('clinica-go-local-draft-keys', 1);
        request.onupgradeneeded = () => request.result.createObjectStore('keys');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      const generated = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
        'encrypt',
        'decrypt',
      ]);
      return new Promise<CryptoKey>((resolve, reject) => {
        const tx = db.transaction('keys', 'readwrite'),
          store = tx.objectStore('keys');
        let chosen: CryptoKey;
        const request = store.get(environment.firebaseConfig.projectId);
        request.onsuccess = () => {
          chosen = request.result || generated;
          if (!request.result) store.put(chosen, environment.firebaseConfig.projectId);
        };
        tx.oncomplete = () => {
          db.close();
          resolve(chosen);
        };
        tx.onerror = () => {
          db.close();
          reject(tx.error);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      });
    })().catch((error) => {
      this.keyPromise = undefined;
      throw error;
    });
    return this.keyPromise;
  }
  async save(draft: PatientDraft, scope = this.scope()): Promise<void> {
    if (!scope) return;
    const path = this.path(draft.kind, scope),
      revision = (this.revisions.get(path) || 0) + 1;
    this.revisions.set(path, revision);
    const key = await this.key(),
      iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(path) },
      key,
      new TextEncoder().encode(JSON.stringify(draft)),
    );
    if (this.revisions.get(path) === revision)
      localStorage.setItem(
        path,
        JSON.stringify({
          version: 1,
          kind: draft.kind,
          updatedAt: draft.updatedAt,
          iv: b64(iv),
          ciphertext: b64(new Uint8Array(encrypted)),
        }),
      );
  }
  async load(kind: string, scope = this.scope()): Promise<PatientDraft | null> {
    if (!scope) return null;
    const path = this.path(kind, scope),
      raw = localStorage.getItem(path);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (saved.version !== 1) return null;
    const clear = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: bytes(saved.iv), additionalData: new TextEncoder().encode(path) },
      await this.key(),
      bytes(saved.ciphertext),
    );
    const result = JSON.parse(new TextDecoder().decode(clear));
    return result.kind === kind ? result : null;
  }
  clear(kind: string, scope = this.scope()): void {
    if (!scope) return;
    const path = this.path(kind, scope);
    this.revisions.set(path, (this.revisions.get(path) || 0) + 1);
    localStorage.removeItem(path);
  }
  async latest(): Promise<PatientDraft | null> {
    const scope = this.scope();
    if (!scope) return null;
    const prefix = PREFIX + scope + ':';
    let best: PatientDraft | null = null;
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(prefix)) {
        const value = await this.load(k.slice(prefix.length), scope);
        if (value && (!best || value.updatedAt > best.updatedAt)) best = value;
      }
    }
    return best;
  }
}
