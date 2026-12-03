import { TestBed } from '@angular/core/testing';
import { webcrypto } from 'node:crypto';
import { PatientDraftStore, PatientDraft } from './patient-draft.store';
import { AuthService } from '../auth/auth.service';
describe('encrypted patient registration drafts', () => {
  let session: any, office: any, store: PatientDraftStore, key: CryptoKey;
  const draft: PatientDraft = {
    kind: 'patient-identification',
    value: {
      firstName: 'Ana López',
      familyBackground: { diabetes: true },
      cellphone: '3312345678',
    },
    tab: 3,
    extra: { notes: 'Información clínica' },
    requestId: 'stable-registration-id',
    updatedAt: 123,
  };
  beforeEach(async () => {
    localStorage.clear();
    vi.stubGlobal('crypto', webcrypto);
    session = { email: 'doctor', typeUser: 1 };
    office = { idConsultorio: 'office-a' };
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { getSession: () => session, getSucursal: () => office },
        },
      ],
    });
    store = TestBed.inject(PatientDraftStore);
    key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    vi.spyOn(store as any, 'key').mockResolvedValue(key);
  });
  afterEach(() => vi.unstubAllGlobals());
  it('recovers all form values, the tab and idempotency id without plaintext clinical data', async () => {
    await store.save(draft);
    const saved = localStorage.getItem(localStorage.key(0)!)!;
    expect(saved).not.toContain('Ana López');
    expect(saved).not.toContain('3312345678');
    expect(saved).not.toContain('Información clínica');
    expect(await store.load(draft.kind)).toEqual(draft);
    expect(await store.latest()).toEqual(draft);
    await expect(crypto.subtle.exportKey('raw', key)).rejects.toThrow();
  });
  it('does not offer another account or office drafts', async () => {
    await store.save(draft);
    office = { id: 'office-b' };
    expect(await store.latest()).toBeNull();
    office = { id: 'office-a' };
    session = { email: 'other-doctor' };
    expect(await store.latest()).toBeNull();
    session = { email: 'doctor' };
    expect(await store.latest()).toEqual(draft);
  });
  it('discard or successful completion cannot be undone by an in-flight save', async () => {
    let finish!: (key: CryptoKey) => void;
    (store as any).key.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
    const writing = store.save(draft);
    store.clear(draft.kind);
    finish(key);
    await writing;
    expect(await store.load(draft.kind)).toBeNull();
  });
  it('refuses altered ciphertext instead of restoring changed clinical fields', async () => {
    await store.save(draft);
    const name = localStorage.key(0)!,
      saved = JSON.parse(localStorage.getItem(name)!);
    saved.ciphertext = (saved.ciphertext[0] === 'A' ? 'B' : 'A') + saved.ciphertext.slice(1);
    localStorage.setItem(name, JSON.stringify(saved));
    await expect(store.load(draft.kind)).rejects.toThrow();
  });
});
