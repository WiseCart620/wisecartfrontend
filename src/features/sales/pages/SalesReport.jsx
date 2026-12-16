import React, { useState, useRef, useEffect } from 'react';
import DateInput from '../../../shared/components/DateInput';
import { X, FileText, Printer, ChevronDown, ChevronUp, ChevronLeft, Package } from 'lucide-react';
import { api } from '../../../services/api';
import toast from 'react-hot-toast';
import MultiSelectDropdown from '../../../shared/components/MultiSelectDropdown';
import VariationSearchableDropdown from '../../../shared/components/VariationSearchableDropdown';
import { useAuth, canSeeFilter } from '../../../context/AuthContext';
import { ui } from '../../../utils/uiAccess';
import { snapToMonthEnd, snapEndInput } from '../../../shared/utils/dateRangeUtils';

const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;

const formatCurrency = (amount) => {
    if (amount === null || amount === undefined) return '0.00';
    return Number(amount).toLocaleString('en-PH', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    });
};

const monthsFull = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const normKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
const coverageVarText = (v) => (v ? (v.combinationDisplay || (v.variationType && v.variationValue ? `${v.variationType}: ${v.variationValue}` : '')) : '');

const buildCoverage = (sales, profiles, includeExtra) => {
    const ymOf = (y, m) => Number(y) * 12 + Number(m);
    const months = new Map();
    const cids = new Set();
    let minYm = Infinity, maxYm = -Infinity;
    sales.forEach((s) => {
        const ym = ymOf(s.year, s.month);
        const cid = Number(s.company?.id);
        cids.add(cid);
        minYm = Math.min(minYm, ym);
        maxYm = Math.max(maxYm, ym);
        const mk = `${cid}|${ym}`;
        let m = months.get(mk);
        if (!m) {
            m = { cid, company: s.company?.companyName || 'Unknown company', year: Number(s.year), month: Number(s.month), salesCount: 0, items: new Map(), extra: 0, extraLines: [], adjLines: [] };
            months.set(mk, m);
        }
        m.salesCount += 1;
        (s.items || []).forEach((it) => {
            const varText = coverageVarText(it.variation);
            const k = normKey(it.product?.productName) + '|' + normKey(varText);
            let row = m.items.get(k);
            if (!row) {
                row = { name: it.product?.productName || '—', variation: varText, qty: 0, amt: 0, covQty: 0, covAmt: 0 };
                m.items.set(k, row);
            }
            row.qty += Number(it.quantity) || 0;
            row.amt += Number(it.amount) || 0;
        });
    });

    const adjByKey = {}; const adjLinesByKey = {};
    profiles.forEach((p) => {
        if (!p.startYear || !p.startMonth) return;
        const pc = Number(p.companyId);
        const a = ymOf(p.startYear, p.startMonth);
        const b = ymOf(p.endYear || p.startYear, p.endMonth || p.startMonth);
        (p.items || []).forEach((it) => {
            if (it.variationDisplay === 'Adjustment') return;
            const vd = it.variationDisplay && it.variationDisplay !== '—' ? it.variationDisplay : '';
            const k = normKey(it.productName) + '|' + normKey(vd);
            let remQ = Number(it.totalQuantity) || 0;
            let remA = Number(it.totalAmount) || 0;
            for (let t = a; t <= b && remQ > 0; t++) {
                const m = months.get(`${pc}|${t}`);
                const row = m && m.items.get(k);
                if (!row) continue;
                const room = row.qty - row.covQty;
                if (room <= 0) continue;
                const takeQ = Math.min(remQ, room);
                const takeA = remA * (takeQ / remQ);
                row.covQty += takeQ;
                row.covAmt += takeA;
                remQ -= takeQ;
                remA -= takeA;
            }
            if (remQ > 0 && includeExtra && cids.has(pc) && a >= minYm && a <= maxYm) {
                const mk = `${pc}|${a}`;
                let m = months.get(mk);
                if (!m) {
                    m = { cid: pc, company: p.companyName || 'Unknown company', year: Math.floor((a - 1) / 12), month: ((a - 1) % 12) + 1, salesCount: 0, items: new Map(), extra: 0, extraLines: [], adjLines: [] };
                    months.set(mk, m);
                }
                m.extra += remA; m.extraLines.push({ inv: p.invoiceNumber || ('#' + p.id), name: it.productName || '-', variation: vd, qty: remQ, amt: remA });
            }
        });
        const adj = (p.items || [])
            .filter((it) => it.variationDisplay === 'Adjustment')
            .reduce((s, it) => s + (Number(it.totalAmount) || 0), 0);
        if (adj < 0 && includeExtra) { const ak = `${pc}|${a}`; adjByKey[ak] = (adjByKey[ak] || 0) + adj; (adjLinesByKey[ak] = adjLinesByKey[ak] || []).push(...(p.items || []).filter((it) => it.variationDisplay === 'Adjustment').map((it) => ({ inv: p.invoiceNumber || ('#' + p.id), name: it.productName || 'Adjustment', amt: Number(it.totalAmount) || 0 }))); }
    });
    Object.keys(adjByKey).forEach((k) => { const am = months.get(k); if (am) { am.adjLines = adjLinesByKey[k] || []; am.extra = Math.max(0, am.extra + adjByKey[k]); } });

    const rows = [];
    let totalGap = 0;
    let gapRows = 0;
    months.forEach((m) => {
        let sold = 0, gap = 0;
        const products = [];
        m.items.forEach((r) => {
            sold += r.amt;
            const missQ = r.qty - r.covQty;
            if (missQ > 0) {
                const missA = Math.max(0, r.amt - r.covAmt);
                gap += missA;
                products.push({ ...r, missQ, missA });
            }
        });
        products.sort((x, y) => y.missA - x.missA);
        const row = { cid: m.cid, company: m.company, year: m.year, month: m.month, salesCount: m.salesCount, sold: r2(sold), gap: r2(gap), covered: r2(sold - gap), extra: r2(m.extra), extraLines: m.extraLines, adjLines: m.adjLines || [], products };
        if (row.gap > 0.004) { totalGap += row.gap; gapRows += 1; }
        rows.push(row);
    });
    rows.sort((x, y) => String(x.company).localeCompare(String(y.company)) || (x.year - y.year) || (x.month - y.month));
    return { rows, totalGap: r2(totalGap), gapRows };
};

