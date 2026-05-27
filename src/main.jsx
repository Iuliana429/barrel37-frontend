import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { ApolloClient, InMemoryCache, ApolloProvider } from '@apollo/client';
import './index.css';

// --- ASSIGNMENT 4: HTTPS LINUX (WSL) SERVER CONNECTION ---
const client = new ApolloClient({
    uri: 'https://barrel37-backend-good.onrender.com/graphql',
    cache: new InMemoryCache(),
});

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <ApolloProvider client={client}>
            <App />
        </ApolloProvider>
    </React.StrictMode>,
);