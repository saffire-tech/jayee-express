import { useState, useEffect, Suspense, Fragment, type ReactNode } from "react";
import { createRootRouteWithContext, HeadContent, Outlet, Scripts, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { HelmetProvider } from "react-helmet-async";
import { createIDBPersister, persistQueryFilter, PERSIST_VERSION } from "@/lib/queryPersister";
import { ThemeProvider } from "@/components/ThemeProvider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { AuthProvider } from "@/contexts/AuthContext";
import { AdminProvider } from "@/contexts/AdminContext";
import { CartProvider } from "@/contexts/CartContext";
import { OfflineBanner } from "@/components/OfflineBanner";
import SplashScreen from "@/components/SplashScreen";
import InventorySync from "@/components/InventorySync";
import { PWABadgeManager } from "@/components/PWABadgeManager";
import { PushNotificationManager } from "@/components/PushNotificationManager";
import RequireCity from "@/components/auth/RequireCity";
import CountryGate from "@/components/auth/CountryGate";
import { useAuth } from "@/contexts/AuthContext";
import NotFound from "@/pages/NotFound";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import { useLocation } from "@/lib/router-compat";
import { Loader2 } from "lucide-react";
import appCss from "../styles.css?url";

const idbPersister = createIDBPersister();

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: HEAD_META,
    links: HEAD_LINKS,
    scripts: HEAD_SCRIPTS,
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: RootError,
});

function RootShell({ children }: { children: ReactNode }) {
  return <html lang="en" suppressHydrationWarning><head><HeadContent /></head><body><div dangerouslySetInnerHTML={{__html:BASIC_PHONE_HTML}} />{children}<Scripts /></body></html>;
}
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => { if (!hash) window.scrollTo(0, 0); }, [pathname, hash]);
  return null;
}
function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const [showSplash, setShowSplash] = useState(true);
  const [isFirstVisit, setIsFirstVisit] = useState(true);
  useEffect(() => {
    // ported from main.tsx
    document.documentElement.classList.add("modern-app-loaded");
    if (sessionStorage.getItem("shodel_visited")) { setIsFirstVisit(false); setShowSplash(false); }
  }, []);
  const handleSplashComplete = () => { sessionStorage.setItem("shodel_visited", "true"); setShowSplash(false); };
  return (
    <HelmetProvider>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
        <PersistQueryClientProvider client={queryClient} persistOptions={{persister:idbPersister,maxAge:1000*60*60*24*7,buster:PERSIST_VERSION,dehydrateOptions:{shouldDehydrateQuery:persistQueryFilter}}}>
          <TooltipProvider>
            <OfflineBanner />
            {showSplash && isFirstVisit && <SplashScreen onComplete={handleSplashComplete} />}
            <Toaster /><Sonner /><ScrollToTop />
            <AuthProvider>
              <InventorySync /><PWABadgeManager /><PushNotificationManager /><RequireCity /><CountryGate />
              <AdminProvider><CartProvider>
                <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>}>
                  <CountryScope />
                </Suspense>
              </CartProvider></AdminProvider>
            </AuthProvider>
          </TooltipProvider>
        </PersistQueryClientProvider>
      </ThemeProvider>
    </HelmetProvider>
  );
}
/** Remounts the pages once a Kenyan viewer's country is known, so every price shows in shillings. */
function CountryScope() {
  const { country } = useAuth();
  return <Fragment key={country === "KE" ? "KE" : "GH"}><Outlet /></Fragment>;
}
function RootError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => { console.error(error); reportLovableError(error, { boundary: "tanstack_root_error_component" }); }, [error]);
  return <main className="min-h-screen flex flex-col items-center justify-center gap-4 bg-background text-foreground"><h1 className="text-2xl font-bold">This page didn't load</h1><p>Please try again.</p><button className="rounded-lg bg-primary text-primary-foreground px-4 py-2" onClick={() => { router.invalidate(); reset(); }}>Try again</button><a href="/" className="underline">Go home</a></main>;
}