const SalesReport = ({ onBack, filterData, companies, branches, allProductOptions = [] }) => {
    const { user } = useAuth();
    const [salesReportFilter, setSalesReportFilter] = useState({ startDate: '', endDate: '' });

    // Multi-select filters — seeded from whatever was active on the main Sales screen
    const [reportCompanyIds, setReportCompanyIds] = useState(filterData.companyIds || []);
    const [reportBranchIds, setReportBranchIds] = useState(filterData.branchIds || []);
    const [reportProductFilters, setReportProductFilters] = useState(filterData.productFilters || []);
    const [productSearchValue, setProductSearchValue] = useState('');

    const filteredReportBranches = React.useMemo(() => {
        if (!reportCompanyIds || reportCompanyIds.length === 0) return branches;
        return branches.filter(b => reportCompanyIds.includes(b.companyId ?? b.company?.id));
    }, [branches, reportCompanyIds]);

    const [salesReportData, setSalesReportData] = useState(null);
    const [salesReportLoading, setSalesReportLoading] = useState(false);
    const [expandedReportMonths, setExpandedReportMonths] = useState({});
    const [selectedReportMonths, setSelectedReportMonths] = useState({});
    const [expandedCompanyProducts, setExpandedCompanyProducts] = useState({});
    const [showPrintMenu, setShowPrintMenu] = useState(false);
    const [notInJournal, setNotInJournal] = useState([]);
    const [showNotInJournal, setShowNotInJournal] = useState(false);
    const [openNijYears, setOpenNijYears] = useState({});
    const [openNijMonths, setOpenNijMonths] = useState({});
    const [openNijSales, setOpenNijSales] = useState({});
    const [openNijProducts, setOpenNijProducts] = useState({});
    const [coverage, setCoverage] = useState(null);
    const [showCoverage, setShowCoverage] = useState(false);
    const [openCov, setOpenCov] = useState({}); const [openJo, setOpenJo] = useState({});
    const [openReportYears, setOpenReportYears] = useState({});
    const isReportYearOpen = (y) => openReportYears[y] === true;
    const reportMoney = (n) => `₱${(Number(n) || 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const reportDisplayRows = (salesReportData || []).flatMap((yr) => {
        const open = isReportYearOpen(yr.year);
        const list = open ? yr.products : yr.products.slice(0, 1);
        return list.map((p, i) => ({ ...yr, products: [p], monthCount: yr.products.length, firstOfYear: i === 0, hideMonth: !open }));
    });

    // Human-readable labels for whatever is currently selected — used in the table header,
    // the summary strip, and every print/export output so they always match the active filter.
    const companyLabel = (!reportCompanyIds || reportCompanyIds.length === 0)
        ? 'All Companies'
        : reportCompanyIds.length === 1
            ? (companies.find(c => c.id === reportCompanyIds[0])?.companyName || 'Unknown')
            : `${reportCompanyIds.length} Companies`;

    const branchLabel = (!reportBranchIds || reportBranchIds.length === 0)
        ? 'All Branches'
        : reportBranchIds.length === 1
            ? (branches.find(b => b.id === reportBranchIds[0])?.branchName || 'Unknown')
            : `${reportBranchIds.length} Branches`;

    const productLabel = (!reportProductFilters || reportProductFilters.length === 0)
        ? 'All Products'
        : reportProductFilters.length === 1
            ? reportProductFilters[0].label
            : `${reportProductFilters.length} Products`;

    React.useEffect(() => {
        generateSalesReport();
    }, []);

    const mergeSalesByMonthCompanyBranch = (salesList) => {
        const mergedMap = new Map();
        salesList.forEach(sale => {
            const key = `${sale.year}_${sale.month}_${sale.company?.id}_${sale.branch?.id}`;
            if (mergedMap.has(key)) {
                const existing = mergedMap.get(key);
                // Deep-copy each item so we never mutate objects shared with the raw sale
                const mergedItems = existing.items.map(item => ({ ...item }));
                (sale.items || []).forEach(newItem => {
                    const existingIndex = mergedItems.findIndex(item =>
                        item.product?.id === newItem.product?.id &&
                        (item.variation?.id || null) === (newItem.variation?.id || null)
                    );
                    if (existingIndex !== -1) {
                        mergedItems[existingIndex] = {
                            ...mergedItems[existingIndex],
                            quantity: mergedItems[existingIndex].quantity + newItem.quantity,
                            amount: mergedItems[existingIndex].amount + newItem.amount,
                        };
                    } else {
                        mergedItems.push({ ...newItem });
                    }
                });
                mergedMap.set(key, {
                    ...existing,
                    items: mergedItems,
                    totalAmount: (existing.totalAmount || 0) + (sale.totalAmount || 0),
                    mergedSaleIds: [...(existing.mergedSaleIds || [existing.id]), sale.id]
                });
            } else {
                mergedMap.set(key, {
                    ...sale,
                    mergedSaleIds: [sale.id],
                    items: (sale.items || []).map(item => ({ ...item }))
                });
            }
        });
        return Array.from(mergedMap.values());
    };

    const applyProductFilterToSales = (salesList, productFilters) => {
        if (!productFilters || productFilters.length === 0) return salesList;
        return salesList
            .map(sale => {
                const filteredItems = (sale.items || []).filter(item =>
                    productFilters.some(pf =>
                        pf.productId === item.product?.id && (pf.variationId ?? null) === (item.variation?.id ?? null)
                    )
                );
                if (filteredItems.length === 0) return null;
                const filteredTotal = filteredItems.reduce((s, it) => s + (Number(it.amount) || 0), 0);
                return { ...sale, items: filteredItems, totalAmount: filteredTotal };
            })
            .filter(Boolean);
    };

    const generateSalesReport = async (companyIdsOverride, branchIdsOverride, productFiltersOverride) => {
        const activeCompanyIds = companyIdsOverride !== undefined ? companyIdsOverride : reportCompanyIds;
        const activeBranchIds = branchIdsOverride !== undefined ? branchIdsOverride : reportBranchIds;
        const activeProductFilters = productFiltersOverride !== undefined ? productFiltersOverride : reportProductFilters;

        setSalesReportLoading(true);
        try {
            const params = new URLSearchParams({ page: 0, size: 9999, status: 'INVOICED' });

            if (activeCompanyIds?.length) {
                activeCompanyIds.forEach(id => params.append('companyIds', id));
            }
            if (activeBranchIds?.length) {
                activeBranchIds.forEach(id => params.append('branchIds', id));
            }
            if (activeProductFilters?.length) {
                activeProductFilters.forEach(pf => {
                    if (pf.productId) {
                        params.append('productIds', pf.productId);
                        params.append('variationIds', pf.variationId ?? 0);
                    }
                });
            }
            if (salesReportFilter.startDate) {
                const d = new Date(salesReportFilter.startDate);
                params.append('startYear', d.getFullYear());
                params.append('startMonth', d.getMonth() + 1);
            }
            if (salesReportFilter.endDate) {
                const d = new Date(salesReportFilter.endDate);
                params.append('endYear', d.getFullYear());
                params.append('endMonth', d.getMonth() + 1);
            }
            const salesResponse = await api.get(`/sales/all?${params}`);

            const rawSales = salesResponse.data?.content || [];
            let allSales = rawSales;
            allSales = applyProductFilterToSales(allSales, activeProductFilters);

            try {
                const ur = await api.get('/invoice-profiles/unlinked-sale-ids');
                const body = ur.data?.data || ur.data || [];
                const unlinked = new Set((Array.isArray(body) ? body : []).map(Number));
                setNotInJournal(allSales.filter(s => unlinked.has(Number(s.id))));
            } catch (err) {
                console.error(err);
                setNotInJournal([]);
            }

            try {
                const pr = await api.get('/invoice-profiles');
                const plist = pr.data?.data || pr.data || [];
                const noExtra = !!(activeBranchIds?.length || activeProductFilters?.length);
                setCoverage(buildCoverage(allSales, Array.isArray(plist) ? plist : [], !noExtra));
            } catch (err) {
                console.error(err);
                setCoverage(null);
            }

            const grouped = {};
            allSales.forEach(sale => {
                const yr = sale.year;
                if (!grouped[yr]) grouped[yr] = [];
                grouped[yr].push(sale);
            });

            const rows = Object.keys(grouped).sort((a, b) => Number(a) - Number(b)).map(yr => {
                const yrSales = grouped[yr];
                const monthMap = {};
                const mergedSales = mergeSalesByMonthCompanyBranch(yrSales);
                mergedSales.forEach(sale => {
                    const mo = sale.month;
                    if (!monthMap[mo]) monthMap[mo] = [];
                    monthMap[mo].push(sale);
                });

                const monthRows = Object.keys(monthMap).sort((a, b) => Number(a) - Number(b)).map(mo => {
                    const moSales = monthMap[mo];
                    const moAmount = r2(moSales.reduce((s, x) => s + (Number(x.totalAmount) || 0), 0));
                    const moVatable = r2(moAmount / 1.12);
                    const moVat = r2(moAmount - moVatable);
                    const moEwt = r2(moVatable * 0.01);
                    const moDue = r2(moAmount - moEwt);

                    const companyMap = {};
                    moSales.forEach(sale => {
                        const companyId = sale.company?.id || 'unknown';
                        if (!companyMap[companyId]) companyMap[companyId] = { company: sale.company, sales: [] };
                        companyMap[companyId].sales.push(sale);
                    });

                    const companyGroups = Object.values(companyMap).map(cg => {
                        const cgAmount = r2(cg.sales.reduce((s, x) => s + (Number(x.totalAmount) || 0), 0));
                        const cgVatable = r2(cgAmount / 1.12);
                        const cgVat = r2(cgAmount - cgVatable);
                        const cgEwt = r2(cgVatable * 0.01);
                        const cgDue = r2(cgAmount - cgEwt);

                        // Aggregate products for this company in this month
                        const productMap = new Map();
                        cg.sales.forEach(sale => {
                            (sale.items || []).forEach(item => {
                                const key = `${item.product?.id}_${item.variation?.id || 'no-var'}`;
                                if (productMap.has(key)) {
                                    const ex = productMap.get(key);
                                    ex.quantity += item.quantity;
                                    ex.amount += item.amount;
                                } else {
                                    productMap.set(key, {
                                        id: key,
                                        productName: item.product?.productName || '—',
                                        variationDisplay: item.variation?.combinationDisplay ||
                                            (item.variation?.variationType && item.variation?.variationValue
                                                ? `${item.variation.variationType}: ${item.variation.variationValue}`
                                                : null),
                                        sku: item.variation?.sku || item.product?.sku || '—',
                                        upc: item.variation?.upc || item.product?.upc || '—',
                                        quantity: item.quantity,
                                        unitPrice: item.unitPrice,
                                        amount: item.amount,
                                    });
                                }
                            });
                        });

                        return {
                            company: cg.company,
                            sales: cg.sales,
                            salesCount: cg.sales.length,
                            amount: cgAmount,
                            vatableSales: cgVatable,
                            vat: cgVat,
                            lesEwt: cgEwt,
                            due: cgDue,
                            aggregatedProducts: Array.from(productMap.values()).sort((a, b) => a.productName.localeCompare(b.productName)),
                        };
                    });

                    const moStoreCount = new Set(moSales.map(s => s.branch?.id).filter(Boolean)).size;

                    return {
                        month: Number(mo),
                        amount: moAmount,
                        vatableSales: moVatable,
                        vat: moVat,
                        lesEwt: moEwt,
                        due: moDue,
                        salesCount: moSales.length,
                        storeCount: moStoreCount,
                        sales: moSales,
                        companyGroups,
                    };
                });

                const grossTotal = r2(yrSales.reduce((s, x) => s + (Number(x.totalAmount) || 0), 0));
                const vatableTotal = r2(grossTotal / 1.12);
                const vatTotal = r2(grossTotal - vatableTotal);
                const ewtTotal = r2(vatableTotal * 0.01);
                const dueTotal = r2(grossTotal - ewtTotal);

                return { year: yr, sales: yrSales, grossTotal, vatableTotal, vatTotal, ewtTotal, dueTotal, products: monthRows };
            });

            setSalesReportData(rows);
            setSelectedReportMonths(Object.fromEntries(rows.map(r => [r.year, r.products[0]?.month ?? null])));
            setExpandedCompanyProducts({});
        } catch (e) {
            toast.error('Failed to generate sales report');
            console.error(e);
        } finally {
            setSalesReportLoading(false);
        }
    };

    const addProductFilter = (optionId) => {
        if (!optionId) return;
        const option = allProductOptions.find(o => o.id === optionId);
        if (!option) return;
        const alreadyAdded = reportProductFilters.some(pf =>
            pf.productId === option.parentProductId && (pf.variationId ?? '') === (option.variationId ?? '')
        );
        if (alreadyAdded) return;
        const label = option.subLabel && option.subLabel !== 'No variations'
            ? `${option.fullName} — ${option.subLabel}`
            : option.fullName;
        const newFilters = [...reportProductFilters, { productId: option.parentProductId, variationId: option.variationId ?? null, label }];
        setReportProductFilters(newFilters);
        setProductSearchValue('');
        generateSalesReport(reportCompanyIds, reportBranchIds, newFilters);
    };

    const removeProductFilter = (idx) => {
        const newFilters = reportProductFilters.filter((_, i) => i !== idx);
        setReportProductFilters(newFilters);
        generateSalesReport(reportCompanyIds, reportBranchIds, newFilters);
    };

    const exportReportToExcel = () => {
        if (!salesReportData) return;
        const rows = [];
        rows.push(['WISECART MERCHANTS CORP.']);
        rows.push(['Sales Report']);
        rows.push([`Company: ${companyLabel}`]);
        rows.push([`Branch: ${branchLabel}`]);
        rows.push([`Products: ${productLabel}`]);
        rows.push([`Generated: ${new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })}`]);
        rows.push([]);

        const totalGross = salesReportData.reduce((s, r) => s + r.vatableTotal, 0);
        const totalVat = salesReportData.reduce((s, r) => s + r.vatTotal, 0);
        const totalEwt = salesReportData.reduce((s, r) => s + r.ewtTotal, 0);
        const totalDue = salesReportData.reduce((s, r) => s + r.dueTotal, 0);

        rows.push(['SUMMARY']);
        rows.push(['Total Net of VAT:', `₱${totalGross.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`]);
        rows.push(['Total VAT:', `₱${totalVat.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`]);
        rows.push(['Total Less EWT:', `₱${totalEwt.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`]);
        rows.push(['Total Amount Due:', `₱${totalDue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`]);
        rows.push([]);
        rows.push(['#', 'Year', 'Month', 'Net of VAT', 'VAT/PT', 'Less: EWT', 'Total Due', 'Invoices']);

        let rowNum = 1;
        salesReportData.forEach(yr => {
            yr.products.forEach(p => {
                rows.push([
                    rowNum++, yr.year, monthsFull[p.month - 1],
                    `₱${p.vatableSales.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                    `₱${p.vat.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                    `₱${p.lesEwt.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                    `₱${p.due.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
                    p.salesCount
                ]);
                p.sales.forEach(sale => {
                    rows.push([`  └─ Sale #${sale.id}`, sale.branch?.branchName || '', sale.status, '', '', '', `₱${formatCurrency(sale.totalAmount)}`, '']);
                    (sale.items || []).forEach((item, idx) => {
                        rows.push([`     ${idx + 1}.`, item.product?.productName || '', item.variation?.combinationDisplay || 'No variation', item.quantity, `₱${formatCurrency(item.unitPrice)}`, `₱${formatCurrency(item.amount)}`, '', '']);
                    });
                    rows.push([]);
                });
            });
            rows.push([`YEAR ${yr.year} TOTAL`, '', '', `₱${yr.vatableTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, `₱${yr.vatTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, `₱${yr.ewtTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, `₱${yr.dueTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, yr.sales.length]);
            rows.push([]);
        });

        const csvContent = rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
        const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `sales_report_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Report downloaded!');
    };

    const flattenAllSales = () => {
        if (!salesReportData) return [];
        const all = [];
        salesReportData.forEach(yr => {
            (yr.sales || []).forEach(sale => all.push(sale));
        });
        return all;
    };

    const buildPrintMetaHTML = () => {
        const period = (salesReportFilter.startDate || salesReportFilter.endDate)
            ? `${salesReportFilter.startDate || 'Start'} — ${salesReportFilter.endDate || 'End'}`
            : 'All periods';
        const generated = new Date().toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' });

        return `
          <div class="print-header">
            <h1>WISECART MERCHANTS CORP.</h1>
            <h2>Sales Report</h2>
            <table class="print-meta-table">
              <tr><td><strong>Company:</strong> ${companyLabel}</td><td><strong>Branch:</strong> ${branchLabel}</td></tr>
              <tr><td><strong>Products:</strong> ${productLabel}</td><td><strong>Period:</strong> ${period}</td></tr>
              <tr><td colspan="2"><strong>Generated:</strong> ${generated}</td></tr>
            </table>
          </div>
        `;
    };

    const buildPrintHTMLByBranch = () => {
        if (!salesReportData) return '';

        // Flatten all sales across the currently loaded years/months, grouped by branch
        const branchMap = new Map();
        flattenAllSales().forEach(sale => {
            const bId = sale.branch?.id || 'unknown';
            if (!branchMap.has(bId)) {
                branchMap.set(bId, { branch: sale.branch, sales: [] });
            }
            branchMap.get(bId).sales.push(sale);
        });
        const branchGroups = Array.from(branchMap.values())
            .sort((a, b) => (a.branch?.branchName || '').localeCompare(b.branch?.branchName || ''));
        branchGroups.forEach(bg => {
            bg.sales.sort((a, b) => {
                if (a.year !== b.year) return a.year - b.year;
                return a.month - b.month;
            });
        });

        let html = buildPrintMetaHTML();

        if (branchGroups.length === 0) {
            html += `<p style="font-style:italic;color:#666;">No invoiced sales found for the selected filters.</p>`;
            return html;
        }
        let grandVatable = 0, grandVat = 0, grandEwt = 0, grandTotal = 0, grandDue = 0, grandInvoiceCount = 0;

        branchGroups.forEach(bg => {
            html += `<h3 class="print-branch-title">Branch: ${bg.branch?.branchName || 'Unknown'}</h3>`;

            bg.sales.forEach(sale => {
                const sVatable = (Number(sale.totalAmount) || 0) / 1.12;
                const sVat = sVatable * 0.12;
                const sEwt = sVatable * 0.01;
                const salePeriod = sale.month && sale.year ? `${monthsFull[sale.month - 1]} ${sale.year}` : '—';

                grandVatable += sVatable;
                grandVat += sVat;
                grandEwt += sEwt;
                grandTotal += Number(sale.totalAmount) || 0;
                grandDue += (Number(sale.totalAmount) || 0) - sEwt;
                grandInvoiceCount += 1;

                html += `
                  <table class="print-summary-table">
                    <thead>
                      <tr>
                        <th>Branch</th><th>Period</th><th>Encoded By</th><th>Status</th>
                        <th class="text-right">Vatable</th><th class="text-right">VAT</th>
                        <th class="text-right">EWT</th><th class="text-right">Total Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>${sale.branch?.branchName || ''}</td>
                        <td>${salePeriod}</td>
                        <td>${sale.createdBy || '—'}</td>
                        <td>${sale.status}</td>
                        <td class="text-right">₱${sVatable.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td class="text-right">₱${sVat.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td class="text-right">₱${sEwt.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td class="text-right">₱${formatCurrency(sale.totalAmount)}</td>
                      </tr>
                    </tbody>
                  </table>
                  <table class="print-items-table">
                    <thead>
                      <tr>
                        <th>#</th><th>Product</th><th>Variation</th><th>SKU</th><th>UPC</th>
                        <th class="text-right">Qty</th><th class="text-right">Unit Price</th><th class="text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${(sale.items || []).map((item, i) => `
                        <tr>
                          <td>${i + 1}</td>
                          <td>${item.product?.productName || '—'}</td>
                          <td>${item.variation ? (item.variation.combinationDisplay || `${item.variation.variationType}: ${item.variation.variationValue}`) : '—'}</td>
                          <td>${item.variation ? (item.variation.sku || '—') : (item.product?.sku || '—')}</td>
                          <td>${item.variation ? (item.variation.upc || '—') : (item.product?.upc || '—')}</td>
                          <td class="text-right">${(item.quantity || 0).toLocaleString()}</td>
                          <td class="text-right">₱${formatCurrency(item.unitPrice)}</td>
                          <td class="text-right">₱${formatCurrency(item.amount)}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td colspan="5"><strong>Sale Total</strong></td>
                        <td class="text-right"><strong>${(sale.items || []).reduce((s, i) => s + (i.quantity || 0), 0).toLocaleString()}</strong></td>
                        <td></td>
                        <td class="text-right"><strong>₱${formatCurrency(sale.totalAmount)}</strong></td>
                      </tr>
                    </tfoot>
                  </table>
                `;
            });
        });

        html += `
          <table class="print-summary-table" style="margin-top:10pt;">
            <thead>
              <tr>
                <th colspan="3" class="text-right">GRAND TOTAL (${grandInvoiceCount} invoice${grandInvoiceCount !== 1 ? 's' : ''})</th>
                <th class="text-right">Vatable</th><th class="text-right">VAT</th>
                <th class="text-right">EWT</th><th class="text-right">Total Amount</th><th class="text-right">Due</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td colspan="3"></td>
                <td class="text-right"><strong>₱${grandVatable.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                <td class="text-right"><strong>₱${grandVat.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                <td class="text-right"><strong>₱${grandEwt.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                <td class="text-right"><strong>₱${grandTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                <td class="text-right"><strong>₱${grandDue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
              </tr>
            </tbody>
          </table>
        `;
        return html;
    };

    const buildPrintHTMLByProducts = () => {
        if (!salesReportData) return '';

        let html = buildPrintMetaHTML();

        if (salesReportData.length === 0) {
            html += `<p style="font-style:italic;color:#666;">No invoiced sales found for the selected filters.</p>`;
            return html;
        }

        let rowNum = 1;
        let hasAnyRows = false;
        let grandVatable = 0, grandVat = 0, grandEwt = 0, grandTotal = 0, grandDue = 0, grandInvoiceCount = 0;

        salesReportData.forEach(yr => {
            (yr.products || []).forEach(monthRow => {
                (monthRow.companyGroups || [])
                    .slice()
                    .sort((a, b) => (a.company?.companyName || '').localeCompare(b.company?.companyName || ''))
                    .forEach(cg => {
                        hasAnyRows = true;
                        grandVatable += cg.vatableSales;
                        grandVat += cg.vat;
                        grandEwt += cg.lesEwt;
                        grandTotal += cg.amount;
                        grandDue += cg.due;
                        grandInvoiceCount += cg.salesCount;
                        const products = (cg.aggregatedProducts || [])
                            .slice()
                            .sort((a, b) => a.productName.localeCompare(b.productName));
                        const totalQty = products.reduce((s, p) => s + p.quantity, 0);

                        // Branches actually represented within this company's sales for this month
                        const branchNames = [...new Set(cg.sales.map(s => s.branch?.branchName).filter(Boolean))];
                        const branchCell = branchNames.length === 0
                            ? '—'
                            : branchNames.length === 1
                                ? branchNames[0]
                                : `${branchNames.length} branches`;

                        html += `
                          <table class="print-summary-table">
                            <thead>
                              <tr>
                                <th>#</th><th>Year</th><th>Month</th><th>Company</th><th>Branch</th>
                                <th class="text-right">Net of VAT</th><th class="text-right">VAT/PT</th>
                                <th class="text-right">Less: EWT</th><th class="text-right">Total Amount</th><th class="text-right">Due</th>
                                <th class="text-center">Invoices</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td>${rowNum++}</td>
                                <td>${yr.year}</td>
                                <td>${monthsFull[monthRow.month - 1]}</td>
                                <td>${cg.company?.companyName || 'Unknown'}</td>
                                <td>${branchCell}</td>
                                <td class="text-right">₱${cg.vatableSales.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td class="text-right">₱${cg.vat.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td class="text-right">₱${cg.lesEwt.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td class="text-right">₱${cg.amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td class="text-right">₱${cg.due.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                <td class="text-center">${cg.salesCount}</td>
                              </tr>
                            </tbody>
                          </table>
                          <table class="print-items-table">
                            <thead>
                              <tr>
                                <th>#</th><th>Product</th><th>Variation</th><th>SKU</th><th>UPC</th>
                                <th class="text-right">Qty</th><th class="text-right">Unit Price</th><th class="text-right">Amount</th>
                              </tr>
                            </thead>
                            <tbody>
                              ${products.map((p, i) => `
                                <tr>
                                  <td>${i + 1}</td>
                                  <td>${p.productName}</td>
                                  <td>${p.variationDisplay || '—'}</td>
                                  <td>${p.sku}</td>
                                  <td>${p.upc}</td>
                                  <td class="text-right">${p.quantity.toLocaleString()}</td>
                                  <td class="text-right">₱${formatCurrency(p.unitPrice)}</td>
                                  <td class="text-right">₱${formatCurrency(p.amount)}</td>
                                </tr>
                              `).join('')}
                            </tbody>
                            <tfoot>
                              <tr>
                                <td colspan="5"><strong>Company Total</strong></td>
                                <td class="text-right"><strong>${totalQty.toLocaleString()}</strong></td>
                                <td></td>
                                <td class="text-right"><strong>₱${cg.amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                              </tr>
                            </tfoot>
                              </table>
                        `;
                    });
            });
        });

        if (!hasAnyRows) {
            html += `<p style="font-style:italic;color:#666;">No invoiced sales found for the selected filters.</p>`;
        } else {
            html += `
              <table class="print-summary-table" style="margin-top:10pt;">
                <thead>
                  <tr>
                    <th colspan="5" class="text-right">GRAND TOTAL (${grandInvoiceCount} invoice${grandInvoiceCount !== 1 ? 's' : ''})</th>
                    <th class="text-right">Net of VAT</th><th class="text-right">VAT/PT</th>
                    <th class="text-right">Less: EWT</th><th class="text-right">Total Amount</th><th class="text-right">Due</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td colspan="5"></td>
                    <td class="text-right"><strong>₱${grandVatable.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                    <td class="text-right"><strong>₱${grandVat.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                    <td class="text-right"><strong>₱${grandEwt.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                    <td class="text-right"><strong>₱${grandTotal.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                    <td class="text-right"><strong>₱${grandDue.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong></td>
                    <td></td>
                  </tr>
                </tbody>
              </table>
            `;
        }
        return html;
    };

    const printSalesReportByBranch = () => {
        setShowPrintMenu(false);
        const html = buildPrintHTMLByBranch();
        if (!html) return;
        openPrintWindow(html);
    };

    const printSalesReportByProducts = () => {
        setShowPrintMenu(false);
        const html = buildPrintHTMLByProducts();
        if (!html) return;
        openPrintWindow(html);
    };

    const openPrintWindow = (html) => {
        const printWindow = window.open('', '_blank', 'width=1200,height=800');
        printWindow.document.write(`<!DOCTYPE html><html><head><title>Sales Report</title><style>
      * { font-family: Arial, sans-serif; box-sizing: border-box; }
      body { padding: 20px; margin: 0; color: #1a1a1a; }
      .print-header h1 { font-size: 16pt; margin: 0 0 2pt 0; }
      .print-header h2 { font-size: 12pt; margin: 0 0 8pt 0; font-weight: normal; color: #555; }
      .print-meta-table { width: 100%; margin-bottom: 16pt; font-size: 9pt; }
      .print-meta-table td { padding: 2pt 8pt 2pt 0; }
      .print-branch-title { font-size: 11pt; margin: 16pt 0 6pt 0; border-bottom: 1pt solid #333; padding-bottom: 3pt; }
      table { border-collapse: collapse; width: 100%; margin-bottom: 4pt; font-size: 8.5pt; }
      .print-summary-table { margin-bottom: 0; }
      .print-items-table { margin-bottom: 14pt; }
      th, td { border: 0.5pt solid #999; padding: 4pt 6pt; text-align: left; }
      th { background-color: #eee; font-weight: bold; }
      .text-right { text-align: right; }
      .text-center { text-align: center; }
      tfoot td { background-color: #f5f5f5; }
      @page { size: A4 landscape; margin: 12mm 8mm; }
    </style></head><body>
      ${html}
    </body></html>`);
        printWindow.document.close();
        setTimeout(() => { printWindow.print(); printWindow.close(); }, 500);
    };

    const companyOptions = companies.map(c => ({ id: c.id, name: c.companyName || c.name }));
    const branchOptions = filteredReportBranches.map(b => ({ id: b.id, name: b.branchName, code: b.branchCode }));

    // Product options with anything already selected filtered out, so the dropdown only offers new picks
    const availableProductOptions = allProductOptions.filter(o =>
        !reportProductFilters.some(pf =>
            pf.productId === o.parentProductId && (pf.variationId ?? null) === (o.variationId ?? null)
        )
    );

    // Report view
    return (
        <div className="min-h-full bg-white">
            {/* Top bar */}
            <div className="bg-white border-b border-gray-200 px-5 py-3 flex justify-between items-center shadow-sm">
                <div className="flex items-center gap-4">
                    <button onClick={onBack} className="flex items-center gap-2 text-gray-600 hover:text-gray-900 text-sm font-medium">
                        <ChevronLeft size={18} /> Back to Sales Management
                    </button>
                    <div>
                        <h1 className="text-lg font-bold text-gray-900">Sales Report</h1>
                        <p className="text-xs text-gray-500">
                            {salesReportFilter.startDate || salesReportFilter.endDate
                                ? `${salesReportFilter.startDate || 'All'} — ${salesReportFilter.endDate || 'All'}`
                                : 'All periods'
                            } {salesReportData ? `· ${salesReportData.reduce((s, r) => s + r.products.length, 0)} months` : ''}
                        </p>
                    </div>
                </div>
                <div className="flex gap-2">
                    {salesReportData && (
                        <>
                            <button onClick={exportReportToExcel} style={ui(user, 'sales_ui', 'rp_export') ? undefined : { display: 'none' }} className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded text-sm font-medium hover:bg-green-700">
                                <FileText size={16} /> Export CSV
                            </button>
                            <div className="relative">
                                <button onClick={() => setShowPrintMenu(p => !p)} style={ui(user, 'sales_ui', 'rp_print') ? undefined : { display: 'none' }} className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white rounded text-sm font-medium hover:bg-orange-700">
                                    <Printer size={16} /> Print
                                </button>
                                {showPrintMenu && (
                                    <>
                                        <div className="fixed inset-0 z-10" onClick={() => setShowPrintMenu(false)} />
                                        <div className="absolute right-0 mt-2 w-64 bg-white border border-gray-200 rounded shadow-lg z-20 overflow-hidden">
                                            <button
                                                onClick={printSalesReportByBranch}
                                                className="w-full text-left px-4 py-3 text-sm hover:bg-white transition border-b border-gray-100"
                                            >
                                                <div className="font-medium text-gray-900">Print by Branch</div>
                                                <div className="text-xs text-gray-500">Invoices grouped per branch</div>
                                            </button>
                                            <button
                                                onClick={printSalesReportByProducts}
                                                className="w-full text-left px-4 py-3 text-sm hover:bg-white transition"
                                            >
                                                <div className="font-medium text-gray-900">Print All Products</div>
                                                <div className="text-xs text-gray-500">Aggregated products per company</div>
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </>
                    )}
                    <button onClick={onBack} className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded">
                        <X size={20} />
                    </button>
                </div>
            </div>

            {/* Filter + Summary always visible */}
            <div className="px-3 pt-3">
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 mb-3">
                    <div className="grid gap-2 items-end" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))' }}>
                        {canSeeFilter(user, 'sales', 'company') && (
                            <div className="min-w-0 [&>div]:w-full [&>div]:min-w-0 [&>div]:max-w-full [&_button]:w-full [&_button]:min-w-0 [&_input]:w-full [&_input]:min-w-0">
                                <label className="block text-[10px] font-medium text-gray-600 mb-0.5">Company</label>
                                <MultiSelectDropdown
                                    options={companyOptions}
                                    selectedIds={reportCompanyIds}
                                    onChange={(ids) => {
                                        const validBranchIds = ids.length > 0
                                            ? branches.filter(b => ids.includes(b.companyId ?? b.company?.id)).map(b => b.id)
                                            : branches.map(b => b.id);
                                        const newBranchIds = reportBranchIds.filter(id => validBranchIds.includes(id));
                                        setReportCompanyIds(ids);
                                        setReportBranchIds(newBranchIds);
                                        generateSalesReport(ids, newBranchIds);
                                    }}
                                    placeholder="All Companies"
                                    searchPlaceholder="Search companies..."
                                />
                            </div>
                        )}
                        {canSeeFilter(user, 'sales', 'branch') && (
                            <div className="min-w-0 [&>div]:w-full [&>div]:min-w-0 [&>div]:max-w-full [&_button]:w-full [&_button]:min-w-0 [&_input]:w-full [&_input]:min-w-0">
                                <label className="block text-[10px] font-medium text-gray-600 mb-0.5">Branch</label>
                                <MultiSelectDropdown
                                    options={branchOptions}
                                    selectedIds={reportBranchIds}
                                    onChange={(ids) => {
                                        setReportBranchIds(ids);
                                        generateSalesReport(reportCompanyIds, ids);
                                    }}
                                    placeholder="All Branches"
                                    searchPlaceholder="Search name or code..."
                                />
                            </div>
                        )}
                        {canSeeFilter(user, 'sales', 'product') && (
                            <div className="min-w-0 [&>div]:w-full [&>div]:min-w-0 [&>div]:max-w-full [&_button]:w-full [&_button]:min-w-0 [&_input]:w-full [&_input]:min-w-0">
                                <label className="block text-[10px] font-medium text-gray-600 mb-0.5">Product</label>
                                <VariationSearchableDropdown
                                    options={availableProductOptions}
                                    value={productSearchValue}
                                    onChange={addProductFilter}
                                    placeholder="Product / UPC / SKU"
                                    hideLocationHint={true}
                                />
                            </div>
                        )}
                        {canSeeFilter(user, 'sales', 'date') && (
                            <>
                                <div className="min-w-0">
                                    <label className="block text-[10px] font-medium text-gray-600 mb-0.5">Start Date</label>
                                    <DateInput value={salesReportFilter.startDate}
                                        onChange={e => setSalesReportFilter(p => ({ ...p, startDate: e.target.value }))}
                                        className="h-8 w-full min-w-0 px-2 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500" />
                                </div>
                                <div className="min-w-0">
                                    <label className="block text-[10px] font-medium text-gray-600 mb-0.5">End Date</label>
                                    <DateInput value={salesReportFilter.endDate}
                                        onChange={e => { const snap = { value: e.target.value, validity: { badInput: e.target.validity.badInput } }; setSalesReportFilter(p => ({ ...p, endDate: snapEndInput(snap, p.endDate) })); }}
                                        className="h-8 w-full min-w-0 px-2 border border-gray-300 rounded text-xs focus:ring-1 focus:ring-orange-500" />
                                </div>
                            </>
                        )}
                        <button onClick={() => generateSalesReport(reportCompanyIds, reportBranchIds, reportProductFilters)} style={ui(user, 'sales_ui', 'rp_generate') ? undefined : { display: 'none' }} disabled={salesReportLoading}
                            className="h-8 w-full px-3 bg-orange-600 text-white rounded text-xs font-medium hover:bg-orange-700 disabled:opacity-50 transition whitespace-nowrap">
                            {salesReportLoading ? 'Generating...' : 'Generate Report'}
                        </button>
                    </div>

                    {reportProductFilters.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                            {reportProductFilters.map((pf, idx) => (
                                <span key={idx} className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 bg-orange-100 text-orange-800 rounded-full text-[11px] font-medium max-w-full">
                                    <span className="truncate">{pf.label}</span>
                                    <button
                                        type="button"
                                        onClick={() => removeProductFilter(idx)}
                                        className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-orange-200 hover:bg-red-200 hover:text-red-700 transition-colors flex-shrink-0"
                                    >
                                        <X size={9} strokeWidth={2.5} />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}

                    {salesReportData && (() => {
                        const tot = (k) => salesReportData.reduce((s, r) => s + r[k], 0);
                        const tiles = [
                            ['Years', salesReportData.length, 'text-gray-900'],
                            ['Months', salesReportData.reduce((s, r) => s + r.products.length, 0), 'text-gray-900'],
                            ['Total Sales (VAT incl.)', reportMoney(tot('grossTotal')), 'text-gray-900'],
                            ['Net of VAT', reportMoney(tot('vatableTotal')), 'text-orange-700'],
                            ['VAT/PT', reportMoney(tot('vatTotal')), 'text-orange-700'],
                            ['Less EWT', reportMoney(tot('ewtTotal')), 'text-red-600'],
                            ['Total Due', reportMoney(tot('dueTotal')), 'text-green-700'],
                        ];
                        return (
                            <div className="flex flex-wrap md:flex-nowrap md:overflow-x-auto justify-between gap-x-5 gap-y-1.5 mt-2 pt-2 border-t border-gray-100">
                                {tiles.map(([label, value, cls]) => (
                                    <div key={label} className="whitespace-nowrap">
                                        <div className="text-[10px] text-gray-500">{label}</div>
                                        <div className={`text-xs font-semibold ${cls}`}>{value}</div>
                                    </div>
                                ))}
                            </div>
                        );
                    })()}
                </div>
            </div>

            {/* Invoiced sales that are not in the Sales Journal */}
            {notInJournal.length > 0 && (() => {
                const sumOf = (list) => r2(list.reduce((s, x) => s + (Number(x.totalAmount) || 0), 0));
                const niTotal = sumOf(notInJournal);
                const varText = (v) => (v ? (v.combinationDisplay || (v.variationType && v.variationValue ? `${v.variationType}: ${v.variationValue}` : null)) : null);
                const aggProducts = (list) => {
                    const m = new Map();
                    list.forEach((s) => (s.items || []).forEach((it) => {
                        const k = `${it.product?.id}_${it.variation?.id || 'no-var'}`;
                        const ex = m.get(k);
                        if (ex) { ex.quantity += it.quantity || 0; ex.amount += Number(it.amount) || 0; }
                        else m.set(k, {
                            id: k,
                            productName: it.product?.productName || '—',
                            variationDisplay: varText(it.variation),
                            sku: it.variation?.sku || it.product?.sku || '—',
                            upc: it.variation?.upc || it.product?.upc || '—',
                            quantity: it.quantity || 0,
                            amount: Number(it.amount) || 0,
                        });
                    }));
                    return Array.from(m.values()).sort((x, y) => String(x.productName).localeCompare(String(y.productName)));
                };
                const years = {};
                notInJournal.forEach((s) => {
                    const y = s.year || 0;
                    const m = s.month || 0;
                    years[y] = years[y] || {};
                    years[y][m] = years[y][m] || [];
                    years[y][m].push(s);
                });
                const yearKeys = Object.keys(years).map(Number).sort((a, b) => a - b);
                return (
                    <div className="px-4 pb-4">
                        <div className="bg-white rounded-xl shadow-sm border border-amber-300 overflow-hidden">
                            <button type="button" onClick={() => setShowNotInJournal(p => !p)}
                                className="w-full flex items-center justify-between px-4 py-3 bg-amber-50 text-left">
                                <span className="text-sm font-semibold text-amber-900">
                                    Invoiced sales not in the Sales Journal ({notInJournal.length} sale{notInJournal.length !== 1 ? 's' : ''})
                                </span>
                                <span className="flex items-center gap-2 text-sm font-bold text-amber-900">
                                    {reportMoney(niTotal)} (VAT incl.)
                                    {showNotInJournal ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                </span>
                            </button>
                            {showNotInJournal && (
                                <div>
                                    {yearKeys.map((y) => {
                                        const monthMap = years[y];
                                        const monthKeys = Object.keys(monthMap).map(Number).sort((a, b) => a - b);
                                        const yList = Object.values(monthMap).flat();
                                        const yOpen = openNijYears[y] === true;
                                        return (
                                            <React.Fragment key={'nij-y-' + y}>
                                                <div className="flex items-center justify-between px-4 py-3 bg-gray-200 border-t border-gray-300 cursor-pointer hover:bg-gray-300"
                                                    onClick={() => setOpenNijYears(prev => ({ ...prev, [y]: !(prev[y] === true) }))}>
                                                    <span className="flex items-center gap-2 text-sm font-bold text-gray-900">
                                                        {yOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                                                        {y || 'No period'}
                                                        <span className="text-xs font-normal text-gray-600">({monthKeys.length} month{monthKeys.length !== 1 ? 's' : ''} · {yList.length} sale{yList.length !== 1 ? 's' : ''})</span>
                                                    </span>
                                                    <span className="text-sm font-bold text-gray-900">{reportMoney(sumOf(yList))}</span>
                                                </div>
                                                {yOpen && monthKeys.map((m) => {
                                                    const mKey = 'nij-m-' + y + '-' + m;
                                                    const mList = monthMap[m];
                                                    const mOpen = openNijMonths[mKey] === true;
                                                    const byCo = {};
                                                    mList.forEach((s) => {
                                                        const co = s.company?.companyName || 'Unknown company';
                                                        byCo[co] = byCo[co] || [];
                                                        byCo[co].push(s);
                                                    });
                                                    return (
                                                        <React.Fragment key={mKey}>
                                                            <div className="flex items-center justify-between pl-10 pr-4 py-2.5 bg-white border-t border-gray-200 cursor-pointer hover:bg-gray-50"
                                                                onClick={() => setOpenNijMonths(prev => ({ ...prev, [mKey]: !(prev[mKey] === true) }))}>
                                                                <span className="flex items-center gap-2 text-sm font-medium text-gray-800">
                                                                    {mOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                                                    {m ? monthsFull[m - 1] : 'No period'}
                                                                    <span className="text-xs font-normal text-gray-500">({mList.length} sale{mList.length !== 1 ? 's' : ''})</span>
                                                                </span>
                                                                <span className="text-sm font-semibold text-gray-900">{reportMoney(sumOf(mList))}</span>
                                                            </div>
                                                            {mOpen && (
                                                                <div className="mx-4 my-2 space-y-3">
                                                                    {Object.keys(byCo).sort().map((co) => {
                                                                        const coList = byCo[co].slice().sort((p, q) =>
                                                                            String(p.branch?.branchName || '').localeCompare(String(q.branch?.branchName || '')) || (p.id - q.id));
                                                                        const coTotal = sumOf(coList);
                                                                        const coVatable = r2(coTotal / 1.12);
                                                                        const pKey = 'nij-p-' + mKey + '-' + co;
                                                                        const pOpen = openNijProducts[pKey] === true;
                                                                        const prods = pOpen ? aggProducts(coList) : [];
                                                                        return (
                                                                            <div key={co} className="rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                                                                                <div className="flex items-center justify-between px-4 py-2.5 bg-gray-100 border-b border-gray-200">
                                                                                    <span className="text-sm font-bold text-gray-800">{co} <span className="text-xs font-normal text-gray-500">({coList.length} sale{coList.length !== 1 ? 's' : ''})</span></span>
                                                                                    <div className="flex items-center gap-4">
                                                                                        <div className="flex items-center gap-3 text-xs text-gray-600">
                                                                                            <span>Vatable: {reportMoney(coVatable)}</span>
                                                                                            <span className="font-bold text-gray-800">Total: {reportMoney(coTotal)}</span>
                                                                                        </div>
                                                                                        <button type="button"
                                                                                            onClick={() => setOpenNijProducts(prev => ({ ...prev, [pKey]: !(prev[pKey] === true) }))}
                                                                                            className={`flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium transition-all ${pOpen ? 'bg-purple-700 border-purple-700 text-white' : 'bg-white border-purple-300 text-purple-700 hover:bg-purple-50'}`}>
                                                                                            <Package size={13} />
                                                                                            <span className="hidden sm:inline">{pOpen ? 'Hide Products' : 'All Products'}</span>
                                                                                        </button>
                                                                                    </div>
                                                                                </div>
                                                                                {pOpen && (
                                                                                    <div className="border-b border-purple-200 bg-purple-50">
                                                                                        <div className="px-4 py-2 bg-purple-100 border-b border-purple-200 flex items-center justify-between">
                                                                                            <span className="text-xs font-bold text-purple-800 uppercase tracking-wide flex items-center gap-1"><Package size={12} /> All Products — {co}</span>
                                                                                            <span className="text-xs text-purple-600">{prods.length} products · {prods.reduce((s, p) => s + p.quantity, 0).toLocaleString()} units · {reportMoney(prods.reduce((s, p) => s + p.amount, 0))}</span>
                                                                                        </div>
                                                                                        <table className="w-full text-xs">
                                                                                            <thead className="bg-purple-200">
                                                                                                <tr>
                                                                                                    <th className="px-4 py-2 text-left font-semibold text-purple-900">#</th>
                                                                                                    <th className="px-4 py-2 text-left font-semibold text-purple-900">Product</th>
                                                                                                    <th className="px-4 py-2 text-left font-semibold text-purple-900">Variation</th>
                                                                                                    <th className="px-4 py-2 text-left font-semibold text-purple-900">SKU</th>
                                                                                                    <th className="px-4 py-2 text-left font-semibold text-purple-900">UPC</th>
                                                                                                    <th className="px-4 py-2 text-right font-semibold text-purple-900">Qty</th>
                                                                                                    <th className="px-4 py-2 text-right font-semibold text-purple-900">Unit Price</th>
                                                                                                    <th className="px-4 py-2 text-right font-semibold text-purple-900">Amount</th>
                                                                                                </tr>
                                                                                            </thead>
                                                                                            <tbody className="divide-y divide-purple-100 bg-white">
                                                                                                {prods.map((p, pi) => (
                                                                                                    <tr key={p.id} className="hover:bg-purple-50">
                                                                                                        <td className="px-4 py-2 text-gray-400">{pi + 1}</td>
                                                                                                        <td className="px-4 py-2 font-medium text-gray-900">{p.productName}</td>
                                                                                                        <td className="px-4 py-2">{p.variationDisplay ? <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-orange-100 text-orange-800">{p.variationDisplay}</span> : <span className="text-gray-400 italic">None</span>}</td>
                                                                                                        <td className="px-4 py-2 text-gray-500">{p.sku}</td>
                                                                                                        <td className="px-4 py-2 text-gray-500">{p.upc}</td>
                                                                                                        <td className="px-4 py-2 text-right font-semibold text-gray-900">{p.quantity.toLocaleString()}</td>
                                                                                                        <td className="px-4 py-2 text-right text-gray-700">₱{formatCurrency(p.quantity ? p.amount / p.quantity : 0)}</td>
                                                                                                        <td className="px-4 py-2 text-right font-bold text-orange-700">₱{formatCurrency(p.amount)}</td>
                                                                                                    </tr>
                                                                                                ))}
                                                                                            </tbody>
                                                                                        </table>
                                                                                    </div>
                                                                                )}
                                                                                <table className="w-full text-xs">
                                                                                    <thead className="bg-gray-700 text-white">
                                                                                        <tr>
                                                                                            <th className="px-4 py-2 text-left font-semibold">Branch</th>
                                                                                            <th className="px-4 py-2 text-left font-semibold">Encoded By</th>
                                                                                            <th className="px-4 py-2 text-center font-semibold">Status</th>
                                                                                            <th className="px-4 py-2 text-right font-semibold">Vatable</th>
                                                                                            <th className="px-4 py-2 text-right font-semibold">VAT</th>
                                                                                            <th className="px-4 py-2 text-right font-semibold">EWT</th>
                                                                                            <th className="px-4 py-2 text-right font-semibold">Total Amount</th>
                                                                                        </tr>
                                                                                    </thead>
                                                                                    <tbody className="divide-y divide-gray-100 bg-white">
                                                                                        {coList.map((s) => {
                                                                                            const tot = Number(s.totalAmount) || 0;
                                                                                            const sVatable = r2(tot / 1.12);
                                                                                            const sVat = r2(tot - sVatable);
                                                                                            const sEwt = r2(sVatable * 0.01);
                                                                                            const sKey = 'nij-s-' + s.id;
                                                                                            const sOpen = openNijSales[sKey] === true;
                                                                                            return (
                                                                                                <React.Fragment key={s.id}>
                                                                                                    <tr className="hover:bg-gray-50 transition">
                                                                                                        <td className="px-4 py-2">
                                                                                                            <div className="font-medium text-gray-900">{s.branch?.branchName}</div>
                                                                                                            <div className="text-[10px] text-gray-400">{s.branch?.branchCode}</div>
                                                                                                        </td>
                                                                                                        <td className="px-4 py-2 text-gray-600">{s.createdBy || '—'}</td>
                                                                                                        <td className="px-4 py-2 text-center">
                                                                                                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-700 border border-gray-200">{s.status}</span>
                                                                                                        </td>
                                                                                                        <td className="px-4 py-2 text-right text-gray-800 font-medium">{reportMoney(sVatable)}</td>
                                                                                                        <td className="px-4 py-2 text-right text-gray-700">{reportMoney(sVat)}</td>
                                                                                                        <td className="px-4 py-2 text-right text-gray-700">{reportMoney(sEwt)}</td>
                                                                                                        <td className="px-4 py-2 text-right font-bold text-gray-900">
                                                                                                            <div className="flex items-center justify-end gap-2">
                                                                                                                {reportMoney(tot)}
                                                                                                                <button type="button"
                                                                                                                    onClick={() => setOpenNijSales(prev => ({ ...prev, [sKey]: !(prev[sKey] === true) }))}
                                                                                                                    className={`flex items-center justify-center w-5 h-5 rounded-full border transition-all duration-200 ${sOpen ? 'bg-gray-800 border-gray-800 text-white' : 'bg-white border-gray-300 text-gray-500 hover:border-gray-500'}`}
                                                                                                                    title={sOpen ? 'Hide items' : 'Show items'}>
                                                                                                                    {sOpen ? <ChevronUp size={11} strokeWidth={2.5} /> : <ChevronDown size={11} strokeWidth={2.5} />}
                                                                                                                </button>
                                                                                                            </div>
                                                                                                        </td>
                                                                                                    </tr>
                                                                                                    {sOpen && (
                                                                                                        <tr>
                                                                                                            <td colSpan={7} className="p-0 bg-white">
                                                                                                                <div className="mx-6 my-2 rounded border border-gray-200 overflow-hidden">
                                                                                                                    <table className="w-full text-xs">
                                                                                                                        <thead className="bg-gray-100 border-b border-gray-200">
                                                                                                                            <tr>
                                                                                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600">#</th>
                                                                                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600">Product</th>
                                                                                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600">Variation</th>
                                                                                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600">SKU</th>
                                                                                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600">UPC</th>
                                                                                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600">Qty</th>
                                                                                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600">Unit Price</th>
                                                                                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600">Amount</th>
                                                                                                                            </tr>
                                                                                                                        </thead>
                                                                                                                        <tbody className="divide-y divide-gray-100 bg-white">
                                                                                                                            {(s.items || []).map((item, ii) => (
                                                                                                                                <tr key={item.id || ii} className="hover:bg-white">
                                                                                                                                    <td className="px-3 py-2 text-gray-400">{ii + 1}</td>
                                                                                                                                    <td className="px-3 py-2 font-medium text-gray-900">{item.product?.productName || '—'}</td>
                                                                                                                                    <td className="px-3 py-2 text-gray-600">{varText(item.variation) || <span className="text-gray-400 italic">None</span>}</td>
                                                                                                                                    <td className="px-3 py-2 text-gray-500">{item.variation ? (item.variation.sku || '—') : (item.product?.sku || '—')}</td>
                                                                                                                                    <td className="px-3 py-2 text-gray-500">{item.variation ? (item.variation.upc || '—') : (item.product?.upc || '—')}</td>
                                                                                                                                    <td className="px-3 py-2 text-right text-gray-800 font-medium">{(item.quantity || 0).toLocaleString()}</td>
                                                                                                                                    <td className="px-3 py-2 text-right text-gray-700">₱{formatCurrency(item.unitPrice)}</td>
                                                                                                                                    <td className="px-3 py-2 text-right font-semibold text-gray-900">₱{formatCurrency(item.amount)}</td>
                                                                                                                                </tr>
                                                                                                                            ))}
                                                                                                                        </tbody>
                                                                                                                        <tfoot className="bg-white border-t border-gray-200">
                                                                                                                            <tr>
                                                                                                                                <td colSpan={5} className="px-3 py-2 text-xs font-bold text-gray-600">Sale Total</td>
                                                                                                                                <td className="px-3 py-2 text-right text-xs font-bold">{(s.items || []).reduce((sum, i) => sum + (i.quantity || 0), 0).toLocaleString()}</td>
                                                                                                                                <td></td>
                                                                                                                                <td className="px-3 py-2 text-right text-xs font-bold">₱{formatCurrency(tot)}</td>
                                                                                                                            </tr>
                                                                                                                        </tfoot>
                                                                                                                    </table>
                                                                                                                </div>
                                                                                                            </td>
                                                                                                        </tr>
                                                                                                    )}
                                                                                                </React.Fragment>
                                                                                            );
                                                                                        })}
                                                                                    </tbody>
                                                                                </table>
                                                                            </div>
                                                                        );
                                                                    })}
                                                                </div>
                                                            )}
                                                        </React.Fragment>
                                                    );
                                                })}
                                            </React.Fragment>
                                        );
                                    })}
                                    <p className="px-4 py-3 text-xs text-gray-500 border-t border-gray-200">To put these in the journal, use Generate Invoice / COS with the company, branch and period shown here.</p>
                                </div>
                            )}
                        </div>
                    </div>
                );
            })()}

            {/* Journal coverage by month */}
            {coverage && coverage.rows.length > 0 && (
                <div className="px-4 pb-4">
                    <div className="bg-white rounded-xl shadow-sm border border-red-300 overflow-hidden">
                        <button type="button" onClick={() => setShowCoverage(p => !p)}
                            className="w-full flex items-center justify-between px-4 py-3 bg-red-50 text-left">
                            <span className="text-sm font-semibold text-red-900">
                                Sales Journal coverage by month ({coverage.gapRows} month{coverage.gapRows !== 1 ? 's' : ''} not fully in the journal)
                            </span>
                            <span className="flex items-center gap-2 text-sm font-bold text-red-900">
                                {reportMoney(coverage.totalGap)} not in journal (VAT incl.)
                                {showCoverage ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                            </span>
                        </button>
                        {showCoverage && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead className="bg-gray-700 text-white">
                                        <tr>
                                            <th className="px-4 py-2 text-left font-semibold">Month</th>
                                            <th className="px-4 py-2 text-left font-semibold">Company</th>
                                            <th className="px-4 py-2 text-right font-semibold">Sales</th>
                                            <th className="px-4 py-2 text-right font-semibold">Sales total</th>
                                            <th className="px-4 py-2 text-right font-semibold">In journal</th>
                                            <th className="px-4 py-2 text-right font-semibold">Not in journal</th>
                                            <th className="px-4 py-2 text-right font-semibold">Journal only</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {coverage.rows.map((r) => {
                                            const k = `${r.cid}|${r.year}|${r.month}`;
                                            const open = openCov[k] === true;
                                            const hasGap = r.gap > 0.004;
                                            return (
                                                <React.Fragment key={k}>
                                                    <tr className={`border-t border-gray-200 ${hasGap ? 'bg-red-50' : 'bg-white'} ${r.products.length ? 'cursor-pointer hover:bg-gray-50' : ''}`}
                                                        onClick={() => { if (r.products.length) setOpenCov(prev => ({ ...prev, [k]: !(prev[k] === true) })); }}>
                                                        <td className="px-4 py-2 font-medium text-gray-800">
                                                            <span className="inline-flex items-center gap-1">
                                                                {r.products.length > 0 && (open ? <ChevronUp size={12} /> : <ChevronDown size={12} />)}
                                                                {r.month ? monthsFull[r.month - 1] : '—'} {r.year}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-2 text-gray-700">{r.company}</td>
                                                        <td className="px-4 py-2 text-right text-gray-700">{r.salesCount}</td>
                                                        <td className="px-4 py-2 text-right text-gray-800">{reportMoney(r.sold)}</td>
                                                        <td className="px-4 py-2 text-right text-gray-800">{reportMoney(r.covered)}</td>
                                                        <td className={`px-4 py-2 text-right font-semibold ${hasGap ? 'text-red-700' : 'text-gray-400'}`}>{hasGap ? reportMoney(r.gap) : '—'}</td>
                                                        <td className={`px-4 py-2 text-right ${r.extra > 0.004 ? 'text-amber-700 font-semibold' : 'text-gray-400'}`}>
    {(r.extraLines.length > 0 || r.adjLines.length > 0) ? (
        <button type="button" className="underline decoration-dotted underline-offset-2" title="Show how this amount is calculated"
            onClick={(e) => { e.stopPropagation(); setOpenJo(prev => ({ ...prev, [k]: !(prev[k] === true) })); }}>
            {r.extra > 0.004 ? reportMoney(r.extra) : '\u2014'}
        </button>
    ) : (r.extra > 0.004 ? reportMoney(r.extra) : '\u2014')}
</td>
                                                    </tr>
                                                    {openJo[k] === true && (
    <tr>
        <td colSpan={7} className="p-0 bg-white">
            <div className="mx-6 my-2 rounded border border-amber-200 overflow-hidden">
                <table className="w-full text-xs">
                    <thead className="bg-amber-100 border-b border-amber-200">
                        <tr>
                            <th className="px-3 py-2 text-left font-semibold text-gray-700">Invoice</th>
                            <th className="px-3 py-2 text-left font-semibold text-gray-700">Product</th>
                            <th className="px-3 py-2 text-left font-semibold text-gray-700">Variation</th>
                            <th className="px-3 py-2 text-right font-semibold text-gray-700">Extra qty</th>
                            <th className="px-3 py-2 text-right font-semibold text-gray-700">Amount</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-100 bg-white">
                        {r.extraLines.slice().sort((x, y) => y.amt - x.amt).map((l, i) => (
                            <tr key={'x' + i}>
                                <td className="px-3 py-2 font-mono">{l.inv}</td>
                                <td className="px-3 py-2 text-gray-900">{l.name}</td>
                                <td className="px-3 py-2 text-gray-600">{l.variation || ''}</td>
                                <td className="px-3 py-2 text-right">{Number(l.qty).toLocaleString()}</td>
                                <td className="px-3 py-2 text-right">{reportMoney(l.amt)}</td>
                            </tr>
                        ))}
                        <tr className="bg-gray-50 font-semibold">
                            <td className="px-3 py-2" colSpan={3}>Extra units not matched to a sale</td>
                            <td className="px-3 py-2 text-right">{r.extraLines.reduce((s, l) => s + l.qty, 0).toLocaleString()}</td>
                            <td className="px-3 py-2 text-right">{reportMoney(r.extraLines.reduce((s, l) => s + l.amt, 0))}</td>
                        </tr>
                        {r.adjLines.map((l, i) => (
                            <tr key={'a' + i}>
                                <td className="px-3 py-2 font-mono">{l.inv}</td>
                                <td className="px-3 py-2 text-gray-900" colSpan={3}>Adjustment: {l.name}</td>
                                <td className="px-3 py-2 text-right text-red-600">{reportMoney(l.amt)}</td>
                            </tr>
                        ))}
                        <tr className="bg-amber-50 font-bold">
                            <td className="px-3 py-2" colSpan={4}>Journal only (extra units plus adjustments, never below zero)</td>
                            <td className="px-3 py-2 text-right">{reportMoney(r.extra)}</td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </td>
    </tr>
)}
{open && (
                                                        <tr>
                                                            <td colSpan={7} className="p-0 bg-white">
                                                                <div className="mx-6 my-2 rounded border border-gray-200 overflow-hidden">
                                                                    <table className="w-full text-xs">
                                                                        <thead className="bg-gray-100 border-b border-gray-200">
                                                                            <tr>
                                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600">Product</th>
                                                                                <th className="px-3 py-2 text-left font-semibold text-gray-600">Variation</th>
                                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600">Sold qty</th>
                                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600">In journal qty</th>
                                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600">Missing qty</th>
                                                                                <th className="px-3 py-2 text-right font-semibold text-gray-600">Missing amount</th>
                                                                            </tr>
                                                                        </thead>
                                                                        <tbody className="divide-y divide-gray-100">
                                                                            {r.products.map((p, i) => (
                                                                                <tr key={i}>
                                                                                    <td className="px-3 py-2 font-medium text-gray-900">{p.name}</td>
                                                                                    <td className="px-3 py-2 text-gray-600">{p.variation || <span className="text-gray-400 italic">None</span>}</td>
                                                                                    <td className="px-3 py-2 text-right">{p.qty.toLocaleString()}</td>
                                                                                    <td className="px-3 py-2 text-right">{p.covQty.toLocaleString()}</td>
                                                                                    <td className="px-3 py-2 text-right font-semibold text-red-700">{p.missQ.toLocaleString()}</td>
                                                                                    <td className="px-3 py-2 text-right font-semibold text-red-700">{reportMoney(p.missA)}</td>
                                                                                </tr>
                                                                            ))}
                                                                        </tbody>
                                                                    </table>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    )}
                                                </React.Fragment>
                                            );
                                        })}
                                    </tbody>
                                </table>
                                <p className="px-4 py-3 text-xs text-gray-500 border-t border-gray-200">
                                    Compares sold quantity per product and month with the quantity on journal invoices of the same company. Amounts are VAT inclusive. "Journal only" is invoiced quantity with no matching sale that month (renamed product, edited invoice or duplicate). It is hidden when a branch or product filter is on.
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Main table */}
            {salesReportData && (
                <div className="px-4 pb-4" id="sales-report-print-content">
                    {salesReportData.length === 0 ? (
                        <div className="text-center py-20 text-gray-400 italic">No sales data found for the selected filters.</div>
                    ) : (
                        <table className="w-full text-sm border-collapse bg-white rounded-b-xl shadow-sm overflow-hidden border border-gray-200">
                            <thead className="bg-gray-100">
                                <tr>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-600 uppercase w-10">#</th>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-600 uppercase">Year</th>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-600 uppercase">Month</th>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-600 uppercase">Company</th>
                                    <th className="px-4 py-3 text-left text-[11px] font-semibold text-gray-600 uppercase">Branch</th>
                                    <th className="px-4 py-3 text-right text-[11px] font-semibold text-gray-600 uppercase">Net of VAT</th>
                                    <th className="px-4 py-3 text-right text-[11px] font-semibold text-gray-600 uppercase">VAT/PT</th>
                                    <th className="px-4 py-3 text-right text-[11px] font-semibold text-gray-600 uppercase">Less: EWT</th>
                                    <th className="px-4 py-3 text-right text-[11px] font-semibold text-gray-600 uppercase">Due</th>
                                    <th className="px-4 py-3 text-center text-[11px] font-semibold text-gray-600 uppercase w-20">Invoices</th>
                                </tr>
                            </thead>
                            <tbody>
                                {reportDisplayRows.map((row, idx) => {
                                    const activeMonth = row.products[0]?.month ?? null;
                                    const activeProd = row.products.find(p => p.month === activeMonth);
                                    const monthKey = `${row.year}_${activeMonth}`;
                                    const isInvoicesExpanded = expandedReportMonths[monthKey] && !row.hideMonth;

                                    return (
                                        <React.Fragment key={`report-row-${row.year}-${row.products[0]?.month}`}>
                                            {row.firstOfYear && (
                                                <tr className="bg-gray-200 border-b border-gray-300 cursor-pointer hover:bg-gray-300"
                                                    onClick={() => setOpenReportYears(prev => ({ ...prev, [row.year]: !isReportYearOpen(row.year) }))}>
                                                    <td className="px-4 py-3 text-center text-gray-700">{isReportYearOpen(row.year) ? <ChevronUp size={16} /> : <ChevronDown size={16} />}</td>
                                                    <td className="px-4 py-3 text-sm font-bold text-gray-900">{row.year}</td>
                                                    <td className="px-4 py-3 text-sm text-gray-700">All {row.monthCount} month{row.monthCount !== 1 ? 's' : ''}</td>
                                                    <td className="px-4 py-3 text-sm text-gray-700">{companyLabel}</td>
                                                    <td className="px-4 py-3 text-sm text-gray-700">{branchLabel}</td>
                                                    <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">{reportMoney(row.vatableTotal)}</td>
                                                    <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">{reportMoney(row.vatTotal)}</td>
                                                    <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">{reportMoney(row.ewtTotal)}</td>
                                                    <td className="px-4 py-3 text-right text-sm font-bold text-gray-900">{reportMoney(row.dueTotal)}</td>
                                                    <td className="px-4 py-3"></td>
                                                </tr>
                                            )}
                                            <tr className="border-b border-gray-200 hover:bg-white transition" style={row.hideMonth ? { display: 'none' } : undefined}>
                                                <td className="px-4 py-3 text-center text-xs text-gray-400 font-medium"></td>
                                                <td className="px-4 py-3 pl-8 text-xs text-gray-400">{row.year}</td>
                                                <td className="px-4 py-3">
                                                    <span className="text-sm font-medium text-gray-800">{monthsFull[row.products[0].month - 1]}</span>
                                                </td>
                                                <td className="px-4 py-3 text-sm text-gray-700">{companyLabel}</td>
                                                <td className="px-4 py-3 text-sm text-gray-700">{branchLabel}</td>
                                                <td className="px-4 py-3 text-right text-sm text-gray-800">
                                                    {activeProd ? `₱${activeProd.vatableSales.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                                                </td>
                                                <td className="px-4 py-3 text-right text-sm text-gray-800">
                                                    {activeProd ? `₱${activeProd.vat.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                                                </td>
                                                <td className="px-4 py-3 text-right text-sm text-gray-800">
                                                    {activeProd ? `₱${activeProd.lesEwt.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                                                </td>
                                                <td className="px-4 py-3 text-right text-sm font-semibold text-gray-900">
                                                    {activeProd ? `₱${activeProd.due.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : '—'}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    {activeProd && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setExpandedReportMonths(prev => ({ ...prev, [monthKey]: !prev[monthKey] }))}
                                                            className={`flex items-center justify-center w-6 h-6 rounded-full border transition-all duration-200 mx-auto ${isInvoicesExpanded ? 'bg-gray-800 border-gray-800 text-white' : 'bg-white border-gray-300 text-gray-500 hover:border-gray-500'}`}
                                                            title={isInvoicesExpanded ? 'Hide invoices' : 'Show invoices'}
                                                        >
                                                            {isInvoicesExpanded ? <ChevronUp size={13} strokeWidth={2.5} /> : <ChevronDown size={13} strokeWidth={2.5} />}
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>

                                            {isInvoicesExpanded && activeProd && (
                                                <tr>
                                                    <td colSpan={10} className="p-0 bg-white">
                                                        <div className="mx-4 my-2 space-y-3">
                                                            {(activeProd.companyGroups || []).map((cg, cgIdx) => {
                                                                const cgKey = `${monthKey}_company_${cg.company?.id}`;
                                                                const isCgExpanded = expandedReportMonths[cgKey] ?? true;
                                                                // NEW key for inline product expansion
                                                                const productsKey = `products_${monthKey}_${cg.company?.id}`;
                                                                const isProductsExpanded = expandedCompanyProducts[productsKey];

                                                                return (
                                                                    <div key={cgIdx} className="rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                                                                        {/* Company header */}
                                                                        <div className="flex items-center justify-between px-4 py-2.5 bg-gray-100 border-b border-gray-200">
                                                                            <div className="flex items-center gap-2">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => setExpandedReportMonths(prev => ({ ...prev, [cgKey]: !isCgExpanded }))}
                                                                                    className={`flex items-center justify-center w-5 h-5 rounded-full border transition-all duration-200 ${isCgExpanded ? 'bg-gray-700 border-gray-700 text-white' : 'bg-white border-gray-400 text-gray-500'}`}
                                                                                >
                                                                                    {isCgExpanded ? <ChevronUp size={11} strokeWidth={2.5} /> : <ChevronDown size={11} strokeWidth={2.5} />}
                                                                                </button>
                                                                                <span className="text-sm font-bold text-gray-800">{cg.company?.companyName || 'Unknown Company'}</span>
                                                                                <span className="text-xs text-gray-500">({cg.salesCount} invoice{cg.salesCount !== 1 ? 's' : ''})</span>
                                                                            </div>
                                                                            <div className="flex items-center gap-4">
                                                                                <div className="flex items-center gap-3 text-xs text-gray-600">
                                                                                    <span>Vatable: ₱{cg.vatableSales.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                                                    <span className="font-bold text-gray-800">Total: ₱{cg.amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                                                                </div>
                                                                                {/* NEW: inline products toggle icon */}
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() => setExpandedCompanyProducts(prev => ({ ...prev, [productsKey]: !prev[productsKey] }))}
                                                                                    className={`flex items-center gap-1 px-2 py-1 rounded border text-xs font-medium transition-all ${isProductsExpanded ? 'bg-purple-700 border-purple-700 text-white' : 'bg-white border-purple-300 text-purple-700 hover:bg-purple-50'}`}
                                                                                    title={isProductsExpanded ? 'Hide all products' : 'View all products'}
                                                                                >
                                                                                    <Package size={13} />
                                                                                    <span className="hidden sm:inline">{isProductsExpanded ? 'Hide Products' : 'All Products'}</span>
                                                                                </button>
                                                                            </div>
                                                                        </div>

                                                                        {/* NEW: Inline aggregated products panel */}
                                                                        {isProductsExpanded && (
                                                                            <div className="border-b border-purple-200 bg-purple-50">
                                                                                <div className="px-4 py-2 bg-purple-100 border-b border-purple-200 flex items-center justify-between">
                                                                                    <span className="text-xs font-bold text-purple-800 uppercase tracking-wide flex items-center gap-1">
                                                                                        <Package size={12} /> All Products — {cg.company?.companyName}
                                                                                    </span>
                                                                                    <span className="text-xs text-purple-600">
                                                                                        {cg.aggregatedProducts.length} products · {cg.aggregatedProducts.reduce((s, p) => s + p.quantity, 0).toLocaleString()} units · ₱{cg.aggregatedProducts.reduce((s, p) => s + p.amount, 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                                                                    </span>
                                                                                </div>
                                                                                <table className="w-full text-xs">
                                                                                    <thead className="bg-purple-200">
                                                                                        <tr>
                                                                                            <th className="px-4 py-2 text-left font-semibold text-purple-900">#</th>
                                                                                            <th className="px-4 py-2 text-left font-semibold text-purple-900">Product</th>
                                                                                            <th className="px-4 py-2 text-left font-semibold text-purple-900">Variation</th>
                                                                                            <th className="px-4 py-2 text-left font-semibold text-purple-900">SKU</th>
                                                                                            <th className="px-4 py-2 text-left font-semibold text-purple-900">UPC</th>
                                                                                            <th className="px-4 py-2 text-right font-semibold text-purple-900">Qty</th>
                                                                                            <th className="px-4 py-2 text-right font-semibold text-purple-900">Unit Price</th>
                                                                                            <th className="px-4 py-2 text-right font-semibold text-purple-900">Amount</th>
                                                                                        </tr>
                                                                                    </thead>
                                                                                    <tbody className="divide-y divide-purple-100 bg-white">
                                                                                        {cg.aggregatedProducts.map((product, pi) => (
                                                                                            <tr key={product.id} className="hover:bg-purple-50">
                                                                                                <td className="px-4 py-2 text-gray-400">{pi + 1}</td>
                                                                                                <td className="px-4 py-2 font-medium text-gray-900">{product.productName}</td>
                                                                                                <td className="px-4 py-2">
                                                                                                    {product.variationDisplay
                                                                                                        ? <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-orange-100 text-orange-800">{product.variationDisplay}</span>
                                                                                                        : <span className="text-gray-400 italic">None</span>
                                                                                                    }
                                                                                                </td>
                                                                                                <td className="px-4 py-2 text-gray-500">{product.sku}</td>
                                                                                                <td className="px-4 py-2 text-gray-500">{product.upc}</td>
                                                                                                <td className="px-4 py-2 text-right font-semibold text-gray-900">{product.quantity.toLocaleString()}</td>
                                                                                                <td className="px-4 py-2 text-right text-gray-700">₱{formatCurrency(product.unitPrice)}</td>
                                                                                                <td className="px-4 py-2 text-right font-bold text-orange-700">₱{formatCurrency(product.amount)}</td>
                                                                                            </tr>
                                                                                        ))}
                                                                                    </tbody>
                                                                                    <tfoot className="bg-purple-100 border-t border-purple-200">
                                                                                        <tr>
                                                                                            <td colSpan={5} className="px-4 py-2 font-bold text-purple-800 text-right">TOTAL</td>
                                                                                            <td className="px-4 py-2 text-right font-bold text-gray-900">{cg.aggregatedProducts.reduce((s, p) => s + p.quantity, 0).toLocaleString()}</td>
                                                                                            <td className="px-4 py-2"></td>
                                                                                            <td className="px-4 py-2 text-right font-bold text-orange-800">₱{cg.aggregatedProducts.reduce((s, p) => s + p.amount, 0).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                                                        </tr>
                                                                                    </tfoot>
                                                                                </table>
                                                                            </div>
                                                                        )}

                                                                        {/* Sales invoices table */}
                                                                        {isCgExpanded && (
                                                                            <table className="w-full text-xs">
                                                                                <thead className="bg-gray-700 text-white">
                                                                                    <tr>
                                                                                        <th className="px-4 py-2 text-left font-semibold">Branch</th>
                                                                                        <th className="px-4 py-2 text-left font-semibold">Encoded By</th>
                                                                                        <th className="px-4 py-2 text-center font-semibold">Status</th>
                                                                                        <th className="px-4 py-2 text-right font-semibold">Vatable</th>
                                                                                        <th className="px-4 py-2 text-right font-semibold">VAT</th>
                                                                                        <th className="px-4 py-2 text-right font-semibold">EWT</th>
                                                                                        <th className="px-4 py-2 text-right font-semibold">Total Amount</th>
                                                                                    </tr>
                                                                                </thead>
                                                                                <tbody className="divide-y divide-gray-100 bg-white">
                                                                                    {cg.sales.map((s, si) => {
                                                                                        const sVatable = (Number(s.totalAmount) || 0) / 1.12;
                                                                                        const sVat = sVatable * 0.12;
                                                                                        const sEwt = sVatable * 0.01;
                                                                                        const saleProductsKey = `sale_products_${s.id}`;
                                                                                        const saleProductsExpanded = expandedReportMonths[saleProductsKey];
                                                                                        return (
                                                                                            <React.Fragment key={s.id}>
                                                                                                <tr className={`hover:bg-white transition ${si % 2 === 0 ? 'bg-white' : 'bg-white'}`}>
                                                                                                    <td className="px-4 py-2">
                                                                                                        <div className="font-medium text-gray-900">{s.branch?.branchName}</div>
                                                                                                        <div className="text-[10px] text-gray-400">{s.branch?.branchCode}</div>
                                                                                                    </td>
                                                                                                    <td className="px-4 py-2 text-gray-600">{s.createdBy || '—'}</td>
                                                                                                    <td className="px-4 py-2 text-center">
                                                                                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                                                                                                            {s.status}
                                                                                                        </span>
                                                                                                    </td>
                                                                                                    <td className="px-4 py-2 text-right text-gray-800 font-medium">₱{sVatable.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                                                                    <td className="px-4 py-2 text-right text-gray-700">₱{sVat.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                                                                    <td className="px-4 py-2 text-right text-gray-700">₱{sEwt.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                                                                    <td className="px-4 py-2 text-right font-bold text-gray-900">
                                                                                                        <div className="flex items-center justify-end gap-2">
                                                                                                            ₱{formatCurrency(s.totalAmount)}
                                                                                                            <button
                                                                                                                type="button"
                                                                                                                onClick={() => setExpandedReportMonths(prev => ({ ...prev, [saleProductsKey]: !prev[saleProductsKey] }))}
                                                                                                                className={`flex items-center justify-center w-5 h-5 rounded-full border transition-all duration-200 ${saleProductsExpanded ? 'bg-gray-800 border-gray-800 text-white' : 'bg-white border-gray-300 text-gray-500 hover:border-gray-500'}`}
                                                                                                                title={saleProductsExpanded ? 'Hide items' : 'Show items'}
                                                                                                            >
                                                                                                                {saleProductsExpanded ? <ChevronUp size={11} strokeWidth={2.5} /> : <ChevronDown size={11} strokeWidth={2.5} />}
                                                                                                            </button>
                                                                                                        </div>
                                                                                                    </td>
                                                                                                </tr>
                                                                                                {saleProductsExpanded && (
                                                                                                    <tr>
                                                                                                        <td colSpan={7} className="p-0 bg-white">
                                                                                                            <div className="mx-6 my-2 rounded border border-gray-200 overflow-hidden">
                                                                                                                <table className="w-full text-xs">
                                                                                                                    <thead className="bg-gray-100 border-b border-gray-200">
                                                                                                                        <tr>
                                                                                                                            <th className="px-3 py-2 text-left font-semibold text-gray-600">#</th>
                                                                                                                            <th className="px-3 py-2 text-left font-semibold text-gray-600">Product</th>
                                                                                                                            <th className="px-3 py-2 text-left font-semibold text-gray-600">Variation</th>
                                                                                                                            <th className="px-3 py-2 text-left font-semibold text-gray-600">SKU</th>
                                                                                                                            <th className="px-3 py-2 text-left font-semibold text-gray-600">UPC</th>
                                                                                                                            <th className="px-3 py-2 text-right font-semibold text-gray-600">Qty</th>
                                                                                                                            <th className="px-3 py-2 text-right font-semibold text-gray-600">Unit Price</th>
                                                                                                                            <th className="px-3 py-2 text-right font-semibold text-gray-600">Amount</th>
                                                                                                                        </tr>
                                                                                                                    </thead>
                                                                                                                    <tbody className="divide-y divide-gray-100 bg-white">
                                                                                                                        {(s.items || []).map((item, ii) => (
                                                                                                                            <tr key={item.id || ii} className="hover:bg-white">
                                                                                                                                <td className="px-3 py-2 text-gray-400">{ii + 1}</td>
                                                                                                                                <td className="px-3 py-2 font-medium text-gray-900">{item.product?.productName || '—'}</td>
                                                                                                                                <td className="px-3 py-2 text-gray-600">
                                                                                                                                    {item.variation
                                                                                                                                        ? (item.variation.combinationDisplay || `${item.variation.variationType}: ${item.variation.variationValue}`)
                                                                                                                                        : <span className="text-gray-400 italic">None</span>
                                                                                                                                    }
                                                                                                                                </td>
                                                                                                                                <td className="px-3 py-2 text-gray-500">{item.variation ? (item.variation.sku || '—') : (item.product?.sku || '—')}</td>
                                                                                                                                <td className="px-3 py-2 text-gray-500">{item.variation ? (item.variation.upc || '—') : (item.product?.upc || '—')}</td>
                                                                                                                                <td className="px-3 py-2 text-right text-gray-800 font-medium">{(item.quantity || 0).toLocaleString()}</td>
                                                                                                                                <td className="px-3 py-2 text-right text-gray-700">₱{formatCurrency(item.unitPrice)}</td>
                                                                                                                                <td className="px-3 py-2 text-right font-semibold text-gray-900">₱{formatCurrency(item.amount)}</td>
                                                                                                                            </tr>
                                                                                                                        ))}
                                                                                                                    </tbody>
                                                                                                                    <tfoot className="bg-white border-t border-gray-200">
                                                                                                                        <tr>
                                                                                                                            <td colSpan={5} className="px-3 py-2 text-xs font-bold text-gray-600">Sale Total</td>
                                                                                                                            <td className="px-3 py-2 text-right text-xs font-bold">{(s.items || []).reduce((sum, i) => sum + (i.quantity || 0), 0).toLocaleString()}</td>
                                                                                                                            <td></td>
                                                                                                                            <td className="px-3 py-2 text-right text-xs font-bold">₱{formatCurrency(s.totalAmount)}</td>
                                                                                                                        </tr>
                                                                                                                    </tfoot>
                                                                                                                </table>
                                                                                                            </div>
                                                                                                        </td>
                                                                                                    </tr>
                                                                                                )}
                                                                                            </React.Fragment>
                                                                                        );
                                                                                    })}
                                                                                </tbody>
                                                                                <tfoot className="bg-white border-t border-gray-200">
                                                                                    <tr>
                                                                                        <td colSpan={3} className="px-4 py-2 text-xs font-bold text-gray-600 uppercase">{cg.company?.companyName} Total</td>
                                                                                        <td className="px-4 py-2 text-right text-xs font-bold text-gray-700">₱{cg.vatableSales.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                                                        <td className="px-4 py-2 text-right text-xs font-bold text-gray-700">₱{cg.vat.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                                                        <td className="px-4 py-2 text-right text-xs font-bold text-gray-700">₱{cg.lesEwt.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                                                        <td className="px-4 py-2 text-right text-xs font-bold text-gray-900">₱{cg.amount.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                                                                                    </tr>
                                                                                </tfoot>
                                                                            </table>
                                                                        )}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    )}
                </div>
            )}
        </div>
    );
};

export default SalesReport;