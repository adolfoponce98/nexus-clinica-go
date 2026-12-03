import { TestBed } from '@angular/core/testing';
import { PriceVisibilityService } from './price-visibility.service';
import { AuthService } from './auth.service';
describe('owner-only service price visibility', () => {
  let session: any, office: any;
  beforeEach(() => {
    session = { email: 'owner', typeUser: 1 };
    office = { id: 'office' };
    TestBed.configureTestingModule({
      providers: [
        {
          provide: AuthService,
          useValue: { getSession: () => session, getSucursal: () => office },
        },
      ],
    });
  });
  it('masks prices by default and lets only the owner unmask the selected office', () => {
    const prices = TestBed.inject(PriceVisibilityService);
    expect(prices.format(500)).toBe('***');
    office.showServicePricesToOwner = true;
    expect(prices.visible()).toBe(true);
    expect(prices.format(500)).toContain('500.00');
    expect(prices.format(500, { id: 'other' })).toBe('***');
  });
  it('always masks employee and administrator prices even if the office opts in', () => {
    office.showServicePricesToOwner = true;
    session = { email: 'assistant', idDoctor: 'owner', typeUser: 1 };
    const prices = TestBed.inject(PriceVisibilityService);
    expect(prices.isOwner()).toBe(false);
    expect(prices.format(500)).toBe('***');
    session = { email: 'assistant', typeUser: 2 };
    expect(prices.format(500)).toBe('***');
  });
});
