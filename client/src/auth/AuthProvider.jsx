import { Suspense, createContext, lazy, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Navigate, Outlet, RouterProvider, createBrowserRouter, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../api/client.js';
import { PageState } from '../components/PageState.jsx';

const AuthPage = lazy(() => import('../features/auth/AuthPage.jsx'));
const CreateRestaurantPage = lazy(() => import('../features/restaurant/CreateRestaurantPage.jsx'));
const AppShell = lazy(() => import('../components/AppShell.jsx'));
const DashboardPage = lazy(() => import('../features/dashboard/DashboardPage.jsx'));
const MenuUploadPage = lazy(() => import('../features/upload/MenuUploadPage.jsx'));
const MenuEditorPage = lazy(() => import('../features/editor/MenuEditorPage.jsx'));
const NotFoundPage = lazy(() => import('../components/NotFoundPage.jsx'));

const AuthContext = createContext(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}

function RouteLoading() {
  return <PageState loading title="Getting your workspace ready" description="Just a moment." />;
}

function OwnerGate() {
  const { status, restaurant } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <RouteLoading />;
  if (status !== 'authenticated') {
    const next = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(next)}`} replace />;
  }
  if (!restaurant) return <Navigate to="/onboarding/restaurant" replace state={{ from: location.pathname }} />;
  return <Outlet />;
}

function RestaurantSetupGate() {
  const { status, restaurant } = useAuth();
  if (status === 'loading') return <RouteLoading />;
  if (status !== 'authenticated') return <Navigate to="/login" replace />;
  if (restaurant) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

function AuthEntryGate() {
  const { status, restaurant } = useAuth();
  if (status === 'loading') return <RouteLoading />;
  if (status === 'authenticated') return <Navigate to={restaurant ? '/dashboard' : '/onboarding/restaurant'} replace />;
  return <Outlet />;
}

export function AuthProvider({ children }) {
  const [status, setStatus] = useState('loading');
  const [user, setUser] = useState(null);
  const [restaurant, setRestaurant] = useState(null);

  const refreshSession = useCallback(async () => {
    setStatus('loading');
    try {
      const { user: currentUser } = await api('/api/auth/me');
      setUser(currentUser);
      setStatus('authenticated');
      if (currentUser.restaurantId) {
        const { restaurant: currentRestaurant } = await api('/api/restaurants/me');
        setRestaurant(currentRestaurant);
      } else {
        setRestaurant(null);
      }
    } catch (error) {
      if (error.status === 401) {
        setUser(null);
        setRestaurant(null);
        setStatus('anonymous');
      } else {
        setStatus('error');
      }
    }
  }, []);

  useEffect(() => { refreshSession(); }, [refreshSession]);

  const acceptSession = useCallback(async currentUser => {
    setUser(currentUser);
    setStatus('authenticated');
    const { restaurant: currentRestaurant } = currentUser.restaurantId
      ? await api('/api/restaurants/me')
      : { restaurant: null };
    setRestaurant(currentRestaurant);
    return currentRestaurant;
  }, []);

  const acceptRestaurant = useCallback(currentRestaurant => setRestaurant(currentRestaurant), []);

  const logout = useCallback(async () => {
    try {
      await api('/api/auth/logout', { method: 'POST' });
    } finally {
      setUser(null);
      setRestaurant(null);
      setStatus('anonymous');
    }
  }, []);

  const context = useMemo(() => ({
    status,
    user,
    restaurant,
    acceptSession,
    acceptRestaurant,
    refreshSession,
    logout
  }), [status, user, restaurant, acceptSession, acceptRestaurant, refreshSession, logout]);


  if (status === 'error') {
    return (
      <PageState
        error
        title="We couldn’t connect"
        description="Your session could not be checked. Check that the Menuvo API is running, then try again."
        onRetry={refreshSession}
      />
    );
  }

  return <AuthContext.Provider value={context}>{children}</AuthContext.Provider>;
}


