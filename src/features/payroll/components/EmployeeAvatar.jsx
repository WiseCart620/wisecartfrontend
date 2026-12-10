import React from 'react';
import { SecureImage } from '../../../pages/payroll/EmployeeDocumentsModal';

const EmployeeAvatar = ({ name = '', photoUrl, size = 32 }) => {
  const initials = name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
  const box = { width: size, height: size };
  const fallback = (
    <div style={box} className="rounded-full bg-orange-100 text-orange-700 text-xs font-semibold flex items-center justify-center flex-shrink-0">
      {initials}
    </div>
  );
  if (!photoUrl) return fallback;
  return (
    <div style={box} className="rounded-full overflow-hidden flex-shrink-0"><SecureImage path={photoUrl} alt={name} fallback={fallback} className="w-full h-full object-cover" /></div>
  );
};

export default EmployeeAvatar;