const HEAD_META = [
  {
    "charSet": "utf-8"
  },
  {
    "name": "viewport",
    "content": "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover"
  },
  {
    "name": "mobile-web-app-capable",
    "content": "yes"
  },
  {
    "name": "apple-mobile-web-app-capable",
    "content": "yes"
  },
  {
    "name": "apple-mobile-web-app-status-bar-style",
    "content": "black-translucent"
  },
  {
    "name": "apple-mobile-web-app-title",
    "content": "Jayee Express"
  },
  {
    "name": "application-name",
    "content": "Jayee Express"
  },
  {
    "name": "theme-color",
    "content": "#f97316"
  },
  {
    "name": "msapplication-TileColor",
    "content": "#f97316"
  },
  {
    "name": "msapplication-navbutton-color",
    "content": "#f97316"
  },
  {
    "name": "format-detection",
    "content": "telephone=no"
  },
  {
    "title": "Jayee Express \u2014 Buy & Sell Locally in Ghana"
  },
  {
    "name": "description",
    "content": "Buy and sell locally in Ghana. Set up a store, find trusted sellers, and shop with delivery across Accra on Jayee Express."
  },
  {
    "name": "author",
    "content": "Jayee Express"
  },
  {
    "name": "keywords",
    "content": "Jayee Express, Ghana marketplace, Accra marketplace, community marketplace, buy sell Ghana, local stores Ghana, student marketplace"
  },
  {
    "name": "google-site-verification",
    "content": "tldTyvGgfdaJkIOvHJcluYgD5hVsWKZz7gjOsqS1NKo"
  },
  {
    "property": "og:type",
    "content": "website"
  },
  {
    "property": "og:site_name",
    "content": "Jayee Express"
  },
  {
    "property": "og:title",
    "content": "Jayee Express \u2014 Buy & Sell Locally in Ghana"
  },
  {
    "property": "og:description",
    "content": "Buy and sell locally in Ghana. Set up a store, find trusted sellers, and shop with delivery across Accra on Jayee Express."
  },
  {
    "property": "og:image",
    "content": "https://storage.googleapis.com/gpt-engineer-file-uploads/pUKptGpdl1OV5MDWb5P8hRjCVWI2/social-images/social-1781157791512-ChatGPT_Image_May_6,_2026,_03_29_35_PM.webp"
  },
  {
    "property": "og:image:width",
    "content": "1200"
  },
  {
    "property": "og:image:height",
    "content": "630"
  },
  {
    "property": "og:image:alt",
    "content": "Jayee Express - Buy & Sell Locally in Ghana"
  },
  {
    "name": "twitter:card",
    "content": "summary_large_image"
  },
  {
    "name": "twitter:title",
    "content": "Jayee Express \u2014 Buy & Sell Locally in Ghana"
  },
  {
    "name": "twitter:description",
    "content": "Buy and sell locally in Ghana. Set up a store, find trusted sellers, and shop with delivery across Accra on Jayee Express."
  },
  {
    "name": "twitter:image",
    "content": "https://storage.googleapis.com/gpt-engineer-file-uploads/pUKptGpdl1OV5MDWb5P8hRjCVWI2/social-images/social-1781157791512-ChatGPT_Image_May_6,_2026,_03_29_35_PM.webp"
  }
];
const HEAD_LINKS = [
  {
    "rel": "icon",
    "type": "image/png",
    "href": "/favicon.png"
  },
  {
    "rel": "manifest",
    "href": "/manifest.json"
  },
  {
    "rel": "apple-touch-icon",
    "href": "/icons/icon-192x192.png"
  },
  {
    "rel": "apple-touch-icon",
    "sizes": "152x152",
    "href": "/icons/icon-152x152.png"
  },
  {
    "rel": "apple-touch-icon",
    "sizes": "180x180",
    "href": "/icons/icon-192x192.png"
  },
  {
    "rel": "apple-touch-icon",
    "sizes": "167x167",
    "href": "/icons/icon-192x192.png"
  },
  {
    "rel": "stylesheet",
    "href": appCss
  },
  {
    "rel": "stylesheet",
    "href": "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap"
  }
];
const HEAD_SCRIPTS = [
  {children: "setTimeout(function () { if (!document.documentElement.classList.contains('modern-app-loaded')) document.documentElement.classList.add('show-basic-phone-fallback'); }, 10000);"},
  {noModule: true, children: "window.location.replace('/lite/index.html');"},
  {
    "children": "try { var t = localStorage.getItem('theme') || 'system'; var dark = t === 'dark' || (t === 'system' && matchMedia('(prefers-color-scheme: dark)').matches); document.documentElement.classList.toggle('dark', dark); document.documentElement.style.colorScheme = dark ? 'dark' : 'light'; } catch (_) {}"
  },
  {
    "type": "application/ld+json",
    "children": "\n    {\n      \"@context\": \"https://schema.org\",\n      \"@type\": \"Organization\",\n      \"name\": \"Jayee Express\",\n      \"url\": \"https://jayeeexpress.com\",\n      \"logo\": \"https://jayeeexpress.com/icons/icon-512x512.png\",\n      \"description\": \"Buy and sell locally in Ghana. Set up a store, find trusted sellers, and shop with delivery across Accra on Jayee Express.\",\n      \"sameAs\": []\n    }\n    "
  },
  {
    "type": "application/ld+json",
    "children": "\n    {\n      \"@context\": \"https://schema.org\",\n      \"@type\": \"WebSite\",\n      \"name\": \"Jayee Express\",\n      \"url\": \"https://jayeeexpress.com\",\n      \"potentialAction\": {\n        \"@type\": \"SearchAction\",\n        \"target\": \"https://jayeeexpress.com/products?search={search_term_string}\",\n        \"query-input\": \"required name=search_term_string\"\n      }\n    }\n    "
  }
];

const BASIC_PHONE_HTML = "<div id=\"basic-phone-fallback\" class=\"basic-phone-fallback\">\n      <header>\n        <h1>Jayee Express</h1>\n        <div>Buy & Sell Locally in Ghana</div>\n      </header>\n\n      <div class=\"note\">\n        Basic phone version. If the full app cannot open on your phone, use the links below.\n      </div>\n\n      <h2>Browse</h2>\n      <a href=\"/lite/index.html\">Lite home</a>\n      <a href=\"/lite/stores/index.html\">Browse stores</a>\n      <a href=\"/lite/products/index.html\">Browse products</a>\n\n      <h2>Contact us to order</h2>\n      <a href=\"mailto:support@jayeeexpress.com\">Email: support@jayeeexpress.com</a>\n      <a href=\"https://www.instagram.com/jayeeexpress\" rel=\"noopener\">Instagram: @jayeeexpress</a>\n\n      <h2>Areas we serve</h2>\n      <ul>\n        <li>Accra</li>\n      </ul>\n\n      <h2>Open the full app</h2>\n      <p>On a smartphone, visit:</p>\n      <a href=\"https://jayeeexpress.com\">jayeeexpress.com</a>\n\n      <footer>&copy; Jayee Express</footer>\n    </div>";
