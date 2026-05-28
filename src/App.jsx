import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useQuery, useMutation, useLazyQuery, gql } from '@apollo/client';
import { io } from 'socket.io-client';
import './App.css';

// --- GRAPHQL QUERIES & MUTATIONS ---
const GET_INVENTORY = gql`
  query GetInventory($page: Int, $limit: Int) {
    items(page: $page, limit: $limit) { data { id name price desc category { id name } } totalCount }
    statistics { totalItems averagePrice }
  }
`;

const GET_SECURITY_LOGS = gql`
  query GetSecurityLogs {
    getLogs { id username role action createdAt }
    getFlaggedUsers { id username reason createdAt }
  }
`;

const LOGIN_USER = gql`
  query Login($username: String!, $password: String!) { 
    login(username: $username, password: $password) { 
      token 
      user { id username role { name } } 
    } 
  }
`;

const REGISTER_USER = gql`
  mutation Register($username: String!, $password: String!) { 
    register(username: $username, password: $password) { 
      token 
      user { id username role { name } } 
    } 
  }
`;

const ADD_ITEM = gql`mutation AddItem($name: String!, $price: Float!, $categoryId: ID!, $username: String!, $role: String!) { addItem(name: $name, price: $price, categoryId: $categoryId, username: $username, role: $role) { id } }`;
const UPDATE_ITEM = gql`mutation UpdateItem($id: ID!, $name: String!, $price: Float!, $categoryId: ID!, $username: String!, $role: String!) { updateItem(id: $id, name: $name, price: $price, categoryId: $categoryId, username: $username, role: $role) { id } }`;
const DELETE_ITEM = gql`mutation DeleteItem($id: ID!, $username: String!, $role: String!) { deleteItem(id: $id, username: $username, role: $role) }`;
const TOGGLE_GEN = gql`mutation ToggleGen($action: String!) { toggleGenerator(action: $action) }`;

// --- ASSIGNMENT 4: HTTPS LINUX (WSL) SERVER CONNECTION ---
const API_BASE = "https://barrel37-backend-production.up.railway.app/api";
const SOCKET_URL = "https://barrel37-backend-production.up.railway.app";
const socket = io(SOCKET_URL);

