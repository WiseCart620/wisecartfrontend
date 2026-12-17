import DateInput from '../../../shared/components/DateInput';
import { useEffect, useState } from 'react';
import { api } from '../../../services/api';

const money = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = (d) => (d === '2000-01-01'
    ? 'Start'
    : new Date(d + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }));

export default function SalaryHistory({ employeeId, currentSalary, effectiveFrom, onEffectiveChange }) {
    const [rows, setRows] = useState([]);

    useEffect(() => {
        if (!employeeId) { setRows([]); return; }
        api.get(`/employees/${employeeId}/salary-history`)
            .then(r => {
                const d = r && r.data;
                const list = Array.isArray(d) ? d : (d && Array.isArray(d.data) ? d.data : []);
                setRows(list);
            })
            .catch(() => { });
    }, [employeeId]);

    useEffect(() => {
        const top = rows[0];
        const isChanged = top && currentSalary !== '' && currentSalary != null
            && Number(currentSalary) !== Number(top.basicSalary);
        if (isChanged && !effectiveFrom) {
            const n = new Date();
            const pad = (x) => String(x).padStart(2, '0');
            onEffectiveChange(`${n.getFullYear()}-${pad(n.getMonth() + 1)}-${pad(n.getDate())}`);
        } else if (!isChanged && effectiveFrom) {
            onEffectiveChange('');
        }
    }, [rows, currentSalary, effectiveFrom]);
    if (!employeeId) return null;

    const latest = rows[0];
    const changed = latest && currentSalary !== '' && currentSalary != null
        && Number(currentSalary) !== Number(latest.basicSalary);

    return (
        <div className="md:col-span-2 rounded-lg border border-gray-200 bg-gray-50 p-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-gray-500 mb-2">Salary history</div>
            {rows.length === 0 ? (
                <div className="text-sm text-gray-400">No history yet.</div>
            ) : (
                <table className="w-full text-sm">
                    <tbody>
                        {rows.map((r, i) => (
                            <tr key={r.id} className="border-t border-gray-200 first:border-0">
                                <td className="py-1 text-gray-600">From {day(r.effectiveFrom)}</td>
                                <td className="py-1 text-right font-medium text-gray-900">{money(r.basicSalary)}</td>
                                <td className="py-1 pl-2 w-16 text-right text-xs text-green-600">{i === 0 ? 'Current' : ''}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
            {changed && (
                <div className="mt-3 flex items-center gap-2 text-sm">
                    <span className="text-gray-600">New salary effective from</span>
                    <span className="inline-block w-40"><DateInput value={effectiveFrom || ''}
                        onChange={(e) => onEffectiveChange(e.target.value)}
                        className="px-2 py-1 border border-gray-300 rounded-lg text-sm" /></span>
                    
                </div>
            )}
        </div>
    );
}