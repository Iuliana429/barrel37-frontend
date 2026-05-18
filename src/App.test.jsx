import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { expect, test, vi } from 'vitest';
import '@testing-library/jest-dom'; // CRUCIAL: Aceasta linie repara eroarea din pozele tale
import App from './App';

// Simulam ResizeObserver pentru graficele Recharts (altfel Recharts da eroare in teste)
global.ResizeObserver = vi.fn().mockImplementation(() => ({
    observe: vi.fn(),
    unobserve: vi.fn(),
    disconnect: vi.fn(),
}));

test('pagina de landing se randeaza si butonul de intrare functioneaza', async () => {
    render(<App />);

    // Verificam titlul brandului
    expect(screen.getByText(/Barrel 37/i)).toBeInTheDocument();

    // Gasim butonul de intrare si intram
    const enterBtn = screen.getByText(/Enter the Tavern/i);
    fireEvent.click(enterBtn);

    // Verificam ca am ajuns la tabel (folosim waitFor pentru ca avem animatii Framer Motion)
    await waitFor(() => {
        expect(screen.getByText(/Inventory Management/i)).toBeInTheDocument();
    });
});

test('adaugarea unui item nou actualizeaza lista si banner-ul', async () => {
    render(<App />);

    fireEvent.click(screen.getByText(/Enter the Tavern/i));

    // Asteptam sa apara butonul de adaugare
    await waitFor(() => screen.getByText(/\+ Add Item/i));
    fireEvent.click(screen.getByText(/\+ Add Item/i));

    // Completam formularul (folosim placeholder sau label daca exista)
    const inputs = screen.getAllByRole('textbox');
    const priceInput = screen.getByRole('spinbutton'); // input type="number"

    fireEvent.change(inputs[0], { target: { value: 'Bautura Noua' } });
    fireEvent.change(priceInput, { target: { value: '99' } });

    // Salvam
    fireEvent.click(screen.getByText(/Save to Ledger/i));

    // Verificam banner-ul de activitate
    await waitFor(() => {
        expect(screen.getByText(/Added: Bautura Noua/i)).toBeInTheDocument();
    });
});

test('navigarea intre Inventory si Insights functioneaza', async () => {
    render(<App />);
    fireEvent.click(screen.getByText(/Enter the Tavern/i));

    // Gasim tab-ul de Insights
    await waitFor(() => screen.getByText(/Insights/i));
    const insightsBtn = screen.getByText(/Insights/i);
    fireEvent.click(insightsBtn);

    // Verificam titlul din pagina de Insights
    await waitFor(() => {
        expect(screen.getByText(/Data Insights & Analytics/i)).toBeInTheDocument();
    });


    //npx playwright test --ui
});