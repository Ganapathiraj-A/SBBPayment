import { db } from '../firebase';
import { collection, doc, setDoc, updateDoc, deleteDoc, getDoc, onSnapshot, query, orderBy, Timestamp } from 'firebase/firestore';

export interface Transaction {
    id: string;
    itemName: string;
    amount: number;
    status: 'PENDING' | 'REGISTERED' | 'BNK_VERIFIED' | 'HOLD' | 'REJECTED';
    timestamp: any; // Firestore Timestamp
    ocrText?: string;
    hasImage?: boolean; // New Flag for Hybrid Storage
    user?: string; // Placeholder for now
    comments?: string; // Admin Comments
    parsedAmount?: string; // Helper for Validation
}

export const TransactionService = {
    // Record a new transaction (Split Storage: Meta + Image)
    recordTransaction: async (data: Omit<Transaction, 'id' | 'timestamp' | 'status'>, base64Image?: string) => {
        const newDocRef = doc(collection(db, "transactions"));
        const txId = newDocRef.id;

        const txData: Transaction = {
            id: txId,
            itemName: data.itemName,
            amount: data.amount,
            status: 'PENDING',
            timestamp: Timestamp.now(),
            hasImage: !!base64Image,
            ocrText: data.ocrText || ""
        };

        // 1. Write Meta
        await setDoc(newDocRef, txData);

        // 2. Write Image (if present)
        if (base64Image) {
            const imgDocRef = doc(collection(db, "transaction_images"), txId);
            await setDoc(imgDocRef, {
                id: txId,
                base64: base64Image
            });
        }

        return txId;
    },

    // Get live stream of transactions
    streamTransactions: (callback: (txs: Transaction[]) => void) => {
        const q = query(collection(db, "transactions"), orderBy("timestamp", "desc"));
        return onSnapshot(q, (snapshot) => {
            const txs = snapshot.docs.map(d => d.data() as Transaction);
            callback(txs);
        });
    },

    // Update status
    updateStatus: async (id: string, newStatus: string, comments?: string) => {
        const ref = doc(db, "transactions", id);
        const updates: any = { status: newStatus };
        if (comments) updates.comments = comments;
        await updateDoc(ref, updates);
    },

    // Fetch Base64 Image on demand
    getImage: async (id: string): Promise<string | null> => {
        const ref = doc(db, "transaction_images", id);
        const snap = await getDoc(ref);
        if (snap.exists()) {
            return snap.data().base64;
        }
        return null;
    },

    // Delete Transaction
    deleteTransaction: async (id: string) => {
        await deleteDoc(doc(db, "transactions", id));
        // Also try delete image (fire and forget)
        deleteDoc(doc(db, "transaction_images", id)).catch(e => console.warn("Img delete failed", e));
    },

    // Delete All Verified (Batch)
    deleteAllVerified: async () => {
        // Query for BNK_VERIFIED
        const q = query(collection(db, "transactions"), orderBy("status")); // Simple query first
        // Note: Filtering client side or composite index needed? 
        // Let's do client side filter safely for prototype to avoid index issues
        const snap = await import("firebase/firestore").then(m => m.getDocs(q));

        const batch = (await import("firebase/firestore")).writeBatch(db);
        let count = 0;

        snap.docs.forEach(d => {
            if (d.data().status === 'BNK_VERIFIED') {
                batch.delete(d.ref);
                // Image delete hard to batch without knowing IDs? 
                // We can delete images individually or ignore them (orphaned). 
                // Ideally cloud function or loop. Loop for now.
                deleteDoc(doc(db, "transaction_images", d.id)).catch(() => { });
                count++;
            }
        });

        if (count > 0) {
            await batch.commit();
        }
        return count;
    }
};
