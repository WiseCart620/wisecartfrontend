import React, { useState, useMemo } from 'react';
import {
    Search, X, Package, Calendar, Clock, CheckCircle, Truck,
    Check, FileText, Trash2, ChevronDown, ShoppingCart, ChevronLeft, ChevronRight,
    ArrowDownCircle, ArrowUpCircle
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import { parseDate, parseServerUtc } from '../../../shared/utils/dateUtils';
import Pagination from '../../../shared/components/Pagination';
import * as XLSX from 'xlsx';

const ProductTransactionsModal = ({
    product,
    transactions,
    isOpen,
    onClose,
    showStockDetails = true,
    warehouseStocks = [],
    branchStocks = []
}) => {
    const [searchTerm, setSearchTerm] = useState('');
    const [filterTypes, setFilterTypes] = useState([]);
    const onlySale = filterTypes.length === 1 && filterTypes[0] === 'SALE';
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [showSaleTimeline, setShowSaleTimeline] = useState(false);
    const [showDeliveryTimeline, setShowDeliveryTimeline] = useState(false);
    const [showDeletedFilter, setShowDeletedFilter] = useState('ALL');
    const [expandedRows, setExpandedRows] = useState({});
    const [deletingTransactionId, setDeletingTransactionId] = useState(null);
    const [deletingAll, setDeletingAll] = useState(false);

    const [currentPage, setCurrentPage] = useState(1);
    const [pageSize, setPageSize] = useState(20); // Changed to 20
    const [expandedCategory, setExpandedCategory] = useState(null);
    const [showTotalsSummary, setShowTotalsSummary] = useState(false);
    const [showTypeMenu, setShowTypeMenu] = useState(false);

    const initTypesKey = JSON.stringify(product?.filterTypes || []);
    React.useEffect(() => {
        if (!isOpen) return;
        const types = Array.isArray(product?.filterTypes) ? product.filterTypes : [];
        setStartDate(product?.filterStartDate || '');
        setEndDate(product?.filterEndDate || '');
        setFilterTypes(types);
        setSearchTerm('');
        setShowDeletedFilter(types.length > 0 ? 'ACTIVE' : 'ALL');
        setShowTotalsSummary(types.length > 0);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, product?.filterStartDate, product?.filterEndDate, initTypesKey, product?.branchId, product?.productId, product?.variationId]);

    const getTransactionDates = (transaction) => {
        const userEnteredDate = transaction.transactionDate
            ? parseDate(transaction.transactionDate)
            : null;

        const systemDate = transaction.createdAt
            ? parseServerUtc(transaction.createdAt)
            : userEnteredDate;

        return { userEnteredDate, systemDate };
    };

    const getUserDateLabel = (transaction) => {
        const type = transaction.inventoryType || transaction.transactionType;
        if (type === 'DELIVERY') {
            return 'Delivery Date';
        }
        if (type === 'SALE') {
            if (transaction.invoicedAt) return 'Invoice Date';
            if (transaction.saleDate) return 'Sale Date';
            if (transaction.confirmedAt) return 'Confirmed Date';
            return 'Sale Date';
        }
        if (type === 'STOCK_IN') return 'Stock In Date';
        if (type === 'TRANSFER') return 'Transfer Date';
        if (type === 'RETURN') return 'Return Date';
        if (type === 'DAMAGE') return 'Damage Date';
        return 'Transaction Date';
    };

    const getSystemDateLabel = (transaction) => {
        const type = transaction.inventoryType || transaction.transactionType;
        if (type === 'DELIVERY') return 'System Entry Timestamp';
        if (type === 'SALE') return 'System Entry Timestamp';
        return 'System Verification Timestamp';
    };
    const formatDate = (date) => {
        if (!date) return 'Invalid date';
        return date.toLocaleString('en-US', {
            timeZone: 'Asia/Manila',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    };

    const formatDateOnly = (date) => {
        if (!date) return 'Invalid date';
        return date.toLocaleDateString('en-US', {
            timeZone: 'Asia/Manila',
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    };

    const formatTimeOnly = (date) => {
        if (!date) return 'Invalid date';
        return date.toLocaleTimeString('en-US', {
            timeZone: 'Asia/Manila',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    };

    const isCancellationTransaction = (transaction) => {
        if (transaction.referenceNumber?.startsWith('CANCELLED-')) return true;
        if (transaction.referenceNumber?.startsWith('RETURN-')) return true;
        return transaction.remarks &&
            (transaction.remarks.includes('Delivery cancelled') ||
                transaction.remarks.includes('cancelled — removed from branch') ||
                transaction.remarks.includes('cancelled — returned to warehouse') ||
                transaction.remarks.includes('returned to warehouse') ||
                transaction.remarks.includes('RESTORED RETURN/CANCELLED'));
    };

    const groupTransactionsByReference = (transactions) => {
        const grouped = {};
        transactions.forEach(transaction => {
            let refKey;
            if (isCancellationTransaction(transaction)) {
                refKey = `CANCEL-${transaction.id}`;
            } else {
                const isDeleted = transaction.isDeleted === true || transaction.action === 'DELETED';
                if (isDeleted) {
                    refKey = `DELETED-${transaction.id}`;
                } else {
                    // ✅ FIX: Use transaction ID to make each record unique
                    // This ensures even transactions with the same reference number are shown separately
                    refKey = transaction.referenceNumber
                        ? `${transaction.referenceNumber}-${transaction.id}`
                        : `REF-${transaction.referenceId || transaction.id}`;
                }
            }
            if (!grouped[refKey]) grouped[refKey] = [];
            grouped[refKey].push(transaction);
        });
        Object.keys(grouped).forEach(refKey => {
            grouped[refKey].sort((a, b) => {
                const dateA = a.createdAt ? parseServerUtc(a.createdAt) : null;
                const dateB = b.createdAt ? parseServerUtc(b.createdAt) : null;
                if (dateA && dateB) return (dateB || 0) - (dateA || 0);
                return (b.id || 0) - (a.id || 0);
            });
            if (grouped[refKey].length > 1) {
                grouped[refKey][0].isLatestVersion = true;
                grouped[refKey][0].hasHistory = true;
                grouped[refKey][0].versionCount = grouped[refKey].length;

                const lastIndex = grouped[refKey].length - 1;
                for (let i = 1; i <= lastIndex; i++) {
                    if (i === lastIndex) {
                        grouped[refKey][i].isOriginal = true;
                    } else {
                        grouped[refKey][i].isPreviousVersion = true;
                    }
                }
            }
        });
        return grouped;
    };

    const isBranchReturnOut = (t) =>
        (t.inventoryType || t.transactionType) === 'RETURN' &&
        product?.locationType === 'branch' &&
        product?.branchId != null &&
        t.fromBranch?.id === product.branchId;


    const isHiddenReturnRow = (t) => {
        if ((t.inventoryType || t.transactionType) !== 'RETURN') return false;
        if (!t.fromBranch) return false;
        const isBranchView = product?.locationType === 'branch';
        return isBranchView ? t.action === 'ADD' : t.action === 'SUBTRACT';
    };

    const getQuantityDisplayLocal = (transaction) => {
        const quantity = Math.abs(transaction.quantity || transaction.quantityChanged || 0);
        const action = transaction.action || '';
        const type = transaction.inventoryType || transaction.transactionType || '';

        if (isBranchReturnOut(transaction)) {
            return { quantity, sign: '-', colorClass: 'bg-yellow-100 text-yellow-800' };
        }

        let sign = '';
        let colorClass = '';

        if (action === 'ADD' || type === 'STOCK_IN' || type === 'RETURN') {
            sign = '+'; colorClass = 'bg-green-100 text-green-800';
        } else if (action === 'SUBTRACT' || type === 'DAMAGE' || type === 'SALE') {
            sign = '-'; colorClass = 'bg-red-100 text-red-800';
        } else if (action === 'RESERVE') {
            sign = '⏳'; colorClass = 'bg-orange-100 text-orange-800';
        } else if (action === 'RELEASE') {
            sign = '↩️'; colorClass = 'bg-orange-100 text-orange-800';
        } else {
            sign = '±'; colorClass = 'bg-gray-100 text-gray-800';
        }

        return { quantity, sign, colorClass };
    };

    const getWarehouseSource = (transaction) => {
        if (!transaction.remarks) return null;
        const m = transaction.remarks.match(/FROM WAREHOUSE: ([^|[\]]+)/) ||
            transaction.remarks.match(/from warehouse: ([^|[\]]+)/) ||
            transaction.remarks.match(/from: ([^|[\]]+)/);
        return m ? m[1].trim() : null;
    };

    const getTransferDirection = (transaction) => {
        const type = transaction.inventoryType || transaction.transactionType;
        if (type !== 'TRANSFER') return type;
        if (transaction.transactionType === 'TRANSFER_IN') return 'TRANSFER_IN';
        if (transaction.transactionType === 'TRANSFER_OUT') return 'TRANSFER_OUT';
        if ((transaction.fromWarehouse || transaction.fromBranch) && (transaction.toWarehouse || transaction.toBranch)) return 'TRANSFER';
        if ((transaction.toWarehouse || transaction.toBranch) && !(transaction.fromWarehouse || transaction.fromBranch)) return 'TRANSFER_IN';
        if ((transaction.fromWarehouse || transaction.fromBranch) && !(transaction.toWarehouse || transaction.toBranch)) return 'TRANSFER_OUT';
        return 'TRANSFER';
    };

    const getTypeColor = (transaction) => {
        const type = transaction.inventoryType || transaction.transactionType;
        if (type === 'TRANSFER') {
            const dir = getTransferDirection(transaction);
            if (dir === 'TRANSFER_IN') return 'bg-teal-100 text-teal-700';
            if (dir === 'TRANSFER_OUT') return 'bg-orange-100 text-orange-700';
            return 'bg-orange-100 text-orange-700';
        }
        switch (type) {
            case 'STOCK_IN': return 'bg-green-100 text-green-700';
            case 'RETURN': return 'bg-yellow-100 text-yellow-700';
            case 'DAMAGE': return 'bg-red-100 text-red-700';
            case 'DELIVERY': return 'bg-purple-100 text-purple-700';
            case 'SALE': return 'bg-pink-100 text-pink-700';
            default: return 'bg-gray-100 text-gray-700';
        }
    };

    const groupedTransactionsRef = useMemo(() => {
        if (!transactions || transactions.length === 0) return {};
        return groupTransactionsByReference(transactions);
    }, [transactions]);

    const filteredTransactions = useMemo(() => {
        if (!transactions || transactions.length === 0) return [];
        const latestTransactions = Object.values(groupedTransactionsRef).flat();
        return latestTransactions.filter(transaction => {
            if (isHiddenReturnRow(transaction)) return false;
            const searchLower = searchTerm.toLowerCase();
            const type = transaction.inventoryType || transaction.transactionType;
            const { userEnteredDate } = getTransactionDates(transaction);

            const matchesSearch = !searchTerm ||
                transaction.productName?.toLowerCase().includes(searchLower) ||
                transaction.referenceNumber?.toLowerCase().includes(searchLower) ||
                transaction.remarks?.toLowerCase().includes(searchLower) ||
                type?.toLowerCase().includes(searchLower);

            const matchesOneType = (filterType) => filterType === 'ALL' || (() => {
                if (type === 'TRANSFER') {
                    if (filterType === 'TRANSFER_IN') return transaction.transactionType === 'TRANSFER_IN';
                    if (filterType === 'TRANSFER_OUT') return transaction.transactionType === 'TRANSFER_OUT';
                    if (filterType === 'TRANSFER') return transaction.transactionType === 'TRANSFER';
                }
                return type === filterType || transaction.transactionType === filterType;
            })();

            const isDeleted = transaction.isDeleted === true || transaction.action === 'DELETED';
            const matchesType = filterTypes.length === 0 || filterTypes.some(matchesOneType);
            const matchesDeletedFilter = showDeletedFilter === 'ALL' ||
                (showDeletedFilter === 'ACTIVE' && !isDeleted) ||
                (showDeletedFilter === 'DELETED' && isDeleted);

            const toManilaStartOfDay = (dateStr) => {
                const d = new Date(dateStr + 'T00:00:00+08:00');
                return d;
            };
            const toManilaEndOfDay = (dateStr) => {
                const d = new Date(dateStr + 'T23:59:59+08:00');
                return d;
            };
            const matchesStartDate = !startDate || !userEnteredDate || userEnteredDate >= toManilaStartOfDay(startDate);
            const matchesEndDate = !endDate || !userEnteredDate || userEnteredDate <= toManilaEndOfDay(endDate);

            return matchesSearch && matchesType && matchesDeletedFilter && matchesStartDate && matchesEndDate;
        }).sort((a, b) => {
            const aDeleted = a.isDeleted === true || a.action === 'DELETED';
            const bDeleted = b.isDeleted === true || b.action === 'DELETED';
            if (aDeleted && !bDeleted) return 1;
            if (!aDeleted && bDeleted) return -1;
            const { userEnteredDate: dateA } = getTransactionDates(a);
            const { userEnteredDate: dateB } = getTransactionDates(b);
            return (dateB || 0) - (dateA || 0);
        });
    }, [groupedTransactionsRef, searchTerm, filterTypes, showDeletedFilter, startDate, endDate, product]);



    const totals = useMemo(() => {
        let totalInRegular = 0;
        let totalInCancelled = 0;
        let totalOut = 0;
        filteredTransactions.forEach((t) => {
            const qty = Math.abs(t.quantity || t.quantityChanged || 0);
            const action = t.action || '';
            const type = t.inventoryType || t.transactionType || '';
            const isDeleted = t.isDeleted === true || action === 'DELETED';
            if (isDeleted) return;

            if (isBranchReturnOut(t)) { totalOut += qty; return; }

            const isCancelled = isCancellationTransaction(t);

            if (isCancelled && action === 'ADD') {
                totalInCancelled += qty;
                return;
            }

            if (action === 'ADD' || type === 'STOCK_IN' || type === 'RETURN') {
                totalInRegular += qty;
            } else if (action === 'SUBTRACT' || type === 'DAMAGE' || type === 'SALE') {
                totalOut += qty;
            }
        });
        const totalIn = totalInRegular + totalInCancelled;
        return { totalIn, totalInRegular, totalInCancelled, totalOut, totalCancelled: totalInCancelled };
    }, [filteredTransactions]);


    const detailedTotals = useMemo(() => {
        let stockIn = 0;
        let transferIn = 0;
        let transferOut = 0;
        let returns = 0;
        let damage = 0;
        let delivered = 0;
        let salesConfirmed = 0;
        let salesInvoiced = 0;
        let pendingSale = 0;

        const txns = {
            stockIn: [], transferIn: [], transferOut: [], returns: [], damage: [],
            delivered: [], salesConfirmed: [], salesInvoiced: [], pendingSale: [],
        };

        const cancelledDeliveryIds = new Set();
        const usedOriginalIds = new Set();

        const cancelReturnAdds = filteredTransactions.filter(t => {
            const type = t.inventoryType || t.transactionType || '';
            const isDeleted = t.isDeleted === true || t.action === 'DELETED';
            return !isDeleted && type === 'DELIVERY' && t.action === 'ADD' &&
                t.referenceNumber?.startsWith('CANCELLED-');
        });

        cancelReturnAdds.forEach(cancelTx => {
            const pairedSubtract = filteredTransactions.find(t => {
                const type = t.inventoryType || t.transactionType || '';
                return type === 'DELIVERY' && t.action === 'SUBTRACT' &&
                    t.referenceNumber === cancelTx.referenceNumber;
            });
            const cancelledBranchId = pairedSubtract?.fromBranch?.id;
            const qty = Math.abs(cancelTx.quantity || cancelTx.quantityChanged || 0);

            const m = cancelTx.referenceNumber.match(/^CANCELLED-\d+-(.+)$/);
            const baseRef = m ? m[1] : null;
            if (!baseRef || !cancelledBranchId) return;

            const original = filteredTransactions.find(t => {
                const type = t.inventoryType || t.transactionType || '';
                const isDeleted = t.isDeleted === true || t.action === 'DELETED';
                if (isDeleted) return false;
                if (type !== 'DELIVERY' || t.action !== 'SUBTRACT') return false;
                if (t.referenceNumber !== baseRef) return false;
                if (t.toBranch?.id !== cancelledBranchId) return false;
                if (usedOriginalIds.has(t.id)) return false;
                const oQty = Math.abs(t.quantity || t.quantityChanged || 0);
                return oQty === qty;
            });
            if (original) {
                cancelledDeliveryIds.add(original.id);
                usedOriginalIds.add(original.id);
            }
        });

        filteredTransactions.forEach((t) => {
            const qty = Math.abs(t.quantity || t.quantityChanged || 0);
            const action = t.action || '';
            const type = t.inventoryType || t.transactionType || '';
            const isDeleted = t.isDeleted === true || action === 'DELETED';
            if (isDeleted) return;

            switch (type) {
                case 'STOCK_IN':
                    if (action === 'ADD') { stockIn += qty; txns.stockIn.push(t); }
                    break;
                case 'TRANSFER':
                    if (action === 'ADD') { transferIn += qty; txns.transferIn.push(t); }
                    else if (action === 'SUBTRACT' && t.fromWarehouse) { transferOut += qty; txns.transferOut.push(t); }
                    break;
                case 'TRANSFER_IN':
                    transferIn += qty; txns.transferIn.push(t);
                    break;
                case 'TRANSFER_OUT':
                    transferOut += qty; txns.transferOut.push(t);
                    break;
                case 'RETURN':
                    if (action === 'ADD') { returns += qty; txns.returns.push(t); }
                    break;
                case 'DAMAGE':
                    if (action === 'SUBTRACT') { damage += qty; txns.damage.push(t); }
                    break;
                case 'DELIVERY': {
                    const isCancelled = t.referenceNumber?.startsWith('CANCELLED-');
                    if (action === 'SUBTRACT') {
                        if (!isCancelled && !cancelledDeliveryIds.has(t.id)) { delivered += qty; txns.delivered.push(t); }
                    } else if (action === 'ADD' && isCancelled) {
                        returns += qty; txns.returns.push(t);
                    }
                    break;
                }
                case 'SALE':
                    if (action === 'SUBTRACT') { salesConfirmed += qty; txns.salesConfirmed.push(t); }
                    else if (action === 'INVOICED') { salesInvoiced += qty; txns.salesInvoiced.push(t); }
                    else if (action === 'RESERVE') { pendingSale += qty; txns.pendingSale.push(t); }
                    break;
                default:
                    break;
            }
        });

        return {
            stockIn, transferIn, transferOut, returns, damage, delivered,
            salesConfirmed, salesInvoiced, pendingSale, txns,
        };
    }, [filteredTransactions]);

    const categoryLabels = {
        stockIn: 'Stock In',
        transferIn: 'Trans. In',
        transferOut: 'Trans. Out',
        returns: 'Return',
        damage: 'Damage',
        delivered: 'Delivered',
        salesConfirmed: 'Sales (Confirmed)',
        salesInvoiced: 'Sales (Invoiced)',
        pendingSale: 'Pend. Sale',
    };

    const isProductSummaryView = product?.isProductSummaryView === true;

    const totalPages = Math.ceil(filteredTransactions.length / pageSize);
    const startIndex = (currentPage - 1) * pageSize;
    const endIndex = startIndex + pageSize;
    const paginatedTransactions = filteredTransactions.slice(startIndex, endIndex);

    React.useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, filterTypes, showDeletedFilter, startDate, endDate]);

    if (!isOpen) return null;

    const deletedTransactionsCount = filteredTransactions.filter(t =>
        t.isDeleted === true || t.action === 'DELETED'
    ).length;

    // Pagination handlers
    const handlePageChange = (page) => {
        setCurrentPage(page);
    };

    const handleNextPage = () => {
        if (currentPage < totalPages) {
            setCurrentPage(currentPage + 1);
        }
    };

    const handlePrevPage = () => {
        if (currentPage > 1) {
            setCurrentPage(currentPage - 1);
        }
    };

    // Row expansion
    const toggleRowExpansion = (transactionId) => {
        setExpandedRows(prev => ({ ...prev, [transactionId]: !prev[transactionId] }));
    };

    // Delete handlers
    const handleDeleteTransaction = async (transactionId) => {
        if (!window.confirm('Are you sure you want to permanently delete this transaction? This action cannot be undone.')) return;
        try {
            setDeletingTransactionId(transactionId);
            const response = await api.delete(`/transactions/${transactionId}`);
            if (response.success) {
                toast.success('Transaction deleted successfully');
                if (window.loadData) await window.loadData();
                onClose();
            } else {
                toast.error('Failed to delete transaction');
            }
        } catch (err) {
            toast.error('Failed to delete transaction: ' + (err.message || 'Unknown error'));
        } finally {
            setDeletingTransactionId(null);
        }
    };

    const isDeletedTx = (t) => t.isDeleted === true || t.action === 'DELETED';

    const buildExportRows = (list) => list.map((t) => {
        const { userEnteredDate, systemDate } = getTransactionDates(t);
        const qtyInfo = getQuantityDisplayLocal(t);
        const deleted = isDeletedTx(t);
        return {
            'ID': t.id,
            'Date Type': getUserDateLabel(t),
            'Transaction Date': userEnteredDate ? formatDate(userEnteredDate) : '',
            'System Timestamp': systemDate ? formatDate(systemDate) : '',
            'Type': String(getTransferDirection(t) || '').replace('_', ' '),
            'Product': t.productName || '',
            'SKU': t.variationSku || t.sku || '',
            'From': t.fromWarehouse?.warehouseName || t.fromBranch?.branchName || '',
            'To': t.toWarehouse?.warehouseName || t.toBranch?.branchName || '',
            'Quantity': `${qtyInfo.sign}${qtyInfo.quantity}`,
            'Reference': t.referenceNumber || `INV-${t.referenceId || t.id}`,
            'Action': deleted ? 'DELETED' : (t.action || 'PROCESS'),
            'Deleted At': deleted && t.deletedAt ? formatDate(parseServerUtc(t.deletedAt)) : '',
            'Remarks': t.remarks || '',
        };
    });

    const downloadFullBackup = () => {
        const all = Array.isArray(transactions) ? [...transactions] : [];
        if (all.length === 0) return 0;
        all.sort((a, b) => new Date(b.transactionDate || 0) - new Date(a.transactionDate || 0));

        const wb = XLSX.utils.book_new();
        const addSheet = (name, list) => {
            const ws = XLSX.utils.json_to_sheet(buildExportRows(list));
            ws['!cols'] = [
                { wch: 10 }, { wch: 16 }, { wch: 22 }, { wch: 22 }, { wch: 14 }, { wch: 30 },
                { wch: 18 }, { wch: 22 }, { wch: 22 }, { wch: 10 }, { wch: 20 }, { wch: 12 },
                { wch: 22 }, { wch: 50 },
            ];
            XLSX.utils.book_append_sheet(wb, ws, name);
        };
        addSheet('Transactions', all.filter(t => !isDeletedTx(t)));
        addSheet('Deleted', all.filter(isDeletedTx));

        const productLabel = (product?.productName || 'Product').replace(/[^a-z0-9]+/gi, '_');
        XLSX.writeFile(wb, `Transactions_Backup_${productLabel}_${new Date().toISOString().split('T')[0]}.xlsx`);
        return all.length;
    };

    const handleDeleteAllDeleted = async () => {
        const deletedTransactions = filteredTransactions.filter(isDeletedTx);
        if (deletedTransactions.length === 0) { toast.error('No deleted transactions to remove'); return; }
        if (!window.confirm(`Permanently delete ${deletedTransactions.length} transaction(s)?\n\nAn Excel backup of all transactions (active and deleted) will download first.`)) return;

        setDeletingAll(true);
        try {
            try {
                downloadFullBackup();
            } catch (backupErr) {
                console.error('Backup failed', backupErr);
                toast.error('Excel backup failed - nothing was deleted');
                return;
            }

            const ids = deletedTransactions.map(t => t.id);
            const response = await api.post('/transactions/cleanup/purge-by-ids', { ids });
            if (response.success) {
                const purged = response.data?.purgedCount ?? ids.length;
                toast.success(`Deleted ${purged} transaction(s)`);
                if (window.loadData) await window.loadData();
                onClose();
            } else {
                toast.error(response.error || 'Failed to delete transactions');
            }
        } catch (err) {
            toast.error('Failed to delete transactions: ' + (err.message || 'Unknown error'));
        } finally {
            setDeletingAll(false);
        }
    };
    const handlePageSizeChange = (newSize) => {
        setPageSize(newSize);
        setCurrentPage(1);
    };

    const handleExportExcel = () => {
        if (filteredTransactions.length === 0) {
            toast.error('No transactions to export');
            return;
        }

        const rows = filteredTransactions.map((t) => {
            const { userEnteredDate, systemDate } = getTransactionDates(t);
            const qtyInfo = getQuantityDisplayLocal(t);
            const type = getTransferDirection(t);
            const isDeleted = t.isDeleted === true || t.action === 'DELETED';
            const fromLoc = t.fromWarehouse?.warehouseName || t.fromBranch?.branchName || '';
            const toLoc = t.toWarehouse?.warehouseName || t.toBranch?.branchName || '';

            return {
                [getUserDateLabel(t)]: userEnteredDate ? formatDate(userEnteredDate) : '',
                'System Timestamp': systemDate ? formatDate(systemDate) : '',
                'Type': type.replace('_', ' '),
                'From': fromLoc,
                'To': toLoc,
                'Quantity': `${qtyInfo.sign}${qtyInfo.quantity}`,
                'Reference': t.referenceNumber || `INV-${t.referenceId || t.id}`,
                'Action': isDeleted ? 'DELETED' : (t.action || 'PROCESS'),
                'Remarks': t.remarks || '',
            };
        });

        const ws = XLSX.utils.json_to_sheet(rows);
        ws['!cols'] = [
            { wch: 20 }, { wch: 20 }, { wch: 14 }, { wch: 20 }, { wch: 20 },
            { wch: 12 }, { wch: 20 }, { wch: 12 }, { wch: 40 },
        ];

        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'Transactions');

        const productLabel = (product?.productName || 'Product').replace(/[^a-z0-9]+/gi, '_');
        const fileName = `Transactions_${productLabel}_${new Date().toISOString().split('T')[0]}.xlsx`;
        XLSX.writeFile(wb, fileName);
        toast.success('Exported to Excel');
    };

    const handleExportCsv = () => {
        if (filteredTransactions.length === 0) {
            toast.error('No transactions to export');
            return;
        }

        const rows = filteredTransactions.map((t) => {
            const { userEnteredDate, systemDate } = getTransactionDates(t);
            const qtyInfo = getQuantityDisplayLocal(t);
            const type = getTransferDirection(t);
            const isDeleted = t.isDeleted === true || t.action === 'DELETED';
            const fromLoc = t.fromWarehouse?.warehouseName || t.fromBranch?.branchName || '';
            const toLoc = t.toWarehouse?.warehouseName || t.toBranch?.branchName || '';

            return {
                [getUserDateLabel(t)]: userEnteredDate ? formatDate(userEnteredDate) : '',
                'System Timestamp': systemDate ? formatDate(systemDate) : '',
                'Type': type.replace('_', ' '),
                'From': fromLoc,
                'To': toLoc,
                'Quantity': `${qtyInfo.sign}${qtyInfo.quantity}`,
                'Reference': t.referenceNumber || `INV-${t.referenceId || t.id}`,
                'Action': isDeleted ? 'DELETED' : (t.action || 'PROCESS'),
                'Remarks': t.remarks || '',
            };
        });

        const ws = XLSX.utils.json_to_sheet(rows);
        const csv = XLSX.utils.sheet_to_csv(ws);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        const productLabel = (product?.productName || 'Product').replace(/[^a-z0-9]+/gi, '_');
        link.href = url;
        link.download = `Transactions_${productLabel}_${new Date().toISOString().split('T')[0]}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.success('Exported to CSV');
    };

    return (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-2xl max-w-[1600px] w-full max-h-[95vh] overflow-hidden flex flex-col">

                {/* Header */}
                <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-start shrink-0">
                    <div className="flex-1">
                        <h2 className="text-2xl font-bold">Product Movement History</h2>
                        <p className="text-gray-600">
                            {product?.productName} - {product?.sku}
                            {product?.warehouseName && <span className="ml-2 text-orange-600 font-semibold">@ {product.warehouseName}</span>}
                            {product?.branchName && <span className="ml-2 text-orange-600 font-semibold">@ {product.branchName}</span>}
                        </p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded ml-4 flex-shrink-0">
                        <X size={24} />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 overflow-y-auto flex-1">

                    {/* Filters */}
                    <div className="bg-white p-4 rounded mb-6 space-y-4">
                        <h3 className="font-semibold text-gray-700 mb-3">Advanced Filters</h3>
                        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
                            <div className="relative">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                                <input
                                    type="text"
                                    placeholder="Search transactions..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="w-full pl-9 pr-3 py-2 border rounded text-sm focus:ring-2 focus:ring-orange-500"
                                />
                            </div>
                            <select
                                value={showDeletedFilter}
                                onChange={(e) => setShowDeletedFilter(e.target.value)}
                                className="px-3 py-2 border rounded text-sm focus:ring-2 focus:ring-orange-500 bg-white"
                            >
                                <option value="ALL">All Transactions</option>
                                <option value="ACTIVE">Active Only</option>
                                <option value="DELETED">Deleted Only</option>
                            </select>
                            
                            <div className="relative">
                                <button
                                    type="button"
                                    onClick={() => setShowTypeMenu(v => !v)}
                                    className="w-full px-3 py-2 border rounded text-sm bg-white text-left flex items-center justify-between gap-2 focus:ring-2 focus:ring-orange-500"
                                >
                                    <span className="truncate">
                                        {filterTypes.length === 0 ? 'All Types' : filterTypes.map(t => t.replace('_', ' ')).join(', ')}
                                    </span>
                                    <ChevronDown size={14} className="text-gray-400 shrink-0" />
                                </button>
                                {showTypeMenu && (
                                    <div className="absolute z-20 mt-1 w-full min-w-[180px] bg-white border rounded shadow-lg p-2 space-y-1">
                                        {['SALE', 'DELIVERY', 'RETURN', 'STOCK_IN', 'TRANSFER', 'TRANSFER_IN', 'TRANSFER_OUT', 'DAMAGE'].map(t => (
                                            <label key={t} className="flex items-center gap-2 text-sm cursor-pointer px-1 py-0.5 rounded hover:bg-gray-50">
                                                <input
                                                    type="checkbox"
                                                    checked={filterTypes.includes(t)}
                                                    onChange={() => setFilterTypes(prev => prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t])}
                                                />
                                                {t.replace('_', ' ')}
                                            </label>
                                        ))}
                                        <div className="flex justify-between pt-1 border-t">
                                            <button type="button" onClick={() => setFilterTypes([])} className="text-xs text-gray-500 hover:text-gray-800">All Types</button>
                                            <button type="button" onClick={() => setShowTypeMenu(false)} className="text-xs text-orange-600 font-medium">Done</button>
                                        </div>
                                    </div>
                                )}
                            </div>                            <input
                                type="date"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                                className="px-3 py-2 border rounded text-sm focus:ring-2 focus:ring-orange-500"
                                placeholder="Start Date"
                            />
                            <input
                                type="date"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                                className="px-3 py-2 border rounded text-sm focus:ring-2 focus:ring-orange-500"
                                placeholder="End Date"
                            />
                        </div>
                        {(searchTerm || filterTypes.length > 0 || showDeletedFilter !== 'ALL' || startDate || endDate) && (
                            <div className="flex items-center justify-between">
                                <button
                                    onClick={() => { setSearchTerm(''); setFilterTypes([]); setShowDeletedFilter('ALL'); setStartDate(''); setEndDate(''); }}
                                    className="text-sm text-orange-600 hover:text-orange-800 font-medium"
                                >
                                    Clear All Filters
                                </button>
                                {deletedTransactionsCount > 0 && (
                                    <button
                                        onClick={handleDeleteAllDeleted}
                                        disabled={deletingAll}
                                        className={`flex items-center gap-2 px-4 py-2 rounded font-medium transition ${deletingAll ? 'bg-gray-300 text-gray-500 cursor-wait' : 'bg-red-600 text-white hover:bg-red-700'}`}
                                    >
                                        {deletingAll ? (
                                            <><div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />Deleting...</>
                                        ) : (
                                            <><Trash2 size={16} />Delete All Deleted ({deletedTransactionsCount})</>
                                        )}
                                    </button>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Totals summary bar */}
                    <div className="mb-4">
                        <div className="flex items-center justify-between mb-2">
                            <button
                                type="button"
                                onClick={() => { setShowTotalsSummary(prev => !prev); setExpandedCategory(null); }}
                                className="flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
                            >
                                <ChevronRight
                                    size={16}
                                    className={`transition-transform duration-200 ${showTotalsSummary ? 'rotate-90' : ''}`}
                                />
                                Transaction Totals
                                <span className="text-xs text-gray-400 font-normal">
                                    ({filteredTransactions.filter(t => !(t.isDeleted === true || t.action === 'DELETED')).length} active transactions)
                                </span>
                            </button>
                            <div className="flex items-center gap-2">
                                <button
                                    onClick={handleExportCsv}
                                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded hover:bg-white transition"
                                >
                                    <FileText size={14} />
                                    CSV
                                </button>
                                <button
                                    onClick={handleExportExcel}
                                    className="flex items-center gap-2 px-3 py-2 text-sm font-medium bg-green-600 text-white rounded hover:bg-green-700 transition"
                                >
                                    <FileText size={14} />
                                    Excel
                                </button>
                            </div>
                        </div>
                        <div className={`overflow-hidden transition-all duration-300 ease-in-out ${showTotalsSummary ? 'max-h-40 opacity-100' : 'max-h-0 opacity-0'}`}>
                            <div className="flex flex-wrap items-center gap-2 pt-1">
                                {isProductSummaryView ? (
                                    <>
                                        {[
                                            { key: 'stockIn', label: 'Stock In', sign: '+', value: detailedTotals.stockIn, bg: 'bg-green-50', border: 'border-green-200', hover: 'hover:bg-green-100', text: 'text-green-700', val: 'text-green-800', icon: 'text-green-600' },
                                            { key: 'transferIn', label: 'Trans. In', sign: '+', value: detailedTotals.transferIn, bg: 'bg-teal-50', border: 'border-teal-200', hover: 'hover:bg-teal-100', text: 'text-teal-700', val: 'text-teal-800', icon: 'text-teal-600' },
                                            { key: 'transferOut', label: 'Trans. Out', sign: '-', value: detailedTotals.transferOut, bg: 'bg-orange-50', border: 'border-orange-200', hover: 'hover:bg-orange-100', text: 'text-orange-700', val: 'text-orange-800', icon: 'text-orange-600' },
                                            { key: 'returns', label: 'Return', sign: '+', value: detailedTotals.returns, bg: 'bg-yellow-50', border: 'border-yellow-200', hover: 'hover:bg-yellow-100', text: 'text-yellow-700', val: 'text-yellow-800', icon: 'text-yellow-600' },
                                            { key: 'damage', label: 'Damage', sign: '-', value: detailedTotals.damage, bg: 'bg-red-50', border: 'border-red-200', hover: 'hover:bg-red-100', text: 'text-red-700', val: 'text-red-800', icon: 'text-red-600' },
                                            { key: 'delivered', label: 'Delivered', sign: '-', value: detailedTotals.delivered, bg: 'bg-purple-50', border: 'border-purple-200', hover: 'hover:bg-purple-100', text: 'text-purple-700', val: 'text-purple-800', icon: 'text-purple-600' },
                                            { key: 'salesConfirmed', label: 'Sales (Confirmed)', sign: '-', value: detailedTotals.salesConfirmed, bg: 'bg-pink-50', border: 'border-pink-200', hover: 'hover:bg-pink-100', text: 'text-pink-700', val: 'text-pink-800', icon: 'text-pink-600' },
                                            { key: 'salesInvoiced', label: 'Sales (Invoiced)', sign: '-', value: detailedTotals.salesInvoiced, bg: 'bg-fuchsia-50', border: 'border-fuchsia-200', hover: 'hover:bg-fuchsia-100', text: 'text-fuchsia-700', val: 'text-fuchsia-800', icon: 'text-fuchsia-600' },
                                            { key: 'pendingSale', label: 'Pend. Sale', sign: '', value: detailedTotals.pendingSale, bg: 'bg-slate-50', border: 'border-slate-200', hover: 'hover:bg-slate-100', text: 'text-slate-700', val: 'text-slate-800', icon: 'text-slate-600' },
                                        ].map(({ key, label, sign, value, bg, border, hover, text, val, icon }) => (
                                            <button
                                                key={key}
                                                type="button"
                                                onClick={() => setExpandedCategory(prev => (prev === key ? null : key))}
                                                className={`flex items-center gap-1.5 px-3 py-1.5 ${bg} border ${border} ${hover} rounded transition-colors`}
                                            >
                                                <span className={`text-[10px] font-medium ${text} uppercase tracking-wide`}>{label}</span>
                                                <span className={`text-sm font-bold ${val}`}>{sign}{value.toLocaleString()}</span>
                                                <ChevronDown
                                                    size={12}
                                                    className={`${icon} transition-transform duration-200 ${expandedCategory === key ? 'rotate-180' : ''}`}
                                                />
                                            </button>
                                        ))}
                                    </>
                                ) : (
                                    <>
                                        <div className={`flex items-center gap-2 px-4 py-2 bg-green-50 border border-green-200 rounded ${onlySale ? 'hidden' : ''}`}>
                                            <ArrowDownCircle size={15} className="text-green-600" />
                                            <span className="text-xs font-medium text-green-700 uppercase tracking-wide">Total In</span>
                                            <span className="text-sm font-bold text-green-800">{totals.totalIn.toLocaleString()}</span>
                                            {totals.totalInCancelled > 0 && (
                                                <span className="text-[10px] text-green-700 bg-green-100 px-1.5 py-0.5 rounded-full">
                                                    ({totals.totalInRegular.toLocaleString()} regular + {totals.totalInCancelled.toLocaleString()} cancelled)
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 px-4 py-2 bg-red-50 border border-red-200 rounded">
                                            <ArrowUpCircle size={15} className="text-red-600" />
                                            <span className="text-xs font-medium text-red-700 uppercase tracking-wide">{onlySale ? 'Total Sales' : 'Total Out'}</span>
                                            <span className="text-sm font-bold text-red-800">{totals.totalOut.toLocaleString()}</span>
                                        </div>
                                        <div className={`flex items-center gap-2 px-4 py-2 bg-orange-50 border border-orange-200 rounded ${onlySale ? 'hidden' : ''}`}>
                                            <span className="text-xs font-medium text-orange-700 uppercase tracking-wide">Net</span>
                                            <span className={`text-sm font-bold ${totals.totalIn - totals.totalOut >= 0 ? 'text-orange-800' : 'text-red-800'}`}>
                                                {totals.totalIn - totals.totalOut >= 0 ? '+' : ''}{(totals.totalIn - totals.totalOut).toLocaleString()}
                                            </span>
                                        </div>
                                        {totals.totalCancelled > 0 && (
                                            <div className="flex items-center gap-2 px-4 py-2 bg-rose-50 border border-rose-200 rounded">
                                                <span className="text-xs font-medium text-rose-700 uppercase tracking-wide">Cancelled (returned)</span>
                                                <span className="text-sm font-bold text-rose-800">{totals.totalCancelled.toLocaleString()}</span>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Expandable detail panel for a clicked badge */}
                    {isProductSummaryView && (
                        <div
                            className={`overflow-hidden transition-all duration-300 ease-in-out ${expandedCategory && showTotalsSummary ? 'max-h-80 opacity-100 mb-4' : 'max-h-0 opacity-0 mb-0'
                                }`}
                        >
                            {expandedCategory && (
                                <div className="bg-white border rounded overflow-hidden">
                                    <div className="px-4 py-2 bg-white border-b flex items-center justify-between">
                                        <h4 className="text-sm font-semibold text-gray-700">
                                            {categoryLabels[expandedCategory]}
                                            <span className="ml-2 text-xs font-normal text-gray-400">
                                                {(detailedTotals.txns[expandedCategory] || []).length} transaction(s)
                                            </span>
                                        </h4>
                                        <button
                                            onClick={() => setExpandedCategory(null)}
                                            className="p-1 hover:bg-gray-200 rounded transition"
                                        >
                                            <X size={14} className="text-gray-500" />
                                        </button>
                                    </div>
                                    <div className="max-h-64 overflow-y-auto divide-y divide-gray-100">
                                        {(detailedTotals.txns[expandedCategory] || []).length === 0 ? (
                                            <div className="px-4 py-6 text-center text-sm text-gray-400">
                                                No transactions in this category
                                            </div>
                                        ) : (
                                            detailedTotals.txns[expandedCategory].map((t, i) => {
                                                const { userEnteredDate } = getTransactionDates(t);
                                                const qty = Math.abs(t.quantity || t.quantityChanged || 0);
                                                const fromLoc = t.fromBranch?.branchName || t.fromWarehouse?.warehouseName;
                                                const toLoc = t.toBranch?.branchName || t.toWarehouse?.warehouseName;
                                                return (
                                                    <div
                                                        key={`${expandedCategory}-${t.id}-${i}`}
                                                        className="px-4 py-2 text-sm flex items-center justify-between gap-4 hover:bg-white"
                                                    >
                                                        <div className="flex-1 min-w-0">
                                                            <div className="font-medium text-gray-800 truncate">
                                                                {t.referenceNumber || `INV-${t.referenceId || t.id}`}
                                                            </div>
                                                            <div className="text-xs text-gray-500 truncate">
                                                                {userEnteredDate ? formatDate(userEnteredDate) : 'No date'}
                                                                {fromLoc && ` • From: ${fromLoc}`}
                                                                {toLoc && ` • To: ${toLoc}`}
                                                            </div>
                                                        </div>
                                                        <span className="text-sm font-semibold text-gray-700 whitespace-nowrap">
                                                            {qty.toLocaleString()}
                                                        </span>
                                                    </div>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Page Size Selector */}
                    <div className="mb-4 flex justify-end">
                        <div className="flex items-center gap-2">
                            <span className="text-sm text-gray-600">Show:</span>
                            <select
                                value={pageSize}
                                onChange={(e) => handlePageSizeChange(Number(e.target.value))}
                                className="px-2 py-1 border rounded text-sm focus:ring-2 focus:ring-orange-500"
                            >
                                <option value={5}>5</option>
                                <option value={10}>10</option>
                                <option value={20}>20</option>
                                <option value={50}>50</option>
                                <option value={100}>100</option>
                            </select>
                            <span className="text-sm text-gray-600">per page</span>
                        </div>
                    </div>

                    {/* Transactions Table */}
                    <div className="bg-white rounded border overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-white sticky top-0">
                                    <tr>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">User-Entered Date</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">System Timestamp</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Source → Destination</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Quantity</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reference</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Action</th>
                                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Remarks / Details</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200">
                                    {paginatedTransactions.length === 0 ? (
                                        <tr>
                                            <td colSpan="8" className="px-6 py-8 text-center text-gray-500">
                                                {transactions.length === 0
                                                    ? 'No transactions found for this product'
                                                    : 'No transactions match your filters'}
                                            </td>
                                        </tr>
                                    ) : (
                                        paginatedTransactions.map((transaction, idx) => {
                                            const { userEnteredDate, systemDate } = getTransactionDates(transaction);
                                            const quantityInfo = getQuantityDisplayLocal(transaction);
                                            const userDateLabel = getUserDateLabel(transaction);
                                            const warehouseSource = getWarehouseSource(transaction);
                                            const fromLocation = transaction.fromWarehouse?.warehouseName || transaction.fromBranch?.branchName;
                                            const toLocation = transaction.toWarehouse?.warehouseName || transaction.toBranch?.branchName;
                                            const transactionType = transaction.inventoryType || transaction.transactionType;
                                            const isDeliverySubtract = transactionType === 'DELIVERY' && transaction.action === 'SUBTRACT';
                                            const isDeliveryAdd = transactionType === 'DELIVERY' && transaction.action === 'ADD';
                                            const isDeleted = transaction.isDeleted === true || transaction.action === 'DELETED';
                                            const dest = transaction.toBranch?.id || transaction.toWarehouse?.id || '';
                                            const from = transaction.fromBranch?.id || transaction.fromWarehouse?.id || '';
                                            const isDeletedTx = transaction.isDeleted === true || transaction.action === 'DELETED';
                                            const refKey = isCancellationTransaction(transaction)
                                                ? `CANCEL-${transaction.id}`
                                                : isDeletedTx
                                                    ? `DELETED-${transaction.id}`
                                                    : transaction.referenceNumber
                                                        ? `${transaction.referenceNumber}-${dest}-${from}`
                                                        : `REF-${transaction.referenceId || transaction.id}`;
                                            const transactionHistory = groupedTransactionsRef[refKey] || [];
                                            const hasHistory = transactionHistory.length > 1;
                                            const isExpanded = expandedRows[transaction.id];

                                            return (
                                                <React.Fragment key={`transaction-${idx}-${transaction.id}`}>
                                                    <tr className={`hover:bg-white ${isDeleted ? 'bg-red-50 opacity-60' : ''}`}>

                                                        {/* User-Entered Date Column */}
                                                        <td className="px-4 py-3 text-sm">
                                                            {userEnteredDate ? (
                                                                <div className="flex flex-col gap-1 p-2 bg-orange-50 rounded border-l-2 border-orange-400">
                                                                    <div className="flex items-center gap-1">
                                                                        <Calendar size={12} className="text-orange-500" />
                                                                        <span className="text-[10px] font-semibold text-orange-600 uppercase tracking-wide">
                                                                            {getUserDateLabel(transaction)}
                                                                        </span>
                                                                    </div>
                                                                    <div className="font-medium text-gray-900">
                                                                        {userEnteredDate.toLocaleDateString('en-US', {
                                                                            timeZone: 'Asia/Manila',
                                                                            month: 'short',
                                                                            day: 'numeric',
                                                                            year: 'numeric'
                                                                        })}
                                                                    </div>
                                                                    <div className="text-xs text-gray-600">
                                                                        {userEnteredDate.toLocaleTimeString('en-US', {
                                                                            timeZone: 'Asia/Manila',
                                                                            hour: '2-digit',
                                                                            minute: '2-digit',
                                                                            hour12: true
                                                                        })}

                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div className="flex flex-col gap-1 p-2 bg-white rounded border-l-2 border-gray-300">
                                                                    <div className="flex items-center gap-1">
                                                                        <Calendar size={12} className="text-gray-400" />
                                                                        <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">
                                                                            {getUserDateLabel(transaction)}
                                                                        </span>
                                                                    </div>
                                                                    <div className="text-xs text-gray-400 italic">No date set</div>
                                                                    {transaction.remarks && (
                                                                        <div className="text-[10px] text-gray-400 mt-1 truncate max-w-[150px]">
                                                                            Remarks: {transaction.remarks.substring(0, 50)}...
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* System Timestamp Column */}
                                                        <td className="px-4 py-3 text-sm">
                                                            {systemDate ? (
                                                                <div className="flex flex-col gap-1 p-2 bg-white rounded border-l-2 border-gray-400">
                                                                    <div className="flex items-center gap-1">
                                                                        <Clock size={12} className="text-gray-500" />
                                                                        <span className="text-[10px] font-semibold text-gray-500 uppercase tracking-wide">
                                                                            {getSystemDateLabel(transaction)}
                                                                        </span>
                                                                    </div>
                                                                    <div className="text-gray-700">
                                                                        {formatDateOnly(systemDate)}
                                                                    </div>
                                                                    <div className="text-xs text-gray-500">
                                                                        {formatTimeOnly(systemDate)}
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <div className="p-2 bg-white rounded">
                                                                    <div className="text-xs text-gray-400 italic">-</div>
                                                                </div>
                                                            )}
                                                        </td>

                                                        {/* Type Column */}
                                                        <td className="px-4 py-3">
                                                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${getTypeColor(transaction)}`}>
                                                                {getTransferDirection(transaction).replace('_', ' ')}
                                                            </span>
                                                        </td>

                                                        {/* Source → Destination Column */}
                                                        <td className="px-4 py-3 text-sm">
                                                            {(() => {
                                                                const isCancelled = isCancellationTransaction(transaction);
                                                                const isCancelledReturn = isCancelled &&
                                                                    transaction.action === 'ADD' &&
                                                                    transaction.toWarehouse;
                                                                const isCancelledBranchRemoval = isCancelled &&
                                                                    transaction.action === 'SUBTRACT' &&
                                                                    transaction.fromBranch;
                                                                const isReturnToWarehouse = isCancelled &&
                                                                    transaction.action === 'ADD' &&
                                                                    !transaction.toWarehouse;

                                                                if (isCancelledReturn) {
                                                                    return (
                                                                        <div className="flex flex-col gap-1">
                                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                                                                                🚫 Delivery Cancelled
                                                                            </span>
                                                                            <div className="flex items-center gap-1 mt-1">
                                                                                <span className="text-gray-500 text-xs">Returned to:</span>
                                                                                <span className="text-sm font-medium text-green-700">
                                                                                    {transaction.toWarehouse.warehouseName}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                }

                                                                if (isCancelledBranchRemoval) {
                                                                    return (
                                                                        <div className="flex flex-col gap-1">
                                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                                                                                🚫 Delivery Cancelled
                                                                            </span>
                                                                            <div className="flex items-center gap-1 mt-1">
                                                                                <span className="text-gray-500 text-xs">Removed from:</span>
                                                                                <span className="text-sm font-medium text-red-700">
                                                                                    {transaction.fromBranch.branchName}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                }


                                                                if (isReturnToWarehouse) {
                                                                    const warehouseName = transaction.remarks?.match(
                                                                        /returned to warehouse[:\s]+([^|[\]]+)/i
                                                                    )?.[1]?.trim() || 'Warehouse';
                                                                    return (
                                                                        <div className="flex flex-col gap-1">
                                                                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-red-100 text-red-700">
                                                                                🚫 Delivery Cancelled
                                                                            </span>
                                                                            <div className="flex items-center gap-1 mt-1">
                                                                                <span className="text-gray-500 text-xs">Returned to:</span>
                                                                                <span className="text-sm font-medium text-green-700">
                                                                                    {warehouseName}
                                                                                </span>
                                                                            </div>
                                                                        </div>
                                                                    );
                                                                }

                                                                return (
                                                                    <div className="flex flex-col">
                                                                        <div className="flex items-center gap-2">
                                                                            <span className="text-gray-600 text-xs">From:</span>
                                                                            <span className="text-sm font-medium">
                                                                                {isDeliverySubtract
                                                                                    ? transaction.fromWarehouse?.warehouseName || 'Warehouse'
                                                                                    : fromLocation || (warehouseSource ? `Warehouse: ${warehouseSource}` : (transactionType === 'SALE' ? transaction.fromBranch?.branchName || 'Branch' : '-'))}
                                                                            </span>
                                                                        </div>
                                                                        <div className="flex items-center gap-2 mt-1">
                                                                            <span className="text-gray-600 text-xs">To:</span>
                                                                            <span className="text-sm font-medium">
                                                                                {isDeliverySubtract
                                                                                    ? transaction.toBranch?.branchName || 'Branch'
                                                                                    : toLocation || (transactionType === 'SALE' ? 'Sale' : '-')}
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                );
                                                            })()}
                                                        </td>

                                                        {/* Quantity Column */}
                                                        <td className="px-4 py-3 text-sm font-medium">
                                                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-bold ${quantityInfo.colorClass}`}>
                                                                {quantityInfo.sign}{quantityInfo.quantity.toLocaleString('en-US')}
                                                            </span>
                                                        </td>

                                                        {/* Reference Column */}
                                                        <td className="px-4 py-3 text-sm">
                                                            {transaction.referenceNumber || `INV-${transaction.referenceId || transaction.id}`}
                                                        </td>

                                                        {/* Action Column */}
                                                        <td className="px-4 py-3 text-sm">
                                                            <div className="flex items-center gap-2">
                                                                <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${isDeleted ? 'bg-red-100 text-red-800 border-2 border-red-300' :
                                                                    transaction.action === 'ADD' ? 'bg-green-100 text-green-700' :
                                                                        transaction.action === 'SUBTRACT' ? 'bg-red-100 text-red-700' :
                                                                            transaction.action === 'RESERVE' ? 'bg-orange-100 text-orange-700' :
                                                                                transaction.action === 'RELEASE' ? 'bg-orange-100 text-orange-700' :
                                                                                    transaction.action === 'INVOICED' ? 'bg-pink-100 text-pink-700' :
                                                                                        'bg-gray-100 text-gray-700'
                                                                    }`}>
                                                                    {isDeleted ? '🗑️ DEL' : (transaction.action || 'PROCESS')}
                                                                </span>
                                                                {hasHistory && (
                                                                    <button
                                                                        onClick={() => toggleRowExpansion(transaction.id)}
                                                                        className="p-1 hover:bg-orange-100 rounded transition text-orange-600"
                                                                        title="View edit history"
                                                                    >
                                                                        <ChevronDown size={16} className={`transform transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
                                                                    </button>
                                                                )}
                                                                {isDeleted && (
                                                                    <button
                                                                        onClick={() => handleDeleteTransaction(transaction.id)}
                                                                        disabled={deletingTransactionId === transaction.id || deletingAll}
                                                                        className={`p-1 rounded transition ${deletingTransactionId === transaction.id || deletingAll ? 'bg-gray-300 text-gray-500 cursor-wait' : 'text-red-600 hover:bg-red-50'}`}
                                                                        title="Permanently delete this transaction"
                                                                    >
                                                                        {deletingTransactionId === transaction.id
                                                                            ? <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600" />
                                                                            : <Trash2 size={14} />}
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </td>

                                                        {/* Remarks Column */}
                                                        <td className="px-4 py-3 text-sm text-gray-600">
                                                            <div className="break-words whitespace-normal max-w-xs">
                                                                {isDeleted ? (
                                                                    <div>
                                                                        <div className="text-xs text-gray-500 line-through">{transaction.remarks || 'No remarks'}</div>
                                                                        {transaction.deletedAt && (
                                                                            <div className="text-xs text-red-600 mt-1 font-semibold">
                                                                                ⚠️ Deleted: {formatDate(parseServerUtc(transaction.deletedAt))}
                                                                            </div>
                                                                        )}
                                                                    </div>
                                                                ) : (
                                                                    transaction.remarks || 'No remarks'
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>

                                                    {/* Expanded edit history row */}
                                                    {isExpanded && hasHistory && (
                                                        <tr className="bg-orange-50 border-l-4 border-orange-500">
                                                            <td colSpan="8" className="px-4 py-4">
                                                                <div className="space-y-3">
                                                                    <h4 className="font-semibold text-sm text-gray-700 flex items-center gap-2">
                                                                        <Clock size={16} />
                                                                        Edit History for {transaction.referenceNumber}
                                                                    </h4>
                                                                    {transactionHistory.slice(1).map((historyItem, histIdx) => {
                                                                        const { userEnteredDate: histDate } = getTransactionDates(historyItem);
                                                                        const histQty = getQuantityDisplayLocal(historyItem);
                                                                        const isOriginal = historyItem.isOriginal;
                                                                        return (
                                                                            <div key={`history-${histIdx}`} className="bg-white rounded p-3 border border-gray-200">
                                                                                <div className="flex items-start justify-between">
                                                                                    <div className="flex-1 space-y-2">
                                                                                        <div className="flex items-center gap-2">
                                                                                            <span className={`px-2 py-0.5 rounded text-xs font-semibold ${isOriginal ? 'bg-gray-100 text-gray-700' : 'bg-yellow-100 text-yellow-700'}`}>
                                                                                                {isOriginal ? '📄 Original' : '✏️ Previous Edit'}
                                                                                            </span>
                                                                                            <span className="text-xs text-gray-500">
                                                                                                {histDate ? formatDate(histDate) : 'N/A'}
                                                                                            </span>
                                                                                        </div>
                                                                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
                                                                                            <div>
                                                                                                <span className="text-gray-500">Type:</span>
                                                                                                <span className={`ml-1 px-1.5 py-0.5 rounded text-xs ${getTypeColor(historyItem)}`}>
                                                                                                    {getTransferDirection(historyItem).replace('_', ' ')}
                                                                                                </span>
                                                                                            </div>
                                                                                            <div>
                                                                                                <span className="text-gray-500">Quantity:</span>
                                                                                                <span className={`ml-1 px-1.5 py-0.5 rounded font-medium ${histQty.colorClass}`}>
                                                                                                    {histQty.sign}{histQty.quantity.toLocaleString('en-US')}
                                                                                                </span>
                                                                                            </div>
                                                                                            <div>
                                                                                                <span className="text-gray-500">Action:</span>
                                                                                                <span className="ml-1 font-medium">{historyItem.action || 'N/A'}</span>
                                                                                            </div>
                                                                                            <div>
                                                                                                <span className="text-gray-500">From:</span>
                                                                                                <span className="ml-1 font-medium">
                                                                                                    {historyItem.fromWarehouse?.warehouseName || historyItem.fromBranch?.branchName || '-'}
                                                                                                </span>
                                                                                            </div>
                                                                                        </div>
                                                                                        {historyItem.remarks && (
                                                                                            <div className="text-xs text-gray-600 italic">
                                                                                                <span className="font-medium">Remarks:</span> {historyItem.remarks}
                                                                                            </div>
                                                                                        )}
                                                                                    </div>
                                                                                </div>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Pagination Component */}
                    {filteredTransactions.length > 0 && (
                        <Pagination
                            currentPage={currentPage}
                            totalPages={totalPages}
                            onPageChange={handlePageChange}
                            onNextPage={handleNextPage}
                            onPrevPage={handlePrevPage}
                            showingStart={startIndex + 1}
                            showingEnd={Math.min(endIndex, filteredTransactions.length)}
                            totalItems={filteredTransactions.length}
                        />
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProductTransactionsModal;