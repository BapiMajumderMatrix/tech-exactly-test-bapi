import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

const REHYDRATE_TIMEOUT_MS = 300;

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isLoading = useAuthStore((s) => s.isLoading);
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const hasHydrated = useAuthStore((s) => s._hasHydrated);
  const location = useLocation();
  const [fallbackDone, setFallbackDone] = useState(false);

  // Fallback: if persist never fires onRehydrateStorage (e.g. empty storage), stop blocking after a short delay
  useEffect(() => {
    if (hasHydrated || fallbackDone) return;
    const t = setTimeout(() => {
      if (!useAuthStore.getState()._hasHydrated) {
        useAuthStore.setState({ _hasHydrated: true });
      }
      setFallbackDone(true);
    }, REHYDRATE_TIMEOUT_MS);
    return () => clearTimeout(t);
  }, [hasHydrated, fallbackDone]);

  const ready = hasHydrated || fallbackDone;

  // Wait for persist rehydration (or fallback) before deciding auth
  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  // Only show loading when we have tokens but no user yet (e.g. after rehydration, fetchMe in progress).
  // After login we already have user from setAuth, so don't block on fetchMe.
  if (accessToken && isLoading && !user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-600 border-t-transparent" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}
