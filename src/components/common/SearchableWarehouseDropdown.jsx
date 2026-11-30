import React, { useState, useEffect, useRef } from 'react';
import { Search, ChevronDown } from 'lucide-react';

const SearchableWarehouseDropdown = ({ warehouses, value, onChange, placeholder, loading = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setIsOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredWarehouses = warehouses.filter(warehouse =>
    warehouse.warehouseName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    warehouse.warehouseCode.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedWarehouse = warehouses.find(w => String(w.id) === String(value));

  return (
    <div ref={dropdownRef} className="relative">
      <button
        type="button"
        onClick={() => !loading && setIsOpen(!isOpen)}
        disabled={loading}
        className={`w-full h-8 px-3 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-orange-500 transition text-left flex items-center justify-between ${loading ? 'bg-gray-100 cursor-not-allowed' : 'bg-white'}`}
      >
        {loading ? (
          <span className="flex items-center gap-2 text-gray-400">
            <span className="w-3.5 h-3.5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
            Loading...
          </span>
        ) : (
          <span className={`truncate ${selectedWarehouse ? 'text-gray-900' : 'text-gray-500'}`}>
            {selectedWarehouse ? selectedWarehouse.warehouseName : placeholder}
          </span>
        )}
        <ChevronDown size={16} className={`flex-shrink-0 ml-1 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && !loading && (
        <div className="absolute z-50 left-0 mt-1 min-w-full w-max max-w-[18rem] bg-white border border-gray-300 rounded shadow-lg max-h-60 overflow-hidden">
          <div className="p-2 border-b border-gray-200 sticky top-0 bg-white">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 text-gray-400" size={14} />
              <input
                type="text"
                placeholder="Search warehouses..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 border rounded text-sm focus:ring-2 focus:ring-orange-500"
                autoFocus
              />
            </div>
          </div>
          <div className="overflow-y-auto overflow-x-hidden max-h-44">
            <button
              type="button"
              onClick={() => {
                onChange('');
                setIsOpen(false);
                setSearchTerm('');
              }}
              className={`w-full px-3 py-2 text-left text-sm hover:bg-white ${!value ? 'bg-orange-50 text-orange-700' : 'text-gray-900'
                }`}
            >
              All Warehouses
            </button>
            {filteredWarehouses.length === 0 ? (
              <div className="px-3 py-4 text-center text-gray-500 text-sm">No warehouses found</div>
            ) : (
              filteredWarehouses.map(warehouse => (
                <button
                  key={warehouse.id}
                  type="button"
                  onClick={() => {
                    onChange(String(warehouse.id));
                    setIsOpen(false);
                    setSearchTerm('');
                  }}
                  className={`w-full px-3 py-2 text-left text-sm hover:bg-orange-50 ${String(value) === String(warehouse.id) ? 'bg-orange-50 text-orange-700 font-medium' : 'text-gray-900'}`}
                >
                  <div>{warehouse.warehouseName}</div>
                  <div className="text-xs text-gray-500">{warehouse.warehouseCode}</div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchableWarehouseDropdown;