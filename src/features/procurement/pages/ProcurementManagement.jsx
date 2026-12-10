import React, { useState, useEffect } from 'react';
import { ShoppingCart } from 'lucide-react';
import InventoryRequestManagement from './InventoryRequestManagement';
import ProductQuotationManagement from './ProductQuotationManagement';
import PurchaseOrderManagement from './UploadPaymentManagement';
import ProductUnitCostingTab from './ProductUnitCostingTab';
import LoadingOverlay from '../../../shared/components/LoadingOverlay';
import ProcurementTabs from '../components/ProcurementTabs';
import { api } from '../../../services/api';
import toast, { Toaster } from 'react-hot-toast';

const ProcurementManagement = () => {
    const [activeTab, setActiveTab] = useState('irr');
    const [loading, setLoading] = useState(false);
    const [paymentCounts, setPaymentCounts] = useState({ pending: 0, partial: 0, fullPaid: 0, total: 0 });
    const [irrRequests, setIrrRequests] = useState([]);
    const [rpqRequests, setRpqRequests] = useState([]);

    useEffect(() => {
        if (activeTab === 'po') {
            loadPaymentCounts();
            const interval = setInterval(() => { loadPaymentCounts(); }, 30000);
            return () => clearInterval(interval);
        }
    }, [activeTab]);

    useEffect(() => {
        loadInitialData();
        loadPaymentCounts();

        const handleUpdate = async () => { await loadPaymentCounts(); };
        const handleIrrProceededToRpq = async () => {
            await Promise.all([loadIrrRequests(), loadRpqRequests()]);
            setActiveTab('rpq');
        };
        const handleRpqDeleted = async () => { await loadIrrRequests(); };
        const handleQuotationConfirmed = async () => {
            await Promise.all([loadRpqRequests(), loadPaymentCounts()]);
        };
        const handleNavigateToPO = () => { setActiveTab('po'); };

        window.addEventListener('productUpdated', handleUpdate);
        window.addEventListener('paymentUpdated', handleUpdate);
        window.addEventListener('irrProceededToRpq', handleIrrProceededToRpq);
        window.addEventListener('rpqDeleted', handleRpqDeleted);
        window.addEventListener('quotationConfirmed', handleQuotationConfirmed);
        window.addEventListener('navigateToPO', handleNavigateToPO);

        return () => {
            window.removeEventListener('productUpdated', handleUpdate);
            window.removeEventListener('paymentUpdated', handleUpdate);
            window.removeEventListener('irrProceededToRpq', handleIrrProceededToRpq);
            window.removeEventListener('rpqDeleted', handleRpqDeleted);
            window.removeEventListener('quotationConfirmed', handleQuotationConfirmed);
            window.removeEventListener('navigateToPO', handleNavigateToPO);
        };
    }, []);

    const loadPaymentCounts = async () => {
        try {
            const { getPaymentCounts } = await import('./UploadPaymentManagement');
            const counts = await getPaymentCounts();
            setPaymentCounts(counts);
        } catch (error) {
            console.error('Error loading payment counts:', error);
        }
    };

    const loadInitialData = async () => {
        setLoading(true);
        try {
            await Promise.all([loadIrrRequests(), loadRpqRequests()]);
        } catch (error) {
            console.error('Error loading data:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadIrrRequests = async () => {
        try {
            const response = await api.get('/inventory-requests');
            if (response && response.success) {
                const actualData = response.data?.data || response.data;
                setIrrRequests(Array.isArray(actualData) ? actualData : []);
            }
        } catch (error) {
            setIrrRequests([]);
            toast.error('Failed to load inventory requests');
        }
    };

    const loadRpqRequests = async () => {
        try {
            const response = await api.get('/quotation-requests');
            if (response && response.success) {
                const actualData = response.data?.data || response.data;
                setRpqRequests(Array.isArray(actualData) ? actualData : []);
            }
        } catch (error) {
            setRpqRequests([]);
            toast.error('Failed to load quotation requests');
        }
    };

    const handleProceedToRpq = async () => {
        await Promise.all([loadIrrRequests(), loadRpqRequests()]);
        setActiveTab('rpq');
    };

    const pendingIrrCount = irrRequests.filter(req => req.status === 'PENDING').length;
    const pendingRpqCount = rpqRequests.filter(req => req.status === 'DRAFT' || req.status === 'PENDING').length;

    const tabs = [
        { id: 'irr', label: 'Inventory Request', icon: 'FileText', count: irrRequests.length, pendingCount: pendingIrrCount },
        { id: 'rpq', label: 'Product Quotation', icon: 'Package', count: rpqRequests.length, pendingCount: pendingRpqCount },
        { id: 'po', label: 'Purchase Orders & Payments', icon: ShoppingCart, count: paymentCounts.total, pendingCount: paymentCounts.pending + paymentCounts.partial },
        { id: 'costing', label: 'Product Unit Costing', icon: 'BarChart2' }
    ];

    if (loading) {
        return (
            <div className="flex items-center justify-center h-full min-h-[60vh]">
                <LoadingOverlay show={true} message="Loading..." />
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col overflow-hidden px-2 pb-2 pt-0 lg:px-3 lg:pb-3 max-w-full mx-auto">
            <Toaster position="top-right" />

            <div className="mb-2 flex flex-nowrap items-end justify-between gap-x-4 border-b border-gray-200 flex-shrink-0">
                <h1 className="pb-1 text-base font-semibold text-gray-900 leading-tight whitespace-nowrap">Procurement Management</h1>
                <ProcurementTabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
            </div>

            <div className="flex-1 min-h-0 flex flex-col">
                {activeTab === 'irr' && (
                    <InventoryRequestManagement
                        irrRequests={irrRequests}
                        onRefresh={loadIrrRequests}
                        onProceedToRpq={handleProceedToRpq}
                    />
                )}
                {activeTab === 'rpq' && (
                    <ProductQuotationManagement rpqRequests={rpqRequests} onRefresh={loadRpqRequests} />
                )}
                {activeTab === 'po' && <PurchaseOrderManagement />}
                {activeTab === 'costing' && <ProductUnitCostingTab />}
            </div>
        </div>
    );
};

export default ProcurementManagement;