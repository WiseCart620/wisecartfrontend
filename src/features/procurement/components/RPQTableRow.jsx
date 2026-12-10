import { useAuth } from '../../../context/AuthContext';
import { ui } from '../../../utils/uiAccess';
import React from 'react';
import { Eye, Edit2, Trash2 } from 'lucide-react';
import { ProductsPopover, RowActionsMenu } from '../../../components/common/RowPopovers';

const RPQTableRow = ({
    req,
    handleDeleteRpq,
    setViewingRpq,
    setEditingRpq,
    setShowRpqModal,
    buttonLoading,
    formatNumber
}) => {
    const { user } = useAuth();
    const confirmed = req.status === 'CONFIRMED';

    return (
        <tr className="hover:bg-gray-50">
            <td className="px-3 py-2 text-sm font-medium text-gray-900 truncate" title={req.controlNumber}>{req.controlNumber}</td>
            <td className="px-3 py-2 text-sm text-gray-900 truncate" title={req.requestor}>{req.requestor}</td>
            <td className="px-3 py-2 text-sm text-gray-900 truncate" title={req.supplierName}>{req.supplierName}</td>
            <td className="px-3 py-2"><ProductsPopover items={req.items} formatNumber={formatNumber} /></td>
            <td className="px-3 py-2 text-sm text-gray-900 whitespace-nowrap">
                {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : '-'}
            </td>
            <td className="px-3 py-2">
                <span className={`inline-block max-w-full truncate px-2 py-0.5 rounded-full text-[10px] font-medium badge-nowrap ${confirmed
                    ? 'bg-green-100 text-green-800'
                    : req.status === 'PENDING'
                        ? 'bg-orange-100 text-orange-800'
                        : 'bg-gray-100 text-gray-800'
                    }`}>
                    {req.status || 'DRAFT'}
                </span>
            </td>
            <td className="px-3 py-2 text-right">
                <RowActionsMenu
                    primary={{ label: 'View', icon: Eye, onClick: () => setViewingRpq(req), hidden: !ui(user, 'procurement_ui', 'rpq_view') }}
                    items={[
                        {
                            label: 'Edit', icon: Edit2,
                            onClick: () => { setEditingRpq(req); setShowRpqModal(true); },
                            disabled: confirmed,
                            hidden: !ui(user, 'procurement_ui', 'rpq_edit'),
                        },
                        {
                            label: 'Delete', icon: Trash2, danger: true,
                            onClick: () => handleDeleteRpq(req.id),
                            disabled: confirmed || buttonLoading[`delete-rpq-${req.id}`],
                            loading: buttonLoading[`delete-rpq-${req.id}`],
                            hidden: !ui(user, 'procurement_ui', 'rpq_delete'),
                        },
                    ]}
                />
            </td>
        </tr>
    );
};

export default RPQTableRow;