// src/App.jsx
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import UserManagement from './features/users/pages/UserManagement';
import Welcome from './features/auth/pages/Welcome';
import InventoryManagement from './features/inventory/pages/InventoryManagement';
import WarehouseManagement from './features/warehouses/pages/WarehouseManagement';
import DeliveryManagement from './features/delivery/pages/DeliveryManagement';
import PayTypeManagement from './features/payroll/pages/PayTypeManagement';
import LeaveManagement from './features/payroll/pages/LeaveManagement';
import TaxStatutoryManagement from './features/payroll/pages/TaxStatutoryManagement.jsx';
import YearEndManagement from './features/payroll/pages/YearEndManagement.jsx';
import PayablesPage from './features/payables/pages/PayablesPage.jsx';
import PayrollRunManagement from './features/payroll/pages/PayrollRunManagement.jsx';
import { Bir1601cPage, Bir1604cPage, BirSalaryMonitoringPage, BirWithholdingPage, Bir2550qPage } from './features/bir';
import SidebarRoute from './app/SidebarRoute';


import LoginPage from './features/auth/pages/LoginPage';
import Dashboard from './features/dashboard/pages/Dashboard';
import SalesManagement from './features/sales/pages/SalesManagement.jsx';
import EmployeeManagement from './features/payroll/pages/EmployeeManagement.jsx';
import LoansAndBenefits from './features/payroll/pages/LoansAndBenefits';
import ProductManagement from './features/products/pages/ProductManagement';
import BranchCompanyManagement from './features/branch-company/pages/BranchCompanyManagement.jsx';
import WarehouseInventory from './features/inventory/pages/InventoryRecordsManagement.jsx';
import NotFound from './features/auth/pages/NotFound';
import Layout from './app/layout/Layout';
import Supplier from './features/suppliers/pages/SupplierManagement';
import ProcurementManagement from './features/procurement/pages/ProcurementManagement.jsx';
import TransmittalManagement from './features/transmittal/pages/TransmittalManagement';
import { AuthProvider, AuthLoading, ProtectedRoute, FinanceRoute, AdminOrUserRoute, SuperAdminRoute, PermissionRoute, ActionRoute } from './context/AuthContext';
import { ReferenceDataProvider } from './context/ReferenceDataContext';
import { startActivityTracking, stopActivityTracking } from './services/api';
import { useEffect } from 'react';
import { useAuth, hasPermission } from './context/AuthContext';
import DtrManagement from './features/payroll/pages/DtrManagement';
import FieldApp from './features/field/pages/FieldApp';


