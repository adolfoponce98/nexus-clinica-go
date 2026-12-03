import {
  EmployeeAccessDialogComponent,
  employeeAccessOffices,
} from './employee-access-dialog.component';

describe('employee temporary access delivery', () => {
  let c: EmployeeAccessDialogComponent;
  beforeEach(() => {
    c = new EmployeeAccessDialogComponent();
    c.access = {
      name: 'Ana López',
      email: 'ana@example.com',
      password: 'Temporal!123',
      offices: [
        { name: 'Centro', code: '001234' },
        { name: 'Norte', code: '654321' },
      ],
    };
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  it('includes the employee, temporary password, every assigned office code and first-login instructions in the TXT', () => {
    const text = c.accessText();
    for (const value of [
      'Ana López',
      'ana@example.com',
      'Temporal!123',
      '001234',
      '654321',
      'SOY COLABORADOR',
      'cambiar la contraseña',
    ])
      expect(text).toContain(value);
  });
  it('requires explicit confirmation that the access details were saved before closing', () => {
    const emit = vi.spyOn(c.confirmed, 'emit');
    c.confirm();
    expect(emit).not.toHaveBeenCalled();
    c.acknowledged.set(true);
    c.confirm();
    expect(emit).toHaveBeenCalledOnce();
  });
  it('copies the actual password and never reports success if clipboard access fails', async () => {
    const writeText = vi
      .fn()
      .mockRejectedValueOnce(new Error('denied'))
      .mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    await c.copyPassword();
    expect(c.copied()).toBe(false);
    expect(c.error()).toContain('No se pudo copiar');
    expect(c.copying()).toBe(false);
    await c.copyPassword();
    expect(writeText).toHaveBeenLastCalledWith('Temporal!123');
    expect(c.copied()).toBe(true);
    expect(c.error()).toBe('');
    expect(c.acknowledged()).toBe(false);
  });
  it('downloads UTF-8 text without adding credentials to persistent storage', async () => {
    let downloadedBlob: Blob | undefined;
    const create = vi.fn((blob: Blob) => {
      downloadedBlob = blob;
      return 'blob:employee-test';
    });
    vi.stubGlobal('URL', { createObjectURL: create, revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const storage = vi.spyOn(Storage.prototype, 'setItem');
    c.downloadAccess();
    expect(click).toHaveBeenCalledOnce();
    expect(c.downloaded()).toBe(true);
    expect(storage).not.toHaveBeenCalled();
    expect(downloadedBlob?.type).toBe('text/plain;charset=utf-8');
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(downloadedBlob!);
    });
    expect(text).toContain('Contraseña temporal: Temporal!123');
    expect(text).toContain('Código de sucursal: 001234');
  });
  it('uses only assigned offices and never substitutes Firestore IDs for login codes', () => {
    expect(
      employeeAccessOffices(
        ['b', 'a', 'b', 'missing'],
        [
          { id: 'a', name: 'Centro', codigoConsultorio: '001234' },
          { idConsultorio: 'b', nombreConsultorio: 'Norte', codigoConsultorio: 654321 },
          { id: 'other', codigoConsultorio: '999999' },
        ],
      ),
    ).toEqual([
      { name: 'Norte', code: '654321' },
      { name: 'Centro', code: '001234' },
      { name: 'Consultorio asignado', code: '' },
    ]);
  });
});
