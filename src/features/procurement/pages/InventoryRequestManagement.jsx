import { useAuth } from '../../../context/AuthContext';
import { ui } from '../../../utils/uiAccess';
import React, { useState, useEffect } from 'react';
import { Plus, Search } from 'lucide-react';
import { api } from '../../../services/api';
import toast, { Toaster } from 'react-hot-toast';
import LoadingOverlay from '../../../components/common/LoadingOverlay';
import IRRTableRow from '../components/IRRTableRow';
import IRRModal from '../components/IRRModal';
import IRRViewModal from '../components/IRRViewModal';
import Pagination from '../../../components/common/Pagination';
import useFitPageSize from '../../../hooks/ui/useFitPageSize';

const InventoryRequestManagement = ({ irrRequests: initialRequests, onRefresh, onProceedToRpq }) => {
    const { user } = useAuth();
    const [irrRequests, setIrrRequests] = useState(initialRequests || []);
    const [actionLoading, setActionLoading] = useState(false);
    const [searchIrr, setSearchIrr] = useState('');
    const [showIrrModal, setShowIrrModal] = useState(false);
    const [viewingIrr, setViewingIrr] = useState(null);
    const [editingIrr, setEditingIrr] = useState(null);
    const [buttonLoading, setButtonLoading] = useState({});
    const [suppliers, setSuppliers] = useState([]);
    const [currentPage, setCurrentPage] = useState(1);
    const [tableRef, itemsPerPage] = useFitPageSize(41);

    useEffect(() => { setIrrRequests(initialRequests || []); }, [initialRequests]);
    useEffect(() => { loadSuppliers(); }, []);
    useEffect(() => { setCurrentPage(1); }, [searchIrr]);

    const loadSuppliers = async () => {
        try {
            const response = await api.get('/suppliers');
            if (response.success && response.data) {
                setSuppliers(Array.isArray(response.data) ? response.data : []);
            }
        } catch (error) {
            toast.error('Failed to load suppliers');
        }
    };

    const handleDeleteIrr = async (id) => {
        if (!window.confirm('Are you sure you want to delete this request?')) return;
        const loadKey = `delete-irr-${id}`;
        setButtonLoading(prev => ({ ...prev, [loadKey]: true }));
        setActionLoading(true);
        try {
            const response = await api.delete(`/inventory-requests/${id}`);
            if (response.success) {
                toast.success('Request deleted successfully');
                setIrrRequests(prev => prev.filter(req => req.id !== id));
                await onRefresh();
            }
        } catch (error) {
            toast.error('Failed to delete request');
        } finally {
            setButtonLoading(prev => ({ ...prev, [loadKey]: false }));
            setActionLoading(false);
        }
    };

    const formatNumber = (num) => {
        if (!num && num !== 0) return '-';
        return parseInt(num).toLocaleString('en-US');
    };

    const q = searchIrr.toLowerCase();
    const filteredIrrRequests = irrRequests.filter(req =>
        req.controlNumber?.toLowerCase().includes(q) ||
        req.productName?.toLowerCase().includes(q) ||
        (req.items || []).some(i => i.productName?.toLowerCase().includes(q))
    );

    const totalPages = Math.max(1, Math.ceil(filteredIrrRequests.length / itemsPerPage));
    const safePage = Math.min(currentPage, totalPages);
    const indexOfLastItem = safePage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentIrrRequests = filteredIrrRequests.slice(indexOfFirstItem, indexOfLastItem);
    

    return (
        <div className="flex-1 min-h-0 flex flex-col">
            <Toaster position="top-right" />
            <LoadingOverlay show={actionLoading} message="Processing..." />

            <div className="flex items-center gap-2 mb-2 flex-shrink-0">
                <div className="relative w-full max-w-xs">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
                    <input
                        type="text"
                        placeholder="Search control no. or product..."
                        value={searchIrr}
                        onChange={(e) => setSearchIrr(e.target.value)}
                        className="w-full pl-8 pr-3 h-8 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                    />
                </div>
                <button
                    onClick={() => { setEditingIrr(null); setShowIrrModal(true); }}
                    style={ui(user, 'procurement_ui', 'irr_new') ? undefined : { display: 'none' }}
                    className="ml-auto flex items-center gap-1.5 px-3 h-8 text-sm whitespace-nowrap bg-orange-600 text-white rounded hover:bg-orange-700"
                >
                    <Plus size={15} />
                    New Request
                </button>
            </div>

            <div className="bg-white overflow-hidden table-panel flex-1 min-h-0 flex flex-col">
                <div ref={tableRef} className="overflow-auto table-fit flex-1 min-h-0">
                    <table className="w-full table-fixed">
                        <thead className="bg-white border-b">
                            <tr>
                                <th style={{ width: '14%' }} className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Control #</th>
                                <th style={{ width: '18%' }} className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Requestor</th>
                                <th className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Product</th>
                                <th style={{ width: '12%' }} className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Date</th>
                                <th style={{ width: '16%' }} className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Status</th>
                                <th style={{ width: '112px' }} className="px-3 py-2 text-right text-[11px] font-medium text-gray-500 uppercase">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {filteredIrrRequests.length === 0 ? (
                                <tr>
                                    <td colSpan="6" className="px-3 py-8 text-center text-sm text-gray-500">No requests found</td>
                                </tr>
                            ) : (
                                currentIrrRequests.map((req) => (
                                    <IRRTableRow
                                        key={req.id}
                                        req={req}
                                        handleDeleteIrr={handleDeleteIrr}
                                        setViewingIrr={setViewingIrr}
                                        setEditingIrr={setEditingIrr}
                                        setShowIrrModal={setShowIrrModal}
                                        suppliers={suppliers}
                                        buttonLoading={buttonLoading}
                                        formatNumber={formatNumber}
                                        onProceedToRpq={onProceedToRpq}
                                    />
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {filteredIrrRequests.length > 0 && (
                <div className="flex-shrink-0">
                    <Pagination
                        currentPage={safePage}
                        totalPages={totalPages}
                        onPageChange={setCurrentPage}
                        onNextPage={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        onPrevPage={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        showingStart={indexOfFirstItem + 1}
                        showingEnd={Math.min(indexOfLastItem, filteredIrrRequests.length)}
                        totalItems={filteredIrrRequests.length}
                    />
                </div>
            )}

            {showIrrModal && (
                <IRRModal
                    editingIrr={editingIrr}
                    suppliers={suppliers}
                    onClose={() => { setShowIrrModal(false); setEditingIrr(null); }}
                    onSuccess={() => { setShowIrrModal(false); setEditingIrr(null); onRefresh(); }}
                />
            )}

            {viewingIrr && (
                <IRRViewModal
                    irr={viewingIrr}
                    onClose={() => setViewingIrr(null)}
                    formatNumber={formatNumber}
                    onRefresh={onRefresh}
                    onProceedToRpq={onProceedToRpq}
                />
            )}
        </div>
    );
};

export default InventoryRequestManagement;