import MyPayslips from './features/payroll/pages/MyPayslips';
// Sends the user to the first page shown in their sidebar (same order as Sidebar.jsx).
const HomeRedirect = () => {
  const { user } = useAuth();

  if (!user) return <Navigate to="/login" replace />;
  if (import.meta.env.VITE_FIELD_ONLY === 'true' || window.Capacitor?.isNativePlatform?.()) return <Navigate to="/field" replace />;

  const isSuperAdmin = user.role === 'SUPER_ADMIN';
  const allowed = (feature) => isSuperAdmin || hasPermission(user, feature);

  // Same order as the sidebar, top to bottom
  const candidates = [
    { to: '/dashboard', ok: allowed('dashboard') },
    { to: '/warehouse-inventory', ok: allowed('warehouse_inventory') },
    { to: '/inventory', ok: allowed('inventory') },
    { to: '/procurement', ok: allowed('procurement') },
    { to: '/employees', ok: allowed('employees') },
    { to: '/deliveries', ok: allowed('deliveries') },
    { to: '/sales', ok: allowed('sales') },
    { to: '/warehouse', ok: allowed('warehouse') },
    { to: '/branches', ok: allowed('branches') },
    { to: '/products', ok: allowed('products') },
    { to: '/supplier', ok: allowed('supplier') },
    { to: '/payables', ok: allowed('payables') },
    { to: '/users', ok: isSuperAdmin },
  ];

  const first = candidates.find((c) => c.ok);
  return <Navigate to={first ? first.to : '/welcome'} replace />;
};
function App() {
  useEffect(() => {
    const token = localStorage.getItem('authToken');
    if (token) {
      startActivityTracking();
    }
    return () => stopActivityTracking();
  }, []);

  return (
    <Router>
      <AuthProvider>
        <AuthLoading>
          <ReferenceDataProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route path="/welcome" element={
                <ProtectedRoute>
                  <Layout>
                    <Welcome />
                  </Layout>
                </ProtectedRoute>
              } />

              <Route path="/dashboard" element={
                <ProtectedRoute>
                  <PermissionRoute feature="dashboard">
                    <Layout>
                      <Dashboard />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/supplier" element={
                <ProtectedRoute>
                  <AdminOrUserRoute>
                    <PermissionRoute feature="supplier">
                      <Layout>
                        <Supplier />
                      </Layout>
                    </PermissionRoute>
                  </AdminOrUserRoute>
                </ProtectedRoute>
              } />

              <Route path="/procurement" element={
                <ProtectedRoute>
                  <AdminOrUserRoute>
                    <PermissionRoute feature="procurement">
                      <Layout>
                        <ProcurementManagement />
                      </Layout>
                    </PermissionRoute>
                  </AdminOrUserRoute>
                </ProtectedRoute>
              } />

              <Route path="/transmittals" element={
                <ProtectedRoute>
                  <AdminOrUserRoute>
                    <PermissionRoute feature="deliveries">
                      <ActionRoute feature="deliveries" action="transmittal" fallback="/deliveries">
                        <Layout>
                          <TransmittalManagement />
                        </Layout>
                      </ActionRoute>
                    </PermissionRoute>
                  </AdminOrUserRoute>
                </ProtectedRoute>
              } />

              <Route path="/deliveries" element={
                <ProtectedRoute>
                  <PermissionRoute feature="deliveries">
                    <Layout>
                      <DeliveryManagement />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/warehouse-inventory" element={
                <ProtectedRoute>
                  <AdminOrUserRoute>
                    <PermissionRoute feature="warehouse_inventory">
                      <Layout>
                        <WarehouseInventory />
                      </Layout>
                    </PermissionRoute>
                  </AdminOrUserRoute>
                </ProtectedRoute>
              } />

              <Route path="/users" element={
                <ProtectedRoute>
                  <SuperAdminRoute>
                    <Layout>
                      <UserManagement />
                    </Layout>
                  </SuperAdminRoute>
                </ProtectedRoute>
              } />

              <Route path="/inventory" element={
                <ProtectedRoute>
                  <AdminOrUserRoute>
                    <PermissionRoute feature="inventory">
                      <Layout>
                        <InventoryManagement />
                      </Layout>
                    </PermissionRoute>
                  </AdminOrUserRoute>
                </ProtectedRoute>
              } />

              <Route path="/sales" element={
                <ProtectedRoute>
                  <PermissionRoute feature="sales">
                    <Layout>
                      <SalesManagement />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/sales/journal" element={
                <ProtectedRoute>
                  <PermissionRoute feature="sales">
                    <ActionRoute feature="sales" action="invoice" fallback="/sales">
                      <Layout>
                        <SalesManagement />
                      </Layout>
                    </ActionRoute>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/sales/report" element={
                <ProtectedRoute>
                  <PermissionRoute feature="sales">
                    <ActionRoute feature="sales" action="report" fallback="/sales">
                      <Layout>
                        <SalesManagement />
                      </Layout>
                    </ActionRoute>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/warehouse" element={
                <ProtectedRoute>
                  <AdminOrUserRoute>
                    <PermissionRoute feature="warehouse">
                      <Layout>
                        <WarehouseManagement />
                      </Layout>
                    </PermissionRoute>
                  </AdminOrUserRoute>
                </ProtectedRoute>
              } />

              <Route path="/products" element={
                <ProtectedRoute>
                  <AdminOrUserRoute>
                    <PermissionRoute feature="products">
                      <Layout>
                        <ProductManagement />
                      </Layout>
                    </PermissionRoute>
                  </AdminOrUserRoute>
                </ProtectedRoute>
              } />

              <Route path="/branches" element={
                <ProtectedRoute>
                  <AdminOrUserRoute>
                    <PermissionRoute feature="branches">
                      <Layout>
                        <BranchCompanyManagement />
                      </Layout>
                    </PermissionRoute>
                  </AdminOrUserRoute>
                </ProtectedRoute>
              } />

              <Route path="/employees" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <Layout>
                      <EmployeeManagement />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/pay-types" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <Layout>
                      <PayTypeManagement />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/loans-benefits" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <Layout>
                      <LoansAndBenefits />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/leave" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <Layout>
                      <LeaveManagement />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/tax-statutory" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <Layout>
                      <TaxStatutoryManagement />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/my-payslips" element={<ProtectedRoute><Layout><MyPayslips /></Layout></ProtectedRoute>} />
              <Route path="/bir/1601c" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <SidebarRoute page="bir_1601c"><Layout><Bir1601cPage /></Layout></SidebarRoute>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/bir/1604c" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <SidebarRoute page="bir_1604c"><Layout><Bir1604cPage /></Layout></SidebarRoute>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/bir/salary-monitoring" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <SidebarRoute page="bir_qb"><Layout><BirSalaryMonitoringPage /></Layout></SidebarRoute>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/bir/withholding-expanded" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <SidebarRoute page="bir_ewt"><Layout><BirWithholdingPage /></Layout></SidebarRoute>
                  </PermissionRoute>
                </ProtectedRoute>
              } />
              <Route path="/bir/2550q" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <SidebarRoute page="bir_2550q"><Layout><Bir2550qPage /></Layout></SidebarRoute>
                  </PermissionRoute>
                </ProtectedRoute>
              } />
              <Route path="/payroll-runs" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <Layout>
                      <PayrollRunManagement />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />


              <Route path="/dtr" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <SidebarRoute page="dtr"><Layout><DtrManagement /></Layout></SidebarRoute>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              {/* Field app: no sidebar layout */}
              <Route path="/field" element={
                <ProtectedRoute>
                  <FieldApp />
                </ProtectedRoute>
              } />


              <Route path="/year-end" element={
                <ProtectedRoute>
                  <PermissionRoute feature="employees">
                    <Layout>
                      <YearEndManagement />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />

              <Route path="/payables" element={
                <ProtectedRoute>
                  <PermissionRoute feature="payables">
                    <Layout>
                      <PayablesPage />
                    </Layout>
                  </PermissionRoute>
                </ProtectedRoute>
              } />
              {/* Redirect root to the first page in the user's sidebar */}
              <Route path="/" element={<HomeRedirect />} />

              {/* 404 Page */}
              <Route path="*" element={(import.meta.env.VITE_FIELD_ONLY === 'true' || window.Capacitor?.isNativePlatform?.()) ? <Navigate to="/field" replace /> : <NotFound />} />
            </Routes>
          </ReferenceDataProvider>
        </AuthLoading>
      </AuthProvider>
    </Router>
  );
}

export default App;
