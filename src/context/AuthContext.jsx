
import { createContext, useContext, useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { jwtDecode } from 'jwt-decode';
import { Navigate } from 'react-router-dom';

const AuthContext = createContext({});


export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);


  const isTokenExpired = (token) => {
    try {
      const decoded = jwtDecode(token);
      const currentTime = Date.now() / 1000;
      return decoded.exp < currentTime;
    } catch (error) {
      console.error('Token decode error:', error);
      return true;
    }
  };


  const validateToken = () => {
    const token = localStorage.getItem('authToken');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      setUser(null);
      return false;
    }

    if (isTokenExpired(token) && !localStorage.getItem('refreshToken')) {
      localStorage.removeItem('authToken');
      localStorage.removeItem('user');
      setUser(null);
      toast.error('Session expired. Please login again.');
      return false;
    }

    try {
      setUser(JSON.parse(userData));
      return true;
    } catch (error) {
      console.error('Error parsing user data:', error);
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      setUser(null);
      return false;
    }
  };

  useEffect(() => {
    validateToken();
    const tk = localStorage.getItem('authToken');
    if (tk) {
      fetch(`${import.meta.env.VITE_API_BASE_URL}/auth/me`, { headers: { Authorization: `Bearer ${tk}` } })
        .then(r => (r.ok ? r.json() : null))
        .then(u => { if (u && u.username) { localStorage.setItem('user', JSON.stringify(u)); setUser(u); } })
        .catch(() => { });
    }
    setLoading(false);
  }, []);

  const logout = async () => {
    try {
      const token = localStorage.getItem('authToken');
      if (token) {
        await fetch(`${import.meta.env.VITE_API_BASE_URL}/api/auth/logout`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });
      }
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      localStorage.removeItem('authToken');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      setUser(null);
      toast.success('Logged out successfully');
      window.location.href = '/login';
    }
  };

  const login = (token, userData) => {
    localStorage.setItem('authToken', token);
    localStorage.setItem('user', JSON.stringify(userData));
    setUser(userData);
  };

  const checkTokenValid = () => {
    const token = localStorage.getItem('authToken');
    return !!token && (!isTokenExpired(token) || !!localStorage.getItem('refreshToken'));
  };

  return (
    <AuthContext.Provider value={{
      user,
      login,
      logout,
      loading,
      isTokenValid: checkTokenValid
    }}>
      {children}
    </AuthContext.Provider>
  );
};


export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};


export const AuthLoading = ({ children }) => {
  const { loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-white">
        <div className="flex flex-col items-center gap-4">
          <div className="w-12 h-12 border-4 border-orange-600 border-t-transparent rounded-full animate-spin" />
          <div className="text-xl font-medium text-gray-700">Loading...</div>
        </div>
      </div>
    );
  }

  return children;
};


export const ProtectedRoute = ({ children }) => {
  const { isTokenValid, loading } = useAuth();


  if (loading) {
    return null;
  }

  if (!isTokenValid()) {
    toast.error('Please login to continue');
    return <Navigate to="/login" replace />;
  }

  return children;
};


// ADMIN or SUPER_ADMIN (user management)
export const AdminRoute = ({ children }) => {
  const { user, isTokenValid, loading } = useAuth();

  if (loading) return null;

  if (!isTokenValid()) {
    toast.error('Please login to continue');
    return <Navigate to="/login" replace />;
  }

  if (!user || user.role !== 'SUPER_ADMIN') {
    toast.error('Super Admin access required');
    return <Navigate to="/welcome" replace />;
  }

  return children;
};

export const SuperAdminRoute = ({ children }) => {
  const { user, isTokenValid, loading } = useAuth();

  if (loading) return null;

  if (!isTokenValid()) {
    toast.error('Please login to continue');
    return <Navigate to="/login" replace />;
  }

  if (!user || user.role !== 'SUPER_ADMIN') {
    toast.error('Super Admin access required');
    return <Navigate to="/welcome" replace />;
  }

  return children;
};

export const can = (user, feature, action = 'view') => {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  const key = `${feature}:${action}`;
  return Array.isArray(user.permissions) && user.permissions.includes(key);
};


