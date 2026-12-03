import { TestBed } from '@angular/core/testing';
import CryptoJS from 'crypto-js';
import { ClinicApiService } from './clinic-api.service';
import { AuthService } from '../auth/auth.service';
import { TokenInterceptorService } from '../auth/token-interceptor.service';
import { SECURITY_CONFIG } from '../config/security.config';
const encrypted = (value: any, status = 200) =>
  new Response(
    JSON.stringify({
      encryptedData: CryptoJS.AES.encrypt(
        JSON.stringify(value),
        SECURITY_CONFIG.ENCRYPTION_KEY,
      ).toString(),
    }),
    { status },
  );
function setup(response: Response) {
  TestBed.configureTestingModule({
    providers: [
      { provide: AuthService, useValue: {} },
      { provide: TokenInterceptorService, useValue: { executeWithAuth: async () => response } },
    ],
  });
  return TestBed.inject(ClinicApiService);
}
describe('Encrypted clinic errors', () => {
  it('shows the real encrypted provider error even when the HTTP status is 503', async () => {
    await expect(
      setup(
        encrypted(
          { success: false, error: 'El proveedor de IA está temporalmente saturado.' },
          503,
        ),
      ).post('https://example.test', {}),
    ).rejects.toMatchObject({
      message: 'El proveedor de IA está temporalmente saturado.',
      status: 503,
    });
  });
  it('preserves validation errors for 400 responses', async () => {
    await expect(
      setup(encrypted({ success: false, error: 'Campo inválido.' }, 400)).post(
        'https://example.test',
        {},
      ),
    ).rejects.toThrow('Campo inválido.');
  });
  it('distinguishes a missing deployment from overload and never displays HTML bodies', async () => {
    await expect(
      setup(new Response('<html>private details</html>', { status: 404 })).post(
        'https://example.test',
        {},
      ),
    ).rejects.toThrow('HTTP 404');
  });
  it('uses a readable fallback for a platform 503 without an encrypted body', async () => {
    await expect(
      setup(new Response('<html>unavailable</html>', { status: 503 })).post(
        'https://example.test',
        {},
      ),
    ).rejects.toThrow('HTTP 503');
  });
  it('still returns successful encrypted results', async () => {
    expect(
      await setup(encrypted({ success: true, data: { summaryText: 'Synthetic' } })).post(
        'https://example.test',
        {},
      ),
    ).toEqual({ success: true, data: { summaryText: 'Synthetic' } });
  });
});
