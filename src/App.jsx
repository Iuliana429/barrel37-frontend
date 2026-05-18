import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useQuery, useMutation, gql } from '@apollo/client';
import './App.css';

// --- GRAPHQL QUERIES & MUTATIONS ---
const GET_INVENTORY = gql`
  query GetInventory($page: Int, $limit: Int) {
    items(page: $page, limit: $limit) {
      data { id name price desc category { id name } }
      totalCount
    }
    statistics { totalItems averagePrice }
  }
`;

const ADD_ITEM = gql`mutation AddItem($name: String!, $price: Float!, $categoryId: ID!) { addItem(name: $name, price: $price, categoryId: $categoryId) { id } }`;
const UPDATE_ITEM = gql`mutation UpdateItem($id: ID!, $name: String!, $price: Float!, $categoryId: ID!) { updateItem(id: $id, name: $name, price: $price, categoryId: $categoryId) { id } }`;
const DELETE_ITEM = gql`mutation DeleteItem($id: ID!) { deleteItem(id: $id) }`;
const TOGGLE_GEN = gql`mutation ToggleGen($action: String!) { toggleGenerator(action: $action) }`;

//const API_BASE = "http:/localhost:5000/api";need // before local not just /
// Change this line to your live URL:
const API_BASE = "https://barrel37-backend-good.onrender.com/api";

