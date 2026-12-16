import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { api } from '../../../services/api';
import { money, Modal } from './Shared';

const HmoHistoryModal = ({ hmo, onClose }) => {
  const [rows, setRows] = useState(null);
  useEffect(() => {
    api.get(`/hmo/${hmo.hmoId}/payments`)
      .then(r => setRows(r.success ? r.data || [] : []))
      .catch(() => { toast.error('Failed to load history'); setRows([]); });
  }, [hmo.hmoId]);
  const total = (rows || []).reduce((s, r) => s + Number(r.amount || 0), 0);

  return (
    <Modal title={`HMO payments - ${hmo.employeeName}`} subtitle={hmo.hmoProvider} onClose={onClose} maxW="max-w-xl">
      {rows === null ? <p className="py-6 text-center text-sm text-gray-500">Loading...</p>
        : rows.length === 0 ? <p className="py-6 text-center text-sm text-gray-500">No payments in approved or paid payroll runs yet.</p>
          : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase text-gray-500 border-b">
                  <th className="py-2">Cut-off</th><th>Pay date</th><th>Status</th><th className="text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.payslipId} className="border-b border-gray-100">
                    <td className="py-2">{r.periodStart} to {r.periodEnd}</td>
                    <td>{r.payDate || '-'}</td>
                    <td>{r.status}</td>
                    <td className="text-right">{money(r.amount)}</td>
                  </tr>
                ))}
                <tr className="font-semibold"><td className="py-2" colSpan={3}>Total</td><td className="text-right">{money(total)}</td></tr>
              </tbody>
            </table>
          )}
    </Modal>
  );
};

export default HmoHistoryModal;