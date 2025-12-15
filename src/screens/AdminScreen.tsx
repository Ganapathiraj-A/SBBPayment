```javascript
import React, { useEffect, useState } from 'react';
import { ChevronLeft, Check, X, Filter, Trash2, Rewind, AlertCircle } from 'lucide-react';
import { type Transaction, TransactionService } from '../services/TransactionService';
import './PaymentScreen.css';

interface Props {
  onBack: () => void;
}

type TabType = 'PENDING' | 'REGISTERED' | 'HOLD' | 'BNK_VERIFIED';
const TABS: TabType[] = ['PENDING', 'REGISTERED', 'HOLD', 'BNK_VERIFIED'];
const TAB_LABELS = {
    'PENDING': 'Pending',
    'REGISTERED': 'Approved',
    'HOLD': 'Hold',
    'BNK_VERIFIED': 'Verified'
};

const AdminScreen: React.FC<Props> = ({ onBack }) => {
    const [allRegs, setAllRegs] = useState<Transaction[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<TabType>('PENDING');
    const [filterProduct, setFilterProduct] = useState<string>("All");

    useEffect(() => {
        const unsubscribe = TransactionService.streamTransactions((data) => {
            setAllRegs(data);
            setLoading(false);
        });
        return () => unsubscribe();
    }, []);

    // Derived State
    const filteredByProduct = filterProduct === "All" 
        ? allRegs 
        : allRegs.filter(r => r.itemName === filterProduct);
    
    const displayedRegs = filteredByProduct.filter(r => {
        if (activeTab === 'PENDING') return r.status === 'PENDING' || (r.status !== 'REGISTERED' && r.status !== 'HOLD' && r.status !== 'BNK_VERIFIED' && r.status !== 'REJECTED');
        // REJECTED currently ignored or can be put in Pending/Hold? Native code puts anything not matched into Pending basically.
        return r.status === activeTab;
    });

    const distinctProducts = Array.from(new Set(allRegs.map(r => r.itemName))).sort();
    
    // Counts
    const getCount = (status: TabType) => {
        return filteredByProduct.filter(r => {
             if (status === 'PENDING') return r.status === 'PENDING' || (r.status !== 'REGISTERED' && r.status !== 'HOLD' && r.status !== 'BNK_VERIFIED' && r.status !== 'REJECTED');
             return r.status === status;
        }).length;
    };

    // Actions
    const handleUpdate = async (id: string, newStatus: string) => {
        try {
            await TransactionService.updateStatus(id, newStatus);
        } catch (e) {
            alert("Update Failed");
        }
    };

    const handleDelete = async (id: string) => {
        if (confirm("Delete this transaction?")) {
            await TransactionService.deleteTransaction(id);
        }
    };

    const handleDeleteAllVerified = async () => {
        // Collect IDs of verifying
        const toDelete = filteredByProduct.filter(r => r.status === 'BNK_VERIFIED');
        if (toDelete.length === 0) return;
        
        if (confirm(`Delete ALL ${ toDelete.length } Verified transactions ? `)) {
            // Batch delete not natively in my generic service, loop for now (slow but works for prototype)
            // Ideally add batch to Service.
            for (const tx of toDelete) {
                 await TransactionService.deleteTransaction(tx.id);
            }
        }
    };

    const handleViewImage = async (id: string) => {
        // ... (Same image logic)
        try {
            const base64 = await TransactionService.getImage(id);
            if (base64) {
                const win = window.open("");
                if(win) win.document.write(`< img src = "data:image/jpeg;base64,${base64}" style = "max-width:100%" /> `);
            } else {
                alert("No Image Found");
            }
        } catch (e) { alert("Error"); }
    };

    // Render Logic
    return (
        <div className="payment-container" style={{paddingBottom: '80px'}}>
            <header className="header full-width-header">
                <div style={{display:'flex', alignItems:'center', gap:'8px', width:'100%'}}>
                    <button className="btn-text" onClick={onBack}><ChevronLeft /></button>
                    <h1>Admin Review</h1>
                    <div style={{marginLeft:'auto', fontSize:'14px'}}>Total: {filteredByProduct.length}</div>
                </div>
                
                {/* Filter Row */}
                <div className="filter-row" style={{padding: '8px 0'}}>
                    <select 
                        value={filterProduct} 
                        onChange={e => setFilterProduct(e.target.value)}
                        className="styled-select"
                    >
                        <option value="All">All Programs</option>
                        {distinctProducts.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                </div>
                
                {/* Tabs */}
                <div className="tabs-row">
                    {TABS.map(tab => {
                        const count = getCount(tab);
                        return (
                            <button 
                                key={tab}
                                className={`tab - btn ${ activeTab === tab ? 'active' : '' } `}
                                onClick={() => setActiveTab(tab)}
                            >
                                {TAB_LABELS[tab]}
                                {count > 0 && <span className="badge">{count}</span>}
                            </button>
                        );
                    })}
                </div>

                {/* Specific Tab Action: Delete All */}
                {activeTab === 'BNK_VERIFIED' && getCount('BNK_VERIFIED') > 0 && (
                    <button className="btn-danger full-width" style={{marginTop:'8px'}} onClick={handleDeleteAllVerified}>
                        <Trash2 size={16} /> Delete All Verified ({getCount('BNK_VERIFIED')})
                    </button>
                )}

            </header>

            <div className="product-list" style={{ marginTop: '16px' }}>
                {loading && <p>Loading...</p>}
                {!loading && displayedRegs.length === 0 && <p style={{textAlign:'center', padding:'20px'}}>No transactions in {TAB_LABELS[activeTab]}</p>}
                
                {displayedRegs.map(tx => {
                    // Validation Logic
                    const parsed = tx.parsedAmount ? parseFloat(tx.parsedAmount) : null;
                    const isMatch = parsed !== null && Math.abs(parsed - tx.amount) < 0.1;
                    const amountColor = (parsed !== null && isMatch) ? 'green' : (parsed !== null && !isMatch ? 'red' : 'inherit');

                    return (
                        <div key={tx.id} className="card">
                             <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                <h3 style={{ margin: 0, fontSize: '16px' }}>{tx.itemName}</h3>
                                {/* Amount Validation Color */}
                                <span style={{ fontSize: '16px', fontWeight: 'bold', color: amountColor }}>
                                    ₹{tx.amount}
                                </span>
                            </div>
                            
                            <div className="meta-row">
                                <span className="date">{new Date(tx.timestamp?.seconds * 1000 || Date.now()).toLocaleDateString()}</span>
                                <span className="status-pill">{tx.status}</span>
                            </div>

                            {/* OCR & Image Data */}
                            <div className="ocr-box">
                                <div style={{fontSize:'12px', color:'#555', fontFamily:'monospace', overflow:'hidden', textOverflow:'ellipsis'}}>
                                    {tx.ocrText || "No OCR Text"}
                                </div>
                                {tx.parsedAmount && (
                                     <div style={{fontSize:'12px', fontWeight:'bold', marginTop:'4px', color: amountColor}}>
                                        Detected: ₹{tx.parsedAmount}
                                     </div>
                                )}
                                {tx.hasImage && (
                                    <button className="btn-link" onClick={() => handleViewImage(tx.id)}>View Receipt</button>
                                )}
                            </div>

                            {/* Workflows */}
                            <div className="action-row">
                                {/* PENDING Tab Actions */}
                                {activeTab === 'PENDING' && (
                                    <>
                                        <button className="btn-approve" onClick={() => handleUpdate(tx.id, 'REGISTERED')}><Check size={16}/> Approve</button>
                                        <button className="btn-hold" onClick={() => handleUpdate(tx.id, 'HOLD')}><AlertCircle size={16}/> Hold</button>
                                    </>
                                )}
                                
                                {/* APPROVED (Registered) Tab Actions */}
                                {activeTab === 'REGISTERED' && (
                                    <>
                                        <button className="btn-bnk" onClick={() => handleUpdate(tx.id, 'BNK_VERIFIED')}><Check size={16}/> BNK Verify</button>
                                        <button className="btn-pink" onClick={() => handleUpdate(tx.id, 'PENDING')}><Rewind size={16}/> Pending</button>
                                        <button className="btn-hold" onClick={() => handleUpdate(tx.id, 'HOLD')}><AlertCircle size={16}/> Hold</button>
                                    </>
                                )}

                                {/* HOLD Tab Actions */}
                                {activeTab === 'HOLD' && (
                                    <>
                                        <button className="btn-approve" onClick={() => handleUpdate(tx.id, 'REGISTERED')}><Check size={16}/> Approve</button>
                                        <button className="btn-pink" onClick={() => handleUpdate(tx.id, 'PENDING')}><Rewind size={16}/> Pending</button>
                                        <button className="btn-danger" onClick={() => handleDelete(tx.id)}><Trash2 size={16}/> Delete</button>
                                    </>
                                )}

                                {/* VERIFIED Tab Actions */}
                                {activeTab === 'BNK_VERIFIED' && (
                                    <>
                                        <button className="btn-approve" onClick={() => handleUpdate(tx.id, 'REGISTERED')}><Rewind size={16}/> Revert</button>
                                        <button className="btn-danger" onClick={() => handleDelete(tx.id)}><Trash2 size={16}/> Delete</button>
                                    </>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>
        </div>
    );
};

export default AdminScreen;
```
