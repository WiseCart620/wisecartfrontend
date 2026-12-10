import { useAuth } from '../../../context/AuthContext';
import { ui } from '../../../utils/uiAccess';
import React from 'react';
import { Eye, Edit2, Trash2 } from 'lucide-react';
import { ProductsPopover, RowActionsMenu } from '../../../components/common/RowPopovers';

const IRRTableRow = ({
    req,
    handleDeleteIrr,
    setViewingIrr,
    setEditingIrr,
    setShowIrrModal,
    buttonLoading,
    formatNumber,
}) => {
    const { user } = useAuth();
    const locked = req.status === 'PROCEEDED_TO_RPQ';

    return (
        <tr className="hover:bg-gray-50">
            <td className="px-3 py-2 text-sm font-medium text-gray-900 truncate" title={req.controlNumber}>{req.controlNumber}</td>
            <td className="px-3 py-2 text-sm text-gray-900 truncate" title={req.requestor}>{req.requestor}</td>
            <td className="px-3 py-2"><ProductsPopover items={req.items} formatNumber={formatNumber} /></td>
            <td className="px-3 py-2 text-sm text-gray-900 whitespace-nowrap">
                {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : '-'}
            </td>
            <td className="px-3 py-2">
                <span className={`inline-block max-w-full truncate px-2 py-0.5 rounded-full text-[10px] font-medium badge-nowrap ${locked ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'}`}>
                    {req.status || 'PENDING'}
                </span>
            </td>
            <td className="px-3 py-2 text-right">
                <RowActionsMenu
                    primary={{ label: 'View', icon: Eye, onClick: () => setViewingIrr(req), hidden: !ui(user, 'procurement_ui', 'irr_view') }}
                    items={[
                        {
                            label: 'Edit', icon: Edit2,
                            onClick: () => { setEditingIrr(req); setShowIrrModal(true); },
                            disabled: locked || buttonLoading[`edit-${req.id}`],
                            loading: buttonLoading[`edit-${req.id}`],
                            hidden: !ui(user, 'procurement_ui', 'irr_edit'),
                        },
                        {
                            label: 'Delete', icon: Trash2, danger: true,
                            onClick: () => handleDeleteIrr(req.id),
                            disabled: locked || buttonLoading[`delete-irr-${req.id}`],
                            loading: buttonLoading[`delete-irr-${req.id}`],
                            hidden: !ui(user, 'procurement_ui', 'irr_delete'),
                        },
                    ]}
                />
            </td>
        </tr>
    );
};

export default IRRTableRow;