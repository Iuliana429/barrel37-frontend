import { test, expect } from '@playwright/test';

test('Silver Challenge: Verificare flux complet Tavern', async ({ page }) => {
    // 1. Mergem la aplicație
    await page.goto('http://localhost:5173/');

    // 2. Click pe butonul de intrare (cel din poza ta)
    await page.getByRole('button', { name: /Enter the Tavern/i }).click();

    // 3. Verificăm că am ajuns la tabel (Management)
    await expect(page.getByText('Inventory Management')).toBeVisible();

    // 4. Testăm adăugarea unui item (folosind prompt-ul sau formularul tău)
    await page.getByRole('button', { name: /\+ Add Item/i }).click();

    // Dacă codul tău Gold folosește formularul din pagină:
    if (await page.locator('input').first().isVisible()) {
        await page.locator('input').first().fill('Test Drink');
        await page.locator('input[type="number"]').fill('50');
        await page.getByRole('button', { name: /Save to Ledger/i }).click();
    }

    // 5. Verificăm banner-ul de activitate (Silver requirement)
    await expect(page.locator('.activity-bar')).toContainText(/Added/i);

    // 6. Navigăm la Insights (Gold requirement)
    await page.getByRole('button', { name: /Insights/i }).click();

    // Verificăm că graficele sunt vizibile
    await expect(page.getByText('Price Comparison')).toBeVisible();
});