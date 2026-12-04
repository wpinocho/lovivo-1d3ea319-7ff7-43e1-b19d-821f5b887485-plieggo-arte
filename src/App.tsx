import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import { useEffect, lazy, Suspense } from "react";
import { trackPageView } from "@/lib/tracking-utils";
import { CartProvider } from "@/contexts/CartContext";
import { CartUIProvider } from "@/components/CartProvider";
import { SettingsProvider } from "@/contexts/SettingsContext";
import { PixelProvider } from "@/contexts/PixelContext";
import { PostHogProvider } from "@/contexts/PostHogContext";
import { AuthProvider } from "@/contexts/AuthContext";
import Index from "./pages/Index";
import NotFound from "./pages/NotFound";

// Lazy load routes for better performance
const Product = lazy(() => import('./pages/Product'));
const Blog = lazy(() => import('./pages/Blog'));
const BlogPost = lazy(() => import('./pages/BlogPost'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const Checkout = lazy(() => import('./pages/Checkout'));
const ThankYou = lazy(() => import('./pages/ThankYou'));
const ConfirmDelivery = lazy(() => import('./pages/ConfirmDelivery'));
const Cart = lazy(() => import('./pages/Cart'));
const MyOrders = lazy(() => import('./pages/MyOrders'));
const CollectionAcordeon = lazy(() => import('./pages/CollectionAcordeon'));
const CollectionEspacio = lazy(() => import('./pages/CollectionEspacio'));
const CollectionAtlas = lazy(() => import('./pages/CollectionAtlas'));
const AllProducts = lazy(() => import('./pages/AllProducts'));
const TopSellers = lazy(() => import('./pages/TopSellers'));
const Bundle = lazy(() => import('./pages/Bundle'));
const Galeria = lazy(() => import('./pages/Galeria'));
const OrderTrack = lazy(() => import('./pages/OrderTrack'));
const PagoPendiente = lazy(() => import('./pages/PagoPendiente'));
const Personalizados = lazy(() => import('./pages/Personalizados'));
const Proyectos = lazy(() => import('./pages/Proyectos'));
const PoliticaDevolucion = lazy(() => import('./pages/PoliticaDevolucion'));

const queryClient = new QueryClient();

// Component to track page views on route changes
function PageViewTracker() {
  const location = useLocation();
  
  useEffect(() => {
    trackPageView();
  }, [location.pathname]);
  
  return null;
}

// Ruta legacy: /checkout → /pagar. Conserva ?token=, UTMs y demás params
// (correos de carrito abandonado y links externos siguen apuntando a /checkout).
function LegacyCheckoutRedirect() {
  const { search, hash } = useLocation();
  return <Navigate to={{ pathname: '/pagar', search, hash }} replace />;
}

const App = () => (
  <QueryClientProvider client={queryClient}>
    <SettingsProvider>
      <PixelProvider>
        <PostHogProvider>
          <AuthProvider>
            <CartProvider>
              <TooltipProvider>
                <Toaster />
                <Sonner />
                <BrowserRouter>
                  <CartUIProvider>
                    <PageViewTracker />
                    <Suspense fallback={<div className="min-h-screen bg-background" />}>
                      <Routes>
                        <Route path="/" element={<Index />} />
                        <Route path="/products/:slug" element={<Product />} />
                        <Route path="/cart" element={<Cart />} />
                        <Route path="/pagar" element={<Checkout />} />
                        <Route path="/checkout" element={<LegacyCheckoutRedirect />} />
                        <Route path="/thank-you" element={<ThankYou />} />
                        <Route path="/thank-you/:orderId" element={<ThankYou />} />
                        <Route path="/gracias" element={<ThankYou />} />
                        <Route path="/gracias/:orderId" element={<ThankYou />} />
              <Route path="/pedido/confirmar" element={<ConfirmDelivery />} />
                        <Route path="/my-orders" element={<MyOrders />} />
                        <Route path="/about" element={<AboutPage />} />
                        <Route path="/blog" element={<Blog />} />
                        <Route path="/blog/:slug" element={<BlogPost />} />
                        <Route path="/coleccion-acordeon" element={<CollectionAcordeon />} />
                        <Route path="/coleccion-espacio" element={<CollectionEspacio />} />
              <Route path="/coleccion-atlas" element={<CollectionAtlas />} />
              <Route path="/atlas" element={<CollectionAtlas />} />
                        <Route path="/all-products" element={<AllProducts />} />
                        <Route path="/top-sellers" element={<TopSellers />} />
                        <Route path="/bundles/:slug" element={<Bundle />} />
                        <Route path="/galeria" element={<Galeria />} />
                        <Route path="/orders/track" element={<OrderTrack />} />
                        <Route path="/orders/track/:token" element={<OrderTrack />} />
                        <Route path="/pago-pendiente/:orderId" element={<PagoPendiente />} />
                        <Route path="/pago-pendiente" element={<PagoPendiente />} />
                        <Route path="/personalizados" element={<Personalizados />} />
                        <Route path="/proyectos" element={<Proyectos />} />
                        <Route path="/b2b" element={<Proyectos />} />
                        <Route path="/politica-de-devolucion" element={<PoliticaDevolucion />} />
                        {/* Aquí puedes agregar/modificar rutas */}
                        <Route path="*" element={<NotFound />} />
                      </Routes>
                    </Suspense>
                  </CartUIProvider>
                </BrowserRouter>
              </TooltipProvider>
            </CartProvider>
          </AuthProvider>
        </PostHogProvider>
      </PixelProvider>
    </SettingsProvider>
  </QueryClientProvider>
);

export default App;