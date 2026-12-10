import React from 'react';
import { Toaster } from 'react-hot-toast';
import { Navigate } from 'react-router-dom';
import { useAuth, can, uiAllowed } from '../../context/AuthContext';
import ThirteenthMonthTab from '../../features/payroll/components/ThirteenthMonthTab';
import PageShell from '../../features/payroll/components/PageShell';

const YearEndManagementInner = () => {
  const { user } = useAuth();
  const canManage = can(user, 'employees', 'manage');

  return (
    <PageShell title="Year-End" subtitle="13th month pay" action={<div id="yearend-filters" className="flex items-center" />}>
      <Toaster position="top-right" />
      <ThirteenthMonthTab canManage={canManage} />
    </PageShell>
  );
};

const YearEndManagement = () => {
  const { user } = useAuth();
  if (!uiAllowed(user, 'pages_ui', 'page_yearend')) return <Navigate to="/welcome" replace />;
  return <YearEndManagementInner />;
};

export default YearEndManagement;