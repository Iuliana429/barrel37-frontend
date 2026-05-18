import { useState } from 'react';

export const useMenu = (initialData) => {
    const [items, setItems] = useState(initialData);

    // CRUD Operations
    const addItem = (item) => setItems([...items, { ...item, id: Date.now() }]);

    const updateItem = (id, updatedItem) =>
        setItems(items.map(i => i.id === id ? updatedItem : i));

    const deleteItem = (id) => setItems(items.filter(i => i.id !== id));

    return { items, addItem, updateItem, deleteItem };
};