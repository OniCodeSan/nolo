import { test, expect } from '@playwright/test';
import { waitForAppReady } from './helpers.js';
import { daysBetween, normalizeRange, formatDates, paramToDate, dateToParam } from '../src/utils/dates.js';

test.describe('Date di noleggio', () => {
  test('giorni di calendario, anche tra mesi e anni diversi', () => {
    expect(daysBetween({ d: 30, m: 11, y: 2026 }, { d: 4, m: 0, y: 2027 })).toBe(5);
    expect(daysBetween({ d: 30, m: 11 }, { d: 4, m: 0 })).toBe(5);
    expect(daysBetween({ d: 30, m: 0, y: 2027 }, { d: 2, m: 1, y: 2027 })).toBe(3);
    expect(daysBetween({ d: 27, m: 1, y: 2027 }, { d: 1, m: 2, y: 2027 })).toBe(2);
    expect(daysBetween({ d: 27, m: 2, y: 2027 }, { d: 29, m: 2, y: 2027 })).toBe(2); // ora legale
    expect(daysBetween(null, null)).toBe(0);
  });

  test('le date passate o incoerenti vengono scartate', () => {
    const now = new Date(2026, 11, 30, 9);
    const none = { from: null, to: null };
    expect(normalizeRange({ d: 4, m: 5, y: 2026 }, { d: 14, m: 5, y: 2026 }, now)).toEqual(none);
    expect(normalizeRange('2026-06-18', '2026-06-22', now)).toEqual(none);
    const today = { d: 30, m: 11, y: 2026 };
    expect(normalizeRange(today, { d: 4, m: 0, y: 2027 }, now)).toEqual({ from: today, to: { d: 4, m: 0, y: 2027 } });
    expect(normalizeRange(today, today, now)).toEqual({ from: today, to: null });
  });

  test('etichetta e parametro URL conservano l\'anno', () => {
    expect(formatDates({ d: 30, m: 11, y: 2026 }, { d: 4, m: 0, y: 2027 })).toBe('30 dic — 4 gen');
    const d = { d: 4, m: 0, y: 2027 };
    expect(paramToDate(dateToParam(d))).toEqual(d);
  });
});

test.describe('Ricerca su mobile', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('"Rimuovi località" senza altri criteri non fa crashare la pagina', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('moviq.search.v1', JSON.stringify({
      location: 'Zzzcittàinesistente', from: null, to: null, category: null,
    })));
    await page.goto('/cerca');
    await waitForAppReady(page);
    await page.getByRole('button', { name: 'Solo necessari' }).click().catch(() => {});
    await page.getByRole('button', { name: 'Rimuovi località' }).click();
    await expect(page.getByText('Aggiungi destinazione')).toBeVisible();
    await expect(page.getByText('Qualcosa è andato storto')).toHaveCount(0);
  });
});
