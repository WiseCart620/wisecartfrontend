import React, { useEffect } from 'react';
import { useAuth } from '../../../context/AuthContext';
import { ui } from '../../../utils/uiAccess';
import { FileText, Package, ShoppingCart, BarChart2 } from 'lucide-react';

const ICONS = { FileText, Package, BarChart2, ShoppingCart };

const ProcurementTabs = ({ tabs, activeTab, onTabChange }) => {
    const { user } = useAuth();
    const visibleTabs = tabs.filter((t) => ui(user, 'procurement_ui', `tab_${t.id}`));
    useEffect(() => {
        if (visibleTabs.length && !visibleTabs.some((t) => t.id === activeTab)) onTabChange(visibleTabs[0].id);
    }, [activeTab, visibleTabs.length]);

    return (
        <nav className="-mb-px flex flex-nowrap space-x-1 min-w-0">
            {visibleTabs.map((tab) => {
                const active = activeTab === tab.id;
                const Icon = typeof tab.icon === 'string' ? ICONS[tab.icon] : tab.icon;
                return (
                    <button
                        key={tab.id}
                        onClick={() => onTabChange(tab.id)}
                        aria-label={tab.label}
                        title={tab.label}
                        className={`group flex items-center py-1.5 px-2.5 border-b-2 font-medium text-xs whitespace-nowrap transition-colors shrink-0 ${active
                            ? 'border-orange-500 text-orange-600'
                            : 'border-transparent text-gray-500 hover:text-orange-600 hover:border-orange-400 hover:bg-orange-50'
                            }`}
                    >
                        {Icon && <Icon className="w-4 h-4 shrink-0" />}
                        <span
                            className={`overflow-hidden transition-all duration-300 ease-in-out ${active
                                ? 'max-w-[220px] ml-2 opacity-100'
                                : 'max-w-0 ml-0 opacity-0 group-hover:max-w-[220px] group-hover:ml-2 group-hover:opacity-100'
                                }`}
                        >
                            {tab.label}
                        </span>
                        {tab.count !== undefined && (
                            <span className={`ml-1.5 px-1.5 rounded-full text-[10px] font-semibold badge-nowrap ${active ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-600'}`}>
                                {tab.count}
                            </span>
                        )}
                        {tab.pendingCount !== undefined && tab.pendingCount > 0 && (
                            <span
                                title={`${tab.pendingCount} pending`}
                                className="ml-1 px-1.5 rounded-full text-[10px] font-semibold badge-nowrap bg-amber-50 text-amber-700 border border-amber-300"
                            >
                                {tab.pendingCount}
                            </span>
                        )}
                    </button>
                );
            })}
        </nav>
    );
};

export default ProcurementTabs;