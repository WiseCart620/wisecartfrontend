import React, { useState, useEffect } from 'react';
import { Search } from 'lucide-react';
import { api } from '../../../services/api';
import toast, { Toaster } from 'react-hot-toast';
import LoadingOverlay from '../../../components/common/LoadingOverlay';
import RPQTableRow from '../components/RPQTableRow';
import RPQModal from '../components/RPQModal';
import RPQViewModal from '../components/RPQViewModal';
import Pagination from '../../../components/common/Pagination';
import useFitPageSize from '../../../hooks/ui/useFitPageSize';

const ProductQuotationManagement = ({ rpqRequests: initialRequests, onRefresh }) => {
    const [rpqRequests, setRpqRequests] = useState(initialRequests || []);
    const [actionLoading, setActionLoading] = useState(false);
    const [searchRpq, setSearchRpq] = useState('');
    const [showRpqModal, setShowRpqModal] = useState(false);
    const [viewingRpq, setViewingRpq] = useState(null);
    const [editingRpq, setEditingRpq] = useState(null);
    const [buttonLoading, setButtonLoading] = useState({});
    const [currentPage, setCurrentPage] = useState(1);
    const [tableRef, itemsPerPage] = useFitPageSize(41);

    useEffect(() => { setRpqRequests(initialRequests || []); }, [initialRequests]);
    useEffect(() => { setCurrentPage(1); }, [searchRpq]);

    const handleDeleteRpq = async (id) => {
        if (!window.confirm(
            'Are you sure you want to delete this quotation request?\n\n⚠️ Warning: This will also delete the associated Inventory Request.'
        )) return;

        const loadKey = `delete-rpq-${id}`;
        setButtonLoading(prev => ({ ...prev, [loadKey]: true }));
        setActionLoading(true);

        try {
            const response = await api.delete(`/quotation-requests/${id}`);
            if (response.success) {
                toast.success('✅ Quotation and inventory request deleted successfully');
                setRpqRequests(prev => prev.filter(req => req.id !== id));
                await onRefresh();
                window.dispatchEvent(new CustomEvent('rpqDeleted'));
            }
        } catch (error) {
            toast.error('Failed to delete quotation request');
        } finally {
            setButtonLoading(prev => ({ ...prev, [loadKey]: false }));
            setActionLoading(false);
        }
    };

    const formatNumber = (num) => {
        if (!num && num !== 0) return '-';
        return parseInt(num).toLocaleString('en-US');
    };

    const q = searchRpq.toLowerCase();
    const filteredRpqRequests = rpqRequests.filter(req =>
        req.controlNumber?.toLowerCase().includes(q) ||
        req.productName?.toLowerCase().includes(q) ||
        req.supplierName?.toLowerCase().includes(q) ||
        (req.items || []).some(i => i.productName?.toLowerCase().includes(q))
    );

    const totalPages = Math.max(1, Math.ceil(filteredRpqRequests.length / itemsPerPage));
    const safePage = Math.min(currentPage, totalPages);
    const indexOfLastItem = safePage * itemsPerPage;
    const indexOfFirstItem = indexOfLastItem - itemsPerPage;
    const currentRpqRequests = filteredRpqRequests.slice(indexOfFirstItem, indexOfLastItem);
    

    return (
        <div className="flex-1 min-h-0 flex flex-col">
            <Toaster position="top-right" />
            <LoadingOverlay show={actionLoading} message="Processing..." />

            <div className="flex items-center gap-2 mb-2 flex-shrink-0">
                <div className="relative w-full max-w-xs">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
                    <input
                        type="text"
                        placeholder="Search control no., supplier or product..."
                        value={searchRpq}
                        onChange={(e) => setSearchRpq(e.target.value)}
                        className="w-full pl-8 pr-3 h-8 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                    />
                </div>
            </div>

            <div className="bg-white overflow-hidden table-panel flex-1 min-h-0 flex flex-col">
                <div ref={tableRef} className="overflow-auto table-fit flex-1 min-h-0">
                    <table className="w-full table-fixed">
                        <thead className="bg-white border-b">
                            <tr>
                                <th style={{ width: '12%' }} className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Control #</th>
                                <th style={{ width: '14%' }} className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Requestor</th>
                                <th style={{ width: '18%' }} className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Supplier</th>
                                <th className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Product</th>
                                <th style={{ width: '10%' }} className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Date</th>
                                <th style={{ width: '13%' }} className="px-3 py-2 text-left text-[11px] font-medium text-gray-500 uppercase">Status</th>
                                <th style={{ width: '112px' }} className="px-3 py-2 text-right text-[11px] font-medium text-gray-500 uppercase">Actions</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {filteredRpqRequests.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="px-3 py-8 text-center text-sm text-gray-500">No quotation requests found</td>
                                </tr>
                            ) : (
                                currentRpqRequests.map((req) => (
                                    <RPQTableRow
                                        key={req.id}
                                        req={req}
                                        handleDeleteRpq={handleDeleteRpq}
                                        setViewingRpq={setViewingRpq}
                                        setEditingRpq={setEditingRpq}
                                        setShowRpqModal={setShowRpqModal}
                                        buttonLoading={buttonLoading}
                                        formatNumber={formatNumber}
                                    />
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>

            {filteredRpqRequests.length > 0 && (
                <div className="flex-shrink-0">
                    <Pagination
                        currentPage={safePage}
                        totalPages={totalPages}
                        onPageChange={setCurrentPage}
                        onNextPage={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                        onPrevPage={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                        showingStart={indexOfFirstItem + 1}
                        showingEnd={Math.min(indexOfLastItem, filteredRpqRequests.length)}
                        totalItems={filteredRpqRequests.length}
                    />
                </div>
            )}

            {showRpqModal && (
                <RPQModal
                    editingRpq={editingRpq}
                    onClose={() => { setShowRpqModal(false); setEditingRpq(null); }}
                    onSuccess={() => { setShowRpqModal(false); setEditingRpq(null); onRefresh(); }}
                />
            )}

            {viewingRpq && (
                <RPQViewModal
                    rpq={viewingRpq}
                    onClose={() => setViewingRpq(null)}
                    onRefresh={onRefresh}
                    formatNumber={formatNumber}
                    onConfirmSuccess={() => {
                        setRpqRequests(prev => prev.map(req => req.id === viewingRpq.id ? { ...req, status: 'CONFIRMED' } : req));
                        setViewingRpq(null);
                        onRefresh();
                        window.dispatchEvent(new CustomEvent('navigateToPO'));
                    }}
                />
            )}
        </div>
    );
};

export default ProductQuotationManagement;