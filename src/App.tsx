import { useState, useEffect, lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createIDBPersister, persistQueryFilter, PERSIST_VERSION } from "@/lib/queryPersister";
import { OfflineBanner } from "@/components/OfflineBanner";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { AuthProvider } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import { AdminProvider } from "@/contexts/AdminContext";
import { AdminRoute } from "@/components/admin/AdminRoute";
import { PWABadgeManager } from "@/components/PWABadgeManager";
import { PushNotificationManager } from "@/components/PushNotificationManager";
import SplashScreen from "@/components/SplashScreen";
import InventorySync from "@/components/InventorySync";
import { ThemeProvider } from "@/components/ThemeProvider";
import { Loader2 } from "lucide-react";

// Eagerly loaded (critical path)
import Index from "./pages/Index";
import Auth from "./pages/Auth";

// Lazy-loaded routes
const Profile = lazy(() => import("./pages/Profile"));
const SellerDashboard = lazy(() => import("./pages/SellerDashboard"));
const SellerPOS = lazy(() => import("./pages/SellerPOS"));
const SellerBookings = lazy(() => import("./pages/SellerBookings"));
const MyBookings = lazy(() => import("./pages/MyBookings"));
const ServiceRedirect = lazy(() => import("./pages/ServiceRedirect"));
const ProductDetail = lazy(() => import("./pages/ProductDetailWithReviews"));
const Products = lazy(() => import("./pages/Products"));
const StorePage = lazy(() => import("./pages/StorePage"));
const Stores = lazy(() => import("./pages/Stores"));
const Cart = lazy(() => import("./pages/Cart"));
const Messages = lazy(() => import("./pages/Messages"));
const NotFound = lazy(() => import("./pages/NotFound"));
const AdminDashboard = lazy(() => import("./pages/admin/AdminDashboard"));
const UsersManagement = lazy(() => import("./pages/admin/UsersManagement"));
const StoresManagement = lazy(() => import("./pages/admin/StoresManagement"));
const ProductsManagement = lazy(() => import("./pages/admin/ProductsManagement"));
const OrdersManagement = lazy(() => import("./pages/admin/OrdersManagement"));
const ReportsManagement = lazy(() => import("./pages/admin/ReportsManagement"));
const RiderApplications = lazy(() => import("./pages/admin/RiderApplications"));
const PayoutsManagement = lazy(() => import("./pages/admin/PayoutsManagement"));
const PaymentsReconciliation = lazy(() => import("./pages/admin/PaymentsReconciliation"));
const HelpManagement = lazy(() => import("./pages/admin/HelpManagement"));
const EmailLogs = lazy(() => import("./pages/admin/EmailLogs"));
const Help = lazy(() => import("./pages/Help"));
import { FloatingHelpButton } from "./components/help/FloatingHelpButton";

const ReportIssue = lazy(() => import("./pages/ReportIssue"));
const Download = lazy(() => import("./pages/Download"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const Terms = lazy(() => import("./pages/Terms"));
const PurchaseHistory = lazy(() => import("./pages/PurchaseHistory"));
const NotificationCenter = lazy(() => import("./pages/NotificationCenter"));
const DeliveryDashboard = lazy(() => import("./pages/DeliveryDashboard"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const SelectCity = lazy(() => import("./pages/SelectCity"));
const OAuthConsent = lazy(() => import("./pages/OAuthConsent"));
const Unsubscribe = lazy(() => import("./pages/Unsubscribe"));
const MobileTabBar = lazy(() => import("./components/layout/MobileTabBar"));
import RequireCity from "./components/auth/RequireCity";
import { MaintenanceGate } from "./components/MaintenanceGate";

const PageLoader = () => (
  <div className="min-h-screen flex items-center justify-center bg-background">
    <Loader2 className="h-8 w-8 animate-spin text-primary" />
  </div>
);

const ScrollToTop = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) {
      window.scrollTo(0, 0);
    }
  }, [pathname, hash]);
  return null;
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Keep cached data around long enough for the persister to restore it
      gcTime: 1000 * 60 * 60 * 24 * 7, // 7 days
      staleTime: 1000 * 60 * 5, // 5 min
      retry: (failureCount, error: any) => {
        // Don't retry when offline — serve from cache instantly
        if (typeof navigator !== "undefined" && !navigator.onLine) return false;
        return failureCount < 2;
      },
      networkMode: "offlineFirst",
    },
  },
});

