import React, { Suspense, lazy } from "react";
import ReactDOM from "react-dom/client";
import {
  Navigate,
  Outlet,
  RouterProvider,
  createBrowserRouter,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { AuthProvider, useAuth } from "./auth/AuthProvider.jsx";
import { AppErrorBoundary } from "./components/AppErrorBoundary.jsx";
import { PageState } from "./components/PageState.jsx";
import "./index.css";

const PublicHubPage = lazy(
  () => import("./features/public-menu/PublicHubPage.jsx"),
);
const PublicMenuPage = lazy(
  () => import("./features/public-menu/PublicMenuPage.jsx"),
);
const PublicFeedbackPage = lazy(
  () => import("./features/public-menu/PublicFeedbackPage.jsx"),
);
const AuthPage = lazy(() => import("./features/auth/AuthPage.jsx"));
const CreateRestaurantPage = lazy(
  () => import("./features/restaurant/CreateRestaurantPage.jsx"),
);
const AppShell = lazy(() => import("./components/AppShell.jsx"));
const DashboardPage = lazy(
  () => import("./features/dashboard/DashboardPage.jsx"),
);

const MenuUploadPage = lazy(
  () => import("./features/upload/MenuUploadPage.jsx"),
);
const MenuDraftProvider = lazy(() =>
  import("./features/upload/MenuUploadPage.jsx").then((module) => ({
    default: module.MenuDraftProvider,
  })),
);
const MenuEditorPage = lazy(
  () => import("./features/editor/MenuEditorPage.jsx"),
);
const FeedbackInboxPage = lazy(
  () => import("./features/feedback/FeedbackInboxPage.jsx"),
);
const NotFoundPage = lazy(() => import("./components/NotFoundPage.jsx"));

function RouteMetadata() {
  const location = useLocation();
  React.useEffect(() => {
    const title = location.pathname === "/dashboard"
      ? "Dashboard | Menuvo"
      : location.pathname === "/menu/upload"
        ? "Upload menu | Menuvo"
        : location.pathname === "/menu/edit"
          ? "Edit menu | Menuvo"
          : location.pathname === "/feedback"
            ? "Feedback | Menuvo"
          : location.pathname === "/signup"
            ? "Sign up | Menuvo"
            : location.pathname === "/login"
              ? "Log in | Menuvo"
              : location.pathname === "/onboarding/restaurant"
                ? "Set up restaurant | Menuvo"
                : "Menuvo";
    if (!location.pathname.startsWith("/r/")) document.title = title;
  }, [location.pathname]);
  return null;
}

function Loading() {
  return (
    <PageState
      loading
      title="Opening Menuvo"
      description="Getting everything ready."
    />
  );
}

function PublicHubRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <PublicHubPage />
    </Suspense>
  );
}

function PublicRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <PublicMenuPage />
    </Suspense>
  );
}

function PublicFeedbackRoute() {
  return (
    <Suspense fallback={<Loading />}>
      <PublicFeedbackPage />
    </Suspense>
  );
}

function PublicNotFound() {
  return (
    <Suspense fallback={<Loading />}>
      <NotFoundPage />
    </Suspense>
  );
}

function AuthRoute() {
  const { status, restaurant } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  if (status === "loading") return <Loading />;
  if (status === "error")
    return (
      <PageState
        error
        title="We couldn’t connect"
        description="Your session could not be checked. Check that the Menuvo API is running, then try again."
        onRetry={() => window.location.reload()}
      />
    );
  if (status === "authenticated")
    return (
      <Navigate
        to={restaurant ? "/dashboard" : "/onboarding/restaurant"}
        replace
      />
    );
  const notice = location.state?.notice;
  return (
    <Suspense fallback={<Loading />}>
      <AuthPage
        mode={location.pathname === "/signup" ? "signup" : "login"}
        navigate={navigate}
        nextPath={searchParams.get("next")}
        notice={notice}
      />
    </Suspense>
  );
}

function OnboardingRoute() {
  const { status, restaurant } = useAuth();
  const navigate = useNavigate();
  if (status === "loading") return <Loading />;
  if (status !== "authenticated")
    return (
      <Navigate
        to="/login"
        replace
        state={{ notice: "Please log in to set up your restaurant." }}
      />
    );
  if (restaurant) return <Navigate to="/dashboard" replace />;
  return (
    <Suspense fallback={<Loading />}>
      <CreateRestaurantPage navigate={navigate} />
    </Suspense>
  );
}

function OwnerRoute() {
  const { status, restaurant } = useAuth();
  const location = useLocation();
  if (status === "loading") return <Loading />;
  if (status !== "authenticated") {
    const next = `${location.pathname}${location.search}`;
    const redirect = `/login?next=${encodeURIComponent(next)}`;
    return (
      <Navigate to={redirect} replace state={{ returnTo: location.pathname }} />
    );
  }
  if (!restaurant)
    return (
      <Navigate
        to="/onboarding/restaurant"
        replace
        state={{ from: location.pathname }}
      />
    );
  return (
    <Suspense fallback={<Loading />}>
      <Outlet />
    </Suspense>
  );
}

const router = createBrowserRouter([
  {
    element: (
      <>
        <RouteMetadata />
        <Outlet />
      </>
    ),
    children: [
      // Public visitor bundles and routes remain outside AuthProvider.
      { path: "/r/:slug", element: <PublicHubRoute /> },
      { path: "/r/:slug/menu", element: <PublicRoute /> },
      { path: "/r/:slug/feedback", element: <PublicFeedbackRoute /> },
      { path: "*", element: <PublicNotFound /> },
      {
        element: (
          <AuthProvider>
            <MenuDraftProvider>
              <Outlet />
            </MenuDraftProvider>
          </AuthProvider>
        ),
        children: [
          { path: "/login", element: <AuthRoute /> },
          { path: "/signup", element: <AuthRoute /> },
          { path: "/onboarding/restaurant", element: <OnboardingRoute /> },
          {
            element: <OwnerRoute />,
            children: [
              {
                element: (
                  <Suspense fallback={<Loading />}>
                    <AppShell />
                  </Suspense>
                ),
                children: [
                  { path: "/", element: <Navigate to="/dashboard" replace /> },
                  {
                    path: "/dashboard",
                    element: (
                      <Suspense fallback={<Loading />}>
                        <DashboardPage />
                      </Suspense>
                    ),
                  },
                  {
                    path: "/menu/upload",
                    element: (
                      <Suspense fallback={<Loading />}>
                        <MenuUploadPage />
                      </Suspense>
                    ),
                  },
                  {
                    path: "/menu/edit",
                    element: (
                      <Suspense fallback={<Loading />}>
                        <MenuEditorPage />
                      </Suspense>
                    ),
                  },
                  {
                    path: "/feedback",
                    element: (
                      <Suspense fallback={<Loading />}>
                        <FeedbackInboxPage />
                      </Suspense>
                    ),
                  },
                ],
              },
            ],
          },
          {
            path: "*",
            element: (
              <Suspense fallback={<Loading />}>
                <NotFoundPage />
              </Suspense>
            ),
          },
        ],
      },
    ],
  },
]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <RouterProvider router={router} />
    </AppErrorBoundary>
  </React.StrictMode>,
);