function App() {
    const [view, setView] = useState('main');
    const [selectedItem, setSelectedItem] = useState(null);
    const [formData, setFormData] = useState({ name: '', price: '', categoryId: '1', desc: '' });
    const [isEditing, setIsEditing] = useState(false);
    const [lastActivity, setLastActivity] = useState(() => localStorage.getItem('tavern_last_action') || "");
    const [isOnline, setIsOnline] = useState(true);
    const [page, setPage] = useState(1);

    // --- ASSIGNMENT 4: AUTHENTICATION STATE ---
    const [activeUser, setActiveUser] = useState(null);
    const [authInput, setAuthInput] = useState('');
    const [authPassword, setAuthPassword] = useState('');
    const [authError, setAuthError] = useState('');

    const [messages, setMessages] = useState([]);
    const [chatInput, setChatInput] = useState('');
    const [isChatOpen, setIsChatOpen] = useState(false);

    // --- APOLLO HOOKS ---
    const { data, loading, refetch } = useQuery(GET_INVENTORY, { variables: { page: page, limit: 6 }, pollInterval: 2000 });
    const { data: securityData, refetch: refetchLogs } = useQuery(GET_SECURITY_LOGS, { pollInterval: 2000, skip: activeUser?.role !== 'admin' });

    const [loginQuery] = useLazyQuery(LOGIN_USER, { fetchPolicy: 'network-only' });
    const [registerMut] = useMutation(REGISTER_USER);

    const [addItem] = useMutation(ADD_ITEM, { onCompleted: () => { refetch(); refetchLogs(); } });
    const [updateItem] = useMutation(UPDATE_ITEM, { onCompleted: () => { refetch(); refetchLogs(); } });
    const [deleteItemMutation] = useMutation(DELETE_ITEM, { onCompleted: () => { refetch(); refetchLogs(); } });
    const [toggleGenMutation] = useMutation(TOGGLE_GEN);

    const isAdmin = activeUser?.role === 'admin';

    // --- ASSIGNMENT 4: AUTH HANDLERS WITH JWT SESSIONS ---
    const handleLogin = async () => {
        if (!authInput.trim() || !authPassword) {
            setAuthError('Please enter both username and password.');
            return;
        }
        try {
            setAuthError('');
            const { data, error } = await loginQuery({ variables: { username: authInput.trim(), password: authPassword } });
            if (error) throw error;
            if (data?.login) {
                localStorage.setItem('tavern_token', data.login.token);
                setActiveUser({ username: data.login.user.username, role: data.login.user.role.name });
                setView('menu');
            }
        } catch (err) { setAuthError(err.message.replace("GraphQL error: ", "")); }
    };

    const handleRegister = async () => {
        if (!authInput.trim() || !authPassword) {
            setAuthError('Please enter both username and password.');
            return;
        }
        try {
            setAuthError('');
            const { data } = await registerMut({ variables: { username: authInput.trim(), password: authPassword } });
            if (data?.register) {
                localStorage.setItem('tavern_token', data.register.token);
                setActiveUser({ username: data.register.user.username, role: data.register.user.role.name });
                setView('menu');
            }
        } catch (err) { setAuthError(err.message.replace("GraphQL error: ", "")); }
    };

    const handleLogout = () => {
        localStorage.removeItem('tavern_token');
        setActiveUser(null);
        setView('main');
        setIsChatOpen(false);
        setAuthInput('');
        setAuthPassword('');
    };

    // --- ASSIGNMENT 4: INACTIVITY AUTO-LOGOUT ---
    useEffect(() => {
        if (!activeUser) return;

        let timeoutId;
        const logoutTime = 5 * 60 * 1000; // 5 minutes

        const resetTimer = () => {
            clearTimeout(timeoutId);
            timeoutId = setTimeout(() => {
                alert("You have been logged out due to inactivity.");
                handleLogout();
            }, logoutTime);
        };

        window.addEventListener('mousemove', resetTimer);
        window.addEventListener('keydown', resetTimer);
        window.addEventListener('scroll', resetTimer);

        resetTimer();

        return () => {
            clearTimeout(timeoutId);
            window.removeEventListener('mousemove', resetTimer);
            window.removeEventListener('keydown', resetTimer);
            window.removeEventListener('scroll', resetTimer);
        };
    }, [activeUser]);

    useEffect(() => {
        const checkServer = async () => {
            if (!navigator.onLine) return;
            try { const res = await fetch(`${API_BASE}/items?limit=1`, { cache: 'no-store' }); setIsOnline(res.ok); }
            catch (error) { setIsOnline(false); }
        };
        const interval = setInterval(checkServer, 3000); checkServer();
        return () => clearInterval(interval);
    }, []);

    useEffect(() => {
        socket.on('previousMessages', (msgs) => setMessages(msgs));
        socket.on('newMessage', (msg) => setMessages((prev) => [...prev, msg]));
        return () => { socket.off('previousMessages'); socket.off('newMessage'); };
    }, []);

    const sendChatMessage = (e) => {
        e.preventDefault();
        if (!chatInput.trim() || !activeUser) return;
        socket.emit('sendMessage', { user: activeUser.username, text: chatInput });
        setChatInput('');
    };

    const updateActivity = (msg) => {
        const entry = `[${new Date().toLocaleTimeString()}] ${msg}`;
        setLastActivity(entry); localStorage.setItem('tavern_last_action', entry);
    };

    const handleSave = async () => {
        const priceNum = parseFloat(formData.price);
        if (!formData.name.trim() || isNaN(priceNum)) return;

        const meta = { username: activeUser.username, role: activeUser.role };
        if (isEditing) {
            await updateItem({ variables: { id: selectedItem.id, name: formData.name, price: priceNum, categoryId: formData.categoryId, ...meta } });
            updateActivity(`Updated: ${formData.name}`);
        } else {
            await addItem({ variables: { name: formData.name, price: priceNum, categoryId: formData.categoryId, ...meta } });
            updateActivity(`Added: ${formData.name}`);
        }
        setView('menu'); setIsEditing(false);
    };

    const handleDelete = async (id, name) => {
        await deleteItemMutation({ variables: { id, username: activeUser.username, role: activeUser.role } });
        updateActivity(`Deleted ${name}`);
        if (data?.items?.data?.length === 1 && page > 1) setPage(p => p - 1);
    };

    const runMaliciousHackAttempt = async () => {
        try {
            await addItem({ variables: { name: "Banned Injection", price: 999, categoryId: "1", username: activeUser.username, role: activeUser.role } });
        } catch (err) {
            alert("⚠️ SECURITY CRITICAL ACTION BLOCKED!\nYour illegal action was trapped by the Stealth Surveillance script and logged inside the database Observation List.");
            updateActivity(`🚨 HACK TRIGGERED & CAUGHT`);
        }
    };

    const toggleGenerator = async (action) => {
        await toggleGenMutation({ variables: { action } });
        updateActivity(`Generator ${action}ed`);
    };

    const openEdit = (item) => {
        setSelectedItem(item);
        setFormData({ name: item.name, price: item.price, categoryId: item.category.id, desc: item.desc });
        setIsEditing(true); setView('form');
    };

    const getPieData = () => {
        if (!data || !data.items) return [];
        const counts = data.items.data.reduce((acc, item) => {
            const catName = item.category?.name || 'Unknown';
            acc[catName] = (acc[catName] || 0) + 1; return acc;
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

                        <div style={{ display: 'flex', flexDirection: 'column', gap: '15px', alignItems: 'center', marginTop: '30px' }}>
                            <input
                                value={authInput}
                                onChange={(e) => setAuthInput(e.target.value)}
                                placeholder="Username"
                                style={{ padding: '12px', borderRadius: '4px', border: '1px solid #D4AF37', width: '250px', backgroundColor: '#1a1111', color: '#D4AF37', fontSize: '16px' }}
                            />
                            <input
                                type="password"
                                value={authPassword}
                                onChange={(e) => setAuthPassword(e.target.value)}
                                placeholder="Password"
                                style={{ padding: '12px', borderRadius: '4px', border: '1px solid #D4AF37', width: '250px', backgroundColor: '#1a1111', color: '#D4AF37', fontSize: '16px' }}
                            />
                            {authError && <span style={{ color: '#ff4d4d', fontSize: '0.9em', fontWeight: 'bold' }}>{authError}</span>}
                            <div style={{ display: 'flex', gap: '15px' }}>
                                <button className="btn-gold" onClick={handleLogin}>Log In</button>
                                <button className="btn-gold" style={{ backgroundColor: 'transparent', border: '2px solid #D4AF37', color: '#D4AF37' }} onClick={handleRegister}>Create Account</button>
                            </div>
                        </div>
                    </motion.div>
                )}

                {(view === 'menu' || view === 'insights' || view === 'form' || view === 'security') && activeUser && (
                    <motion.div key="dash" className="dashboard-layout" initial={{ x: 50, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -50, opacity: 0 }}>
                        <nav className="gold-nav">
                            <div className="nav-logo" onClick={handleLogout}>Barrel 37</div>
                            <div className="nav-links">
                                <button className={view === 'menu' ? 'active' : ''} onClick={() => setView('menu')}>Inventory</button>
                                <button className={view === 'insights' ? 'active' : ''} onClick={() => setView('insights')}>Insights</button>
                                {isAdmin && (
                                    <button className={view === 'security' ? 'active' : ''} onClick={() => setView('security')} style={{ borderLeft: '2px dashed #8B0000', paddingLeft: '15px', color: '#ff4d4d' }}>🚨 Security Logs</button>
                                )}
                            </div>
                        </nav>

                        <div className="activity-bar" style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 5%' }}>
                            <span>📜 {lastActivity || "System Ready"}</span>
                            <span style={{ color: isOnline ? '#4CAF50' : '#f44336', fontWeight: 'bold' }}>{isOnline ? '● Connected' : '○ Disconnected'}</span>
                        </div>

                        <div style={{ padding: '15px', backgroundColor: '#2C1E1E', color: '#D4AF37', margin: '0 5% 20px 5%', borderRadius: '8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #D4AF37' }}>
                            <span>
                                👤 Logged in as: <strong style={{ color: '#fff', marginLeft: '5px' }}>{activeUser.username} ({isAdmin ? 'Full Access' : 'View Only'})</strong>
                            </span>
                            <div style={{ display: 'flex', gap: '15px', alignItems: 'center' }}>
                                {!isAdmin && (
                                    <button onClick={runMaliciousHackAttempt} style={{ backgroundColor: '#8B0000', color: '#fff', border: 'none', padding: '6px 12px', borderRadius: '4px', cursor: 'pointer', fontWeight: 'bold' }}>⚡ Inject Malicious Attack</button>
                                )}
                                <button className="mini-btn del" onClick={handleLogout}>Log Out</button>
                            </div>
                        </div>

                        <div className="dashboard-body">
                            {view === 'menu' && (
                                <div className="pane full-width">
                                    <div className="pane-header">
                                        <h2>Inventory Management</h2>
                                        <div style={{ display: 'flex', gap: '10px' }}>
                                            {isAdmin && (
                                                <>
                                                    <button className="mini-btn" onClick={() => toggleGenerator('start')}>Start Gen</button>
                                                    <button className="mini-btn del" onClick={() => toggleGenerator('stop')}>Stop Gen</button>
                                                    <button className="btn-gold" onClick={() => { setIsEditing(false); setFormData({ name: '', price: '', categoryId: '1', desc: '' }); setView('form') }}>+ Add Item</button>
                                                </>
                                            )}
                                        </div>
                                    </div>
                                    <table className="gold-table">
                                        <thead><tr><th>Name</th><th>Category (1:M)</th><th>Price</th><th>Actions</th></tr></thead>
                                        <tbody>
                                            {loading && inventoryItems.length === 0 ? (
                                                <tr><td colSpan="4" style={{ textAlign: 'center', color: '#D4AF37' }}>Loading...</td></tr>
                                            ) : inventoryItems.map(item => (
                                                <tr key={item.id}>
                                                    <td>{item.name}</td>
                                                    <td><span className="badge">{item.category?.name}</span></td>
                                                    <td>{item.price} RON</td>
                                                    <td>
                                                        {isAdmin ? (
                                                            <>
                                                                <button className="mini-btn" onClick={() => openEdit(item)}>Edit</button>
                                                                <button className="mini-btn del" onClick={() => handleDelete(item.id, item.name)}>Del</button>
                                                            </>
                                                        ) : (<span style={{ color: '#888', fontStyle: 'italic', fontSize: '0.9em' }}>Read-Only</span>)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                    <div className="pagination-controls" style={{ textAlign: 'center', marginTop: '20px', color: '#D4AF37' }}>
                                        <button className="mini-btn" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>← Previous</button>
                                        <span style={{ margin: '0 15px' }}>Page {page} of {totalPages}</span>
                                        <button className="mini-btn" disabled={page >= totalPages} onClick={() => setPage(p => p + 1)}>Next →</button>
                                    </div>
                                </div>
                            )}

                            {view === 'form' && (
                                <div className="pane center-pane">
                                    <h2>{isEditing ? 'Edit Offering' : 'New Offering'}</h2>
                                    <div className="gold-form">
                                        <label>Name</label><input value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} />
                                        <label>Price</label><input type="number" value={formData.price} onChange={e => setFormData({ ...formData, price: e.target.value })} />
                                        <label>Category</label>
                                        <select value={formData.categoryId} onChange={e => setFormData({ ...formData, categoryId: e.target.value })}>
                                            <option value="1">Cocktail</option><option value="2">Shisha</option><option value="3">Wine</option>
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
                                    <div className="insights-grid"><div className="insight-card">
                                        <ResponsiveContainer width="100%" height={250}>
                                            <PieChart>
                                                <Pie data={getPieData()} innerRadius={60} outerRadius={80} dataKey="value" label>
                                                    {getPieData().map((e, i) => <Cell key={i} fill={COLORS[i % 3]} />)}
                                                </Pie>
                                                <Tooltip /><Legend />
                                            </PieChart>
                                        </ResponsiveContainer>
                                    </div></div>
                                </div>
                            )}

                            {view === 'security' && isAdmin && (
                                <div className="pane full-width" style={{ display: 'flex', flexDirection: 'column', gap: '30px' }}>
                                    <div>
                                        <h2 style={{ color: '#ff4d4d' }}>🚨 Back-End System Log Audit</h2>
                                        <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #8B0000', borderRadius: '6px', marginTop: '10px' }}>
                                            <table className="gold-table">
                                                <thead><tr><th>User ID</th><th>Group Role</th><th>Action Performed</th><th>Timestamp</th></tr></thead>
                                                <tbody>
                                                    {securityData?.getLogs?.map(log => (
                                                        <tr key={log.id}>
                                                            <td>{log.username}</td>
                                                            <td><span className="badge" style={{ backgroundColor: log.role === 'admin' ? '#8B0000' : '#444' }}>{log.role}</span></td>
                                                            <td style={{ color: log.action.includes('ILLEGAL') ? '#ff4d4d' : '#fff', fontWeight: log.action.includes('ILLEGAL') ? 'bold' : 'normal' }}>{log.action}</td>
                                                            <td style={{ fontSize: '0.85em', color: '#aaa' }}>{new Date(parseInt(log.createdAt) || log.createdAt).toLocaleString()}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>

                                    <div>
                                        <h2 style={{ color: '#D4AF37' }}>🕵️‍♂️ Stealth Surveillance: Observation List</h2>
                                        <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid #D4AF37', borderRadius: '6px', marginTop: '10px' }}>
                                            <table className="gold-table">
                                                <thead><tr><th>Flagged Attacker</th><th>Reason For Observation List Entry</th><th>Detection Time</th></tr></thead>
                                                <tbody>
                                                    {securityData?.getFlaggedUsers?.length === 0 ? (
                                                        <tr><td colSpan="3" style={{ textAlign: 'center', color: '#888', fontStyle: 'italic' }}>No malicious intrusions detected yet. System secure.</td></tr>
                                                    ) : securityData?.getFlaggedUsers?.map(flag => (
                                                        <tr key={flag.id}>
                                                            <td style={{ color: '#ff4d4d', fontWeight: 'bold' }}>⚠️ {flag.username}</td>
                                                            <td style={{ fontStyle: 'italic', color: '#ffcc00' }}>{flag.reason}</td>
                                                            <td style={{ fontSize: '0.85em', color: '#aaa' }}>{new Date(parseInt(flag.createdAt) || flag.createdAt).toLocaleString()}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* --- SILVER CHALLENGE: CHAT WIDGET --- */}
                        <div style={{ position: 'fixed', bottom: '20px', right: '20px', zIndex: 1000 }}>
                            {isChatOpen ? (
                                <div style={{ width: '300px', height: '400px', backgroundColor: '#2C1E1E', border: '2px solid #D4AF37', borderRadius: '8px', display: 'flex', flexDirection: 'column', boxShadow: '0 8px 16px rgba(0,0,0,0.8)' }}>
                                    <div style={{ backgroundColor: '#D4AF37', color: '#000', padding: '10px', fontWeight: 'bold', display: 'flex', justifyContent: 'space-between', cursor: 'pointer', borderTopLeftRadius: '6px', borderTopRightRadius: '6px' }} onClick={() => setIsChatOpen(false)}>
                                        <span>Tavern Chat ({activeUser.username})</span><span>▼</span>
                                    </div>
                                    <div style={{ flex: 1, padding: '10px', overflowY: 'auto', color: '#fff', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                                        {messages.map((m, i) => (
                                            <div key={i} style={{ textAlign: m.user === activeUser.username ? 'right' : 'left' }}>
                                                <span style={{ fontSize: '0.7em', color: '#D4AF37' }}>{m.user}</span>
                                                <div style={{ backgroundColor: m.user === activeUser.username ? '#8B0000' : '#444', padding: '6px 10px', borderRadius: '5px', display: 'inline-block', maxWidth: '85%', textAlign: 'left', wordWrap: 'break-word' }}>{m.text}</div>
                                            </div>
                                        ))}
                                    </div>
                                    <form onSubmit={sendChatMessage} style={{ display: 'flex', padding: '10px', borderTop: '1px solid #D4AF37', backgroundColor: '#1a1111', borderBottomLeftRadius: '6px', borderBottomRightRadius: '6px' }}>
                                        <input value={chatInput} onChange={e => setChatInput(e.target.value)} style={{ flex: 1, padding: '8px', borderRadius: '4px', border: 'none' }} placeholder="Type a message..." />
                                        <button type="submit" className="btn-gold" style={{ padding: '8px 12px', marginLeft: '8px' }}>Send</button>
                                    </form>
                                </div>
                            ) : (<button className="btn-gold" style={{ padding: '15px 25px', borderRadius: '50px', fontSize: '1.2em', boxShadow: '0 4px 8px rgba(0,0,0,0.5)' }} onClick={() => setIsChatOpen(true)}>💬 Live Chat</button>)}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

export default App;