export const canSeeFilter = (user, feature, filterKey) => {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  const prefix = `${feature}:filter_`;
  const filterPerms = perms.filter(p => p.startsWith(prefix));
  if (filterPerms.length === 0) return false;
  return filterPerms.includes(`${prefix}${filterKey}`);
};

// Page-level check (sidebar/routes)
// Filter visibility for panels shared by Warehouse Inventory and Inventory Record.
// Users with feature:view use the feature's own filter ticks. Otherwise fall back to the
// Inventory Record ticks. Filters with no Inventory Record equivalent show with inventory:view.
export const canSeeFilterAny = (user, feature, filterKey) => {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  if (perms.includes(`${feature}:view`)) return canSeeFilter(user, feature, filterKey);
  if (!perms.includes('inventory:view')) return false;
  if (['company', 'quantity'].includes(filterKey)) return true;
  return canSeeFilter(user, 'inventory', filterKey);
};
// Each page uses only its own filter ticks. A filter with no tick of its own shows with that page's view access.
const canSeeOwnFilter = (user, feature, filterKey, alwaysShow = []) => {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  if (!perms.includes(`${feature}:view`)) return false;
  if (alwaysShow.includes(filterKey)) return true;
  return canSeeFilter(user, feature, filterKey);
};
// Inventory Record page (/inventory): uses the "Inventory Record" ticks
export const canSeeInventoryFilter = (user, key) => canSeeOwnFilter(user, 'inventory', key, ['company', 'quantity']);
// Warehouse Inventory page (/warehouse-inventory): uses the "Warehouse Inventory" ticks
export const canSeeWarehouseFilter = (user, key) => canSeeOwnFilter(user, 'warehouse_inventory', key, ['status']);

export const hasPermission = (user, feature) => can(user, feature, 'view');

// Route wrapper gated by a specific feature:action permission (finer-grained than PermissionRoute)
export const ActionRoute = ({ feature, action, fallback = '/welcome', children }) => {
  const { user, isTokenValid, loading } = useAuth();

  if (loading) return null;

  if (!isTokenValid()) {
    toast.error('Please login to continue');
    return <Navigate to="/login" replace />;
  }

  if (!can(user, feature, action)) {
    toast.error('You do not have access to this page');
    return <Navigate to={fallback} replace />;
  }

  return children;
};

// Route wrapper gated by a feature's view permission
export const PermissionRoute = ({ feature, children }) => {
  const { user, isTokenValid, loading } = useAuth();

  if (loading) return null;

  if (!isTokenValid()) {
    toast.error('Please login to continue');
    return <Navigate to="/login" replace />;
  }

  if (!hasPermission(user, feature)) {
    toast.error('You do not have access to this page');
    return <Navigate to="/welcome" replace />;
  }

  return children;
};

// ADMIN, ENCODER, ASSISTANT_ADMIN, FINANCE — everyone except no one (all roles allowed)
export const AdminOrUserRoute = ({ children }) => {
  const { user, isTokenValid, loading } = useAuth();

  if (loading) return null;

  if (!isTokenValid()) {
    toast.error('Please login to continue');
    return <Navigate to="/login" replace />;
  }

  return children;
};

export const FinanceRoute = ({ children }) => {
  return children;
};

export const useIsAdmin = () => {
  const { user } = useAuth();
  return user?.role === 'SUPER_ADMIN';
};

export const useIsSuperAdmin = () => {
  const { user } = useAuth();
  return user?.role === 'SUPER_ADMIN';
};

export const isSelfOnly = (user) =>
  !!user && user.role !== 'SUPER_ADMIN' && !!user.employeeId &&
  Array.isArray(user.permissions) && user.permissions.includes('self:only');

// ---- UI visibility helpers (same rule as backend UiAccess) ----

// nothing ticked in the group = allowed, otherwise the exact key must be ticked
export const uiAllowed = (user, group, key) => {
  if (!user) return false;
  if (user.role === 'SUPER_ADMIN') return true;
  const perms = Array.isArray(user.permissions) ? user.permissions : [];
  const any = perms.some((p) => p.startsWith(group + ':'));
  return !any || perms.includes(group + ':' + key);
};

// action buttons: also off for "Own records only" accounts (view-only)
export const canUi = (user, group, key) => uiAllowed(user, group, key);

export const useIsSelfOnly = () => isSelfOnly(useAuth().user);
