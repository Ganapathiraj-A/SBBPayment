import React, { useState, useEffect } from 'react';
import { Camera, CameraResultType } from '@capacitor/camera';
import { ChevronLeft, QrCode as QrIcon, Trash2, Scan } from 'lucide-react';
import { TransactionService } from '../services/TransactionService';
import OCR from '../plugins/OCRPlugin';
import { GPayUtils } from '../utils/GPayUtils';
import './PaymentScreen.css';
import qrImage from '../assets/qr_code.jpg';

// -- Types & Enums --
type PaymentStep = 'SELECTION' | 'QR_VIEW' | 'INSTRUCTIONS' | 'SUBMISSION';

interface Product {
    id: number;
    name: string;
    price: number;
}

interface Props {
    onNavigateHistory: () => void;
    onNavigateAdmin: () => void;
}

const PRODUCTS: Product[] = [
    { id: 1, name: "Gnana Muham", price: 500.0 },
    { id: 2, name: "Gnana Viduthalai Muham", price: 1000.0 },
    { id: 3, name: "Dhyana Muham", price: 1500.0 },
    { id: 4, name: "Ayya Birthday", price: 2000.0 }
];

const PaymentScreen: React.FC<Props> = ({ onNavigateHistory, onNavigateAdmin }) => {
    // State
    const [currentStep, setCurrentStep] = useState<PaymentStep>('SELECTION');
    const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

    // Submission State
    const [image, setImage] = useState<string | null>(null);
    const [rawText, setRawText] = useState<string>("");
    const [parsedAmount, setParsedAmount] = useState<string | null>(null);
    const [ocrStatus, setOcrStatus] = useState<string>("");
    const [submissionAmount, setSubmissionAmount] = useState<string>("");
    const [submissionName, setSubmissionName] = useState<string>("");
    const [loading, setLoading] = useState(false);

    // Initial Load & App Resume Handler (Share Intent)
    useEffect(() => {
        const checkShared = async () => {
            try {
                const res = await OCR.checkSharedImage();
                if (res && res.base64) {
                    // If shared from Gallery, likely user is ready to submit.
                    // We need a product. If one was saved, use it.
                    // If not, maybe prompt? 
                    // For now, if we have a saved product, go to submission.
                    const savedId = localStorage.getItem('selected_product_id');
                    if (savedId) {
                        const product = PRODUCTS.find(p => p.id === parseInt(savedId));
                        if (product) {
                            setSelectedProduct(product);
                            setImage(res.base64);
                            setCurrentStep('SUBMISSION');
                            processOCR(res.base64);
                        }
                    } else {
                        // Edge case: Shared but no product selected.
                        // Ideally show selection then jump?
                        // For replica, let's just assume flow is linear.
                        // Or just alert "Please select product first"
                        alert("Image received! Please select a program to continue.");
                        localStorage.setItem('pending_image', res.base64);
                    }
                }
            } catch (e) {
                console.error("Shared Image Check Failed", e);
            }
        };

        checkShared();
        import('@capacitor/app').then(({ App }) => {
            App.addListener('resume', checkShared);
        });

        const savedId = localStorage.getItem('selected_product_id');
        if (savedId) {
            const product = PRODUCTS.find(p => p.id === parseInt(savedId));
            if (product) setSelectedProduct(product);
        }

        // Check pending image
        const pending = localStorage.getItem('pending_image');
        if (pending && savedId) {
            setImage(pending);
            setCurrentStep('SUBMISSION');
            processOCR(pending);
            localStorage.removeItem('pending_image');
        }
    }, []);

    // Helper: Select Product
    const handleSelectProduct = (product: Product) => {
        setSelectedProduct(product);
        localStorage.setItem('selected_product_id', product.id.toString());
        // Native Flow: Selection -> QR View
        setCurrentStep('QR_VIEW');
    };

    // Helper: Reset Flow
    const handleReset = () => {
        setCurrentStep('SELECTION');
        setSelectedProduct(null);
        localStorage.removeItem('selected_product_id');
        setImage(null);
        setRawText("");
        setOcrStatus("");
        setSubmissionAmount("");
        setSubmissionName("");
    };

    // -- Views --

    const renderSelection = () => (
        <div className="product-list">
            {PRODUCTS.map(product => (
                <div key={product.id} className="card product-card">
                    <div>
                        <h3>{product.name}</h3>
                        <p>₹{product.price}</p>
                    </div>
                    <button className="btn-primary" onClick={() => handleSelectProduct(product)}>
                        Pay
                    </button>
                </div>
            ))}
        </div>
    );

    const renderQrView = () => (
        <div className="center-content">
            <h2>Click Image to Pay</h2>
            <div
                className="qr-container"
                onClick={() => {
                    GPayUtils.saveQRCode(qrImage);
                    setCurrentStep('INSTRUCTIONS');
                }}
            >
                <img src={qrImage} alt="QR Code" onError={(e) => {
                    e.currentTarget.src = "https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=upi://pay?pa=example@upi";
                }} />
            </div>
            <p className="hint-text">(Tap the QR code to save it and proceed)</p>
            <button className="btn-secondary full-width" onClick={() => setCurrentStep('SELECTION')}>Back</button>
        </div>
    );

    const renderInstructions = () => {
        const [isTamil, setIsTamil] = useState(false);
        const amount = selectedProduct?.price || 0;

        return (
            <div className="instructions-container">
                <div className="header-row">
                    <h2>{isTamil ? "கட்டண வழிமுறைகள்" : "Payment Instructions"}</h2>
                    <button className="btn-small" onClick={() => setIsTamil(!isTamil)}>
                        {isTamil ? "English" : "தமிழ்"}
                    </button>
                </div>

                <div className="steps-list">
                    <p><strong>1.</strong> {isTamil ? <span><b>Open GPay</b> பட்டனை அழுத்தவும்.</span> : <span>Click the button below to <b>open GPay</b>.</span>}</p>
                    <p><strong>2.</strong> {isTamil ? <span>GPay உள்ளே சென்றதும், <b>Scan any QR code</b> என்பதை கிளிக் செய்யவும்.</span> : <span>Once inside GPay, click on '<b>Scan any QR code</b>'.</span>}</p>
                    <p><strong>3.</strong> {isTamil ? <span><b>Upload from Gallery</b> என்பதை கிளிக் செய்து 'BagavathMission_QR' படத்தை தேர்ந்தெடுக்கவும்.</span> : <span>Click on '<b>Upload from gallery</b>' and select the 'BagavathMission_QR' image.</span>}</p>
                    <p><strong>4.</strong> {isTamil ? <span><b>₹{amount}</b> செலுத்தவும்.</span> : <span>Pay the sum of <b>₹{amount}</b>.</span>}</p>
                    <p><strong>5.</strong> {isTamil ? <span>பணம் செலுத்திய பிறகு <b>Share Screenshot</b> கொடுத்து 'SBB Payment' ஆப்பை தேர்ந்தெடுக்கவும்.</span> : <span>After payment, click <b>Share Screenshot</b> and select 'SBB Payment' (this app).</span>}</p>
                </div>

                <button className="btn-primary full-width" onClick={() => GPayUtils.openGPay()}>
                    {isTamil ? "GPay ஐ திறக்கவும்" : "Open GPay"}
                </button>

                <button className="btn-primary full-width" style={{ marginTop: '12px', background: '#333' }} onClick={() => setCurrentStep('SUBMISSION')}>
                    {isTamil ? "நான் செலுத்திவிட்டேன் (ஸ்கிரீன்ஷாட் பதிவேற்றவும்)" : "I have Paid (Upload Screenshot)"}
                </button>

                <button className="btn-secondary full-width" style={{ marginTop: '12px' }} onClick={() => setCurrentStep('QR_VIEW')}>
                    {isTamil ? "பின்னால்" : "Back"}
                </button>
            </div>
        );
    };

    const captureImage = async () => {
        try {
            const image = await Camera.getPhoto({
                quality: 90,
                allowEditing: false,
                resultType: CameraResultType.Base64
            });
            setImage(image.base64String || null);
            if (image.base64String) processOCR(image.base64String);
        } catch (error) {
            console.error("Camera Error", error);
        }
    };

    const processOCR = async (base64: string) => {
        setOcrStatus("Processing...");
        try {
            const result = await OCR.detectText({ base64Image: base64 });
            setRawText(result.rawText || "");
            setOcrStatus(result.transactionId ? `Ref: ${result.transactionId}` : "No Ref Found");

            if (result.amount) {
                setSubmissionAmount(result.amount);
                setParsedAmount(result.amount);
            }
        } catch (e: any) {
            setOcrStatus("Error: " + e.message);
        }
    };

    const handleSubmit = async () => {
        if (!selectedProduct) return;
        setLoading(true);
        try {
            await TransactionService.recordTransaction({
                itemName: submissionName || selectedProduct.name,
                amount: parseFloat(submissionAmount || selectedProduct.price.toString()),
                ocrText: rawText,
                status: 'PENDING',
                parsedAmount: parsedAmount || undefined
            }, image || undefined);

            alert("Transaction Submitted! Pending Approval.");
            handleReset();
        } catch (e: any) {
            alert("Submission Failed: " + e.message);
        } finally {
            setLoading(false);
        }
    };

    const renderSubmission = () => (
        <div className="submission-container">
            <h2>Complete Registration</h2>

            <div className="form-group">
                <label>Product Name</label>
                <input
                    type="text"
                    value={submissionName || selectedProduct?.name || ""}
                    onChange={e => setSubmissionName(e.target.value)}
                />
            </div>

            <div className="form-group">
                <label>Amount (₹)</label>
                <input
                    type="number"
                    value={submissionAmount || selectedProduct?.price || ""}
                    onChange={e => setSubmissionAmount(e.target.value)}
                />
            </div>

            <div className="screenshot-section">
                <p>Attached Screenshot:</p>
                {image ? (
                    <div className="preview-container">
                        <img src={`data:image/jpeg;base64,${image}`} alt="Preview" className="preview-img" onClick={captureImage} />
                        <button className="btn-icon" onClick={() => setImage(null)}><Trash2 /></button>
                    </div>
                ) : (
                    <div className="placeholder-img" onClick={captureImage}>
                        <QrIcon size={48} />
                        <span>Tap to Scan/Upload</span>
                    </div>
                )}
            </div>

            {/* Debug Info */}
            {rawText && (
                <div className="debug-box">
                    <strong>Scanned Data:</strong>
                    <pre>{rawText.substring(0, 100)}...</pre>
                </div>
            )}

            <button
                className="btn-primary full-width"
                onClick={handleSubmit}
                disabled={!image || loading}
            >
                {loading ? "Registering..." : "Register Transaction"}
            </button>
            <button className="btn-secondary full-width" style={{ marginTop: '12px' }} onClick={() => setCurrentStep('INSTRUCTIONS')}>
                Back
            </button>
        </div>
    );

    return (
        <div className="payment-container">
            <header className="header">
                {currentStep === 'SELECTION' && (
                    <>
                        <h1>Program Registration</h1>
                        <div style={{ marginLeft: 'auto', display: 'flex', gap: '8px' }}>
                            <button className="btn-nav" onClick={onNavigateAdmin}>Admin</button>
                            <button className="btn-nav" onClick={onNavigateHistory}>My Regs</button>
                        </div>
                    </>
                )}
                {currentStep !== 'SELECTION' && (
                    <h1>Program Registration</h1>
                )}
            </header>

            <div className="content-area">
                {currentStep === 'SELECTION' && renderSelection()}
                {currentStep === 'QR_VIEW' && renderQrView()}
                {currentStep === 'INSTRUCTIONS' && renderInstructions()}
                {currentStep === 'SUBMISSION' && renderSubmission()}
            </div>
        </div>
    );
};

export default PaymentScreen;