function App() {
    const [view, setView] = useState('main');
    const [selectedItem, setSelectedItem] = useState(null);
    const [formData, setFormData] = useState({ name: '', price: '', categoryId: '1', desc: '' });
    const [isEditing, setIsEditing] = useState(false);
    const [lastActivity, setLastActivity] = useState(() => localStorage.getItem('tavern_last_action') || "");
    const [isOnline, setIsOnline] = useState(true);
    const [page, setPage] = useState(1); // Classic Pagination State

    // --- APOLLO GRAPHQL HOOKS ---
    const { data, loading, refetch } = useQuery(GET_INVENTORY, {
        variables: { page: page, limit: 6 },
        pollInterval: 2000, // Live polling requirement
    });

    const [addItem] = useMutation(ADD_ITEM, { onCompleted: () => refetch() });
    const [updateItem] = useMutation(UPDATE_ITEM, { onCompleted: () => refetch() });
    const [deleteItemMutation] = useMutation(DELETE_ITEM, { onCompleted: () => refetch() });
    const [toggleGenMutation] = useMutation(TOGGLE_GEN);

    // --- SILVER: BULLETPROOF CONNECTION CHECK ---
    useEffect(() => {
        const handleOnline = () => setIsOnline(true);
        const handleOffline = () => setIsOnline(false);
        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        const checkServer = async () => {
            if (!navigator.onLine) return;
            try {
                const res = await fetch(`${API_BASE}/items?limit=1`, { cache: 'no-store' });
                setIsOnline(res.ok);
            } catch (error) {
                setIsOnline(false);
            }
        };

        const interval = setInterval(checkServer, 3000);
        checkServer();

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
            clearInterval(interval);
        };
    }, []);

    const updateActivity = (msg) => {
        const entry = `[${new Date().toLocaleTimeString()}] ${msg}`;
        setLastActivity(entry);
        localStorage.setItem('tavern_last_action', entry);
    };

    const handleSave = async () => {
        const priceNum = parseFloat(formData.price);
        if (!formData.name.trim() || isNaN(priceNum)) return;

        if (isEditing) {
            await updateItem({ variables: { id: selectedItem.id, name: formData.name, price: priceNum, categoryId: formData.categoryId } });
            updateActivity(`Updated: ${formData.name}`);
        } else {
            await addItem({ variables: { name: formData.name, price: priceNum, categoryId: formData.categoryId } });
            updateActivity(`Added: ${formData.name}`);
        }
        setView('menu');
        setIsEditing(false);
    };

    const handleDelete = async (id, name) => {
        await deleteItemMutation({ variables: { id } });
        updateActivity(`Deleted ${name}`);

        // Safety logic: If we delete the last item on page 2, snap back to page 1
        if (data?.items?.data?.length === 1 && page > 1) {
            setPage(p => p - 1);
        }
    };

    const toggleGenerator = async (action) => {
        await toggleGenMutation({ variables: { action } });
        updateActivity(`Generator ${action}ed`);
    };

    const openEdit = (item) => {
        setSelectedItem(item);
        setFormData({ name: item.name, price: item.price, categoryId: item.category.id, desc: item.desc });
        setIsEditing(true);
        setView('form');
    };

    const getPieData = () => {
        if (!data || !data.items) return [];
        const counts = data.items.data.reduce((acc, item) => {
            const catName = item.category?.name || 'Unknown';
            acc[catName] = (acc[catName] || 0) + 1;
            return acc;
        }, {});
        return Object.keys(counts).map(key => ({ name: key, value: counts[key] }));
    };

    const COLORS = ['#8B0000', '#D4AF37', '#2C1E1E'];
    const inventoryItems = data?.items?.data || [];
    const totalPages = Math.max(1, Math.ceil((data?.items?.totalCount || 0) / 6));

    return (
        <div className="gold-app">
            <AnimatePresence mode="wait">
                {view === 'main' && (
                    <motion.div key="main" className="hero-section" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                        <svg className="gold-crest" viewBox="0 0 100 100" width="120" height="120">
                            <path d="M50 5 L90 25 V75 L50 95 L10 75 V25 Z" fill="#2C1E1E" stroke="#8B0000" strokeWidth="2" />
                            <rect x="45" y="25" width="10" height="50" fill="#D4AF37" opacity="0.4" />
                            <text x="50" y="55" fill="#D4AF37" textAnchor="middle" fontWeight="bold" fontSize="30">B</text>
                            <text x="50" y="80" fill="#D4AF37" textAnchor="middle" fontWeight="bold" fontSize="14">37</text>
                        </svg>
                        <h1 className="brand-title">Barrel 37</h1>
                        <p className="tagline">Vintage Spirit. Modern Service</p>
                        <button className="btn-gold" onClick={() => setView('menu')}>Enter the Tavern</button>
                    </motion.div>
                )}

                {(view === 'menu' || view === 'insights' || view === 'form') && (
                    <motion.div key="dash" className="dashboard-layout" initial={{ x: 50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -50, opacity: 0 }}>
                        <nav className="gold-nav">
                            <div className="nav-logo" onClick={() => setView('main')}>Barrel 37</div>
                            <div className="nav-links">
                                <button className={view === 'menu' ? 'active' : ''} onClick={() => setView('menu')}>Inventory</button>
                                <button className={view === 'insights' ? 'active' : ''} onClick={() => setView('insights')}>Insights</button>
                            </div>
                        </nav>

                        <div className="activity-bar" style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 5%' }}>
                            <span>📜 {lastActivity || "System Ready"}</span>
                            <span style={{ color: isOnline ? '#4CAF50' : '#f44336', fontWeight: 'bold' }}>
                                {isOnline ? '● Connected' : '○ Disconnected'}
                            </span>
                        </div>

                        <div className="dashboard-body">
                            {view === 'menu' && (
                                <div className="pane full-width">
                                    <div className="pane-header">
                                        <h2>Inventory Management</h2>
                                        <div style={{ display: 'flex', gap: '10px' }}>
                                            <button className="mini-btn" onClick={() => toggleGenerator('start')}>Start Gen</button>
                                            <button className="mini-btn del" onClick={() => toggleGenerator('stop')}>Stop Gen</button>
                                            <button className="btn-gold" onClick={() => { setIsEditing(false); setFormData({ name: '', price: '', categoryId: '1', desc: '' }); setView('form') }}>+ Add Item</button>
                                        </div>
                                    </div>
                                    <table className="gold-table">
                                        <thead>
                                            <tr><th>Name</th><th>Category (1:M)</th><th>Price</th><th>Actions</th></tr>
                                        </thead>
                                        <tbody>
                                            {loading && inventoryItems.length === 0 ? (
                                                <tr><td colSpan="4" style={{ textAlign: 'center', color: '#D4AF37' }}>Loading...</td></tr>
                                            ) : inventoryItems.map(item => (
                                                <tr key={item.id}>
                                                    <td>{item.name}</td>
                                                    <td><span className="badge">{item.category?.name}</span></td>
                                                    <td>{item.price} RON</td>
                                                    <td>
                                                        <button className="mini-btn" onClick={() => openEdit(item)}>Edit</button>
                                                        <button className="mini-btn del" onClick={() => handleDelete(item.id, item.name)}>Del</button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>

                                    {/* CLASSIC PAGINATION */}
                                    <div className="pagination-controls" style={{ textAlign: 'center', marginTop: '20px', color: '#D4AF37' }}>
                                        <button
                                            className="mini-btn"
                                            disabled={page <= 1}
                                            onClick={() => setPage(p => p - 1)}
                                        >
                                            ← Previous
                                        </button>

                                        <span style={{ margin: '0 15px' }}>
                                            Page {page} of {totalPages}
                                        </span>

                                        <button
                                            className="mini-btn"
                                            disabled={page >= totalPages}
                                            onClick={() => setPage(p => p + 1)}
                                        >
                                            Next →
                                        </button>
                                    </div>
                                </div>
                            )}

                            {view === 'form' && (
                                <div className="pane center-pane">
                                    <h2>{isEditing ? 'Edit Offering' : 'New Offering'}</h2>
                                    <div className="gold-form">
                                        <label>Name</label>
                                        <input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                                        <label>Price</label>
                                        <input type="number" value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} />
                                        <label>Category</label>
                                        <select value={formData.categoryId} onChange={e => setFormData({ ...formData, categoryId: e.target.value })}>
                                            <option value="1">Cocktail</option>
                                            <option value="2">Shisha</option>
                                            <option value="3">Wine</option>
                                        </select>
                                        <button className="btn-gold" onClick={handleSave}>Save</button>
                                        <button className="btn-text" onClick={() => setView('menu')}>Cancel</button>
                                    </div>
                                </div>
                            )}

                            {view === 'insights' && (
                                <div className="pane full-width">
                                    <h2>Data Insights & Basic Statistics</h2>
                                    <div style={{ display: 'flex', gap: '20px', marginBottom: '20px', justifyContent: 'center' }}>
                                        <div className="stat-box" style={{ background: '#2C1E1E', padding: '15px', borderRadius: '8px', border: '1px solid #D4AF37' }}>
                                            <h3 style={{ margin: 0, color: '#D4AF37' }}>Total Items</h3>
                                            <p style={{ fontSize: '24px', margin: '5px 0 0 0' }}>{data?.statistics?.totalItems || 0}</p>
                                        </div>
                                        <div className="stat-box" style={{ background: '#2C1E1E', padding: '15px', borderRadius: '8px', border: '1px solid #D4AF37' }}>
                                            <h3 style={{ margin: 0, color: '#D4AF37' }}>Average Price</h3>
                                            <p style={{ fontSize: '24px', margin: '5px 0 0 0' }}>{data?.statistics?.averagePrice?.toFixed(2) || 0} RON</p>
                                        </div>
                                    </div>
                                    <div className="insights-grid">
                                        <div className="insight-card">
                                            <ResponsiveContainer width="100%" height={250}>
                                                <PieChart>
                                                    <Pie data={getPieData()} innerRadius={60} outerRadius={80} dataKey="value" label>
                                                        {getPieData().map((e, i) => <Cell key={i} fill={COLORS[i % 3]} />)}
                                                    </Pie>
                                                    <Tooltip /><Legend />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default App;