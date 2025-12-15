import React, { useEffect, useState } from 'react';
import { ChevronLeft } from 'lucide-react';
import { type Transaction, TransactionService } from '../services/TransactionService';
import './PaymentScreen.css';

interface Props {
    onBack: () => void;
}

const HistoryScreen: React.FC<Props> = ({ onBack }) => {
    const [history, setHistory] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const unsubscribe = TransactionService.streamTransactions((data) => {
            setHistory(data);
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'BNK_VERIFIED': return 'green'; // Green for Verified
            case 'REGISTERED': return 'green';
            case 'PENDING': return 'orange';
            case 'REJECTED': return 'red';
            default: return 'gray';
        }
    };

    const formatDate = (ts: any) => {
        if (!ts) return "";
        // Handle Firestore Timestamp or Date
        const date = ts.toDate ? ts.toDate() : new Date(ts);
        return date.toLocaleDateString();
    };

    return (
        <div className="payment-container">
            <header className="header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <button className="btn-text" style={{ margin: 0 }} onClick={onBack}>
                    <ChevronLeft />
                </button>
                <h1 style={{ margin: 0 }}>My Registrations</h1>
            </header>

            <div className="product-list" style={{ marginTop: '16px' }}>
                {loading && <p>Loading...</p>}
                {!loading && history.length === 0 && <p>No transactions found.</p>}

                {history.map(tx => (
                    <div key={tx.id} className="card">
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <h3 style={{ margin: 0, fontSize: '16px' }}>{tx.itemName}</h3>
                            <span style={{
                                color: getStatusColor(tx.status),
                                fontWeight: 'bold',
                                fontSize: '12px',
                                background: '#f3f4f6',
                                padding: '2px 8px',
                                borderRadius: '12px'
                            }}>
                                {tx.status === 'BNK_VERIFIED' ? 'CONFIRMED' : tx.status}
                            </span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '8px', color: '#666' }}>
                            <span>{formatDate(tx.timestamp)}</span>
                            <span style={{ fontWeight: 'bold' }}>₹{tx.amount}</span>
                        </div>
                        <div style={{ marginTop: '8px', fontSize: '12px', color: '#888', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {tx.ocrText}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default HistoryScreen;
