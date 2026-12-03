import { FollowupVitalsComponent } from './followup-vitals.component';
const clipboard = (text: string) =>
  ({
    clipboardData: { getData: () => text },
    preventDefault: vi.fn(),
  }) as unknown as ClipboardEvent;
describe('Vitals capture', () => {
  it('separates pasted blood pressure into the existing numeric keys, notifying once', () => {
    const c = new FollowupVitalsComponent();
    const emit = vi.spyOn(c.changed, 'emit');
    c.pastePressure(clipboard('120/80 mmHg'));
    expect(c.value).toEqual({ systolic: 120, diastolic: 80 });
    expect(emit).toHaveBeenCalledTimes(1);
  });
  it('handles decimal comma and clearing without filling clinical defaults or changing disabled values', () => {
    const c = new FollowupVitalsComponent();
    expect(c.value).toEqual({});
    c.pasteMeasure(clipboard('72,5'), 'weight');
    expect(c.value['weight']).toBe(72.5);
    c.set('weight', '');
    expect(c.value['weight']).toBeNull();
    c.disabled = true;
    c.pastePressure(clipboard('120/80'));
    c.set('weight', 90);
    expect(c.value).toEqual({ weight: null });
  });
});