const idbPersister = createIDBPersister();

const App = () => {
  const [showSplash, setShowSplash] = useState(true);
  const [isFirstVisit, setIsFirstVisit] = useState(true);

  useEffect(() => {
    const hasVisited = sessionStorage.getItem("shodel_visited");
    if (hasVisited) {
      setIsFirstVisit(false);
      setShowSplash(false);
    }
  }, []);

  const handleSplashComplete = () => {
    sessionStorage.setItem("shodel_visited", "true");
    setShowSplash(false);
  };

  return (
    <HelmetProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister: idbPersister,
            maxAge: 1000 * 60 * 60 * 24 * 7,
            buster: PERSIST_VERSION,
            dehydrateOptions: { shouldDehydrateQuery: persistQueryFilter },
          }}
        >
          <TooltipProvider>
          <OfflineBanner />
          {showSplash && isFirstVisit && (
            <SplashScreen onComplete={handleSplashComplete} />
          )}
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <ScrollToTop />
            <AuthProvider>
              <InventorySync />
              <PWABadgeManager />
              <PushNotificationManager />
              <RequireCity />
              <AdminProvider>
                <CartProvider>
                  <MaintenanceGate>
                  <Suspense fallback={<PageLoader />}>
                    <Routes>
                      <Route path="/" element={<Index />} />
                      <Route path="/auth" element={<Auth />} />
                      <Route path="/reset-password" element={<ResetPassword />} />
                      <Route path="/select-city" element={<SelectCity />} />
                      <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
                      <Route path="/profile" element={<Profile />} />
                      <Route path="/purchases" element={<PurchaseHistory />} />
                      <Route path="/seller" element={<SellerDashboard />} />
                      <Route path="/seller/pos" element={<SellerPOS />} />
                      <Route path="/seller/bookings" element={<SellerBookings />} />
                      <Route path="/bookings" element={<MyBookings />} />
                      <Route path="/products" element={<Products />} />
                      <Route path="/product/:id" element={<ProductDetail />} />
                      <Route path="/products/:id" element={<ProductDetail />} />
                      <Route path="/service/:id" element={<ServiceRedirect />} />
                      <Route path="/stores" element={<Stores />} />
                      <Route path="/store/:slug" element={<StorePage />} />
                      <Route path="/cart" element={<Cart />} />
                      <Route path="/messages" element={<Messages />} />
                      <Route path="/notifications" element={<NotificationCenter />} />
                      <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
                      <Route path="/admin/users" element={<AdminRoute><UsersManagement /></AdminRoute>} />
                      <Route path="/admin/stores" element={<AdminRoute><StoresManagement /></AdminRoute>} />
                      <Route path="/admin/products" element={<AdminRoute><ProductsManagement /></AdminRoute>} />
                      <Route path="/admin/orders" element={<AdminRoute><OrdersManagement /></AdminRoute>} />
                      <Route path="/admin/reports" element={<AdminRoute><ReportsManagement /></AdminRoute>} />
                      <Route path="/admin/riders" element={<AdminRoute><RiderApplications /></AdminRoute>} />
                      <Route path="/admin/payouts" element={<AdminRoute><PayoutsManagement /></AdminRoute>} />
                      <Route path="/admin/payments" element={<AdminRoute><PaymentsReconciliation /></AdminRoute>} />
                      <Route path="/admin/help" element={<AdminRoute><HelpManagement /></AdminRoute>} />
                      <Route path="/admin/emails" element={<AdminRoute><EmailLogs /></AdminRoute>} />
                      <Route path="/help" element={<Help />} />

                      <Route path="/delivery" element={<DeliveryDashboard />} />
                      <Route path="/report-issue" element={<ReportIssue />} />
                      <Route path="/download" element={<Download />} />
                      <Route path="/privacy-policy" element={<PrivacyPolicy />} />
                      <Route path="/terms" element={<Terms />} />
                      <Route path="/unsubscribe" element={<Unsubscribe />} />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                    <MobileTabBar />
                    <FloatingHelpButton />
                  </Suspense>
                  </MaintenanceGate>
                </CartProvider>
              </AdminProvider>
            </AuthProvider>
          </BrowserRouter>
          </TooltipProvider>
        </PersistQueryClientProvider>
      </ThemeProvider>
    </HelmetProvider>
  );
};

export default App;
