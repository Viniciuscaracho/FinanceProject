import { createElement, Suspense, lazy } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { HelmetProvider } from 'react-helmet-async'
import { AuthProvider, useAuth } from './contexts/AuthContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { BankAccountProvider } from './contexts/BankAccountContext'
import { queryClient } from './lib/queryClient'
import { Layout } from './components/layout/Layout'
import { Login } from './components/Login'
import { Toaster } from './components/ui/sonner'
import { ModalProvider } from './components/ui/enhanced-modal'
import { CommandPaletteProvider } from './contexts/CommandPaletteContext'
import ErrorBoundary from './components/ErrorBoundary'
import { PageSkeleton } from './components/Skeleton'
import { LandingPage, SellerLandingPage, SellerDashboard, PublicStore, PublicStoreOrder, protectedRoutes } from './config/routes'
import { COACHING_ONLY, SELLER_MODE } from './config/featureFlags'
import { TermsAcceptanceModal } from './components/TermsAcceptanceModal'
import { Analytics } from './components/Analytics'

const GoogleAuthCallback = lazy(() => import('./pages/GoogleAuthCallback').then(m => ({ default: m.GoogleAuthCallback })))
const PrivacyPolicy      = lazy(() => import('./pages/PrivacyPolicy').then(m => ({ default: m.PrivacyPolicy })))
const DataDeletion       = lazy(() => import('./pages/DataDeletion').then(m => ({ default: m.DataDeletion })))
const TermsOfUse         = lazy(() => import('./pages/TermsOfUse').then(m => ({ default: m.TermsOfUse })))

// [LEGACY] const LandingPageNutri       = lazy(() => import('./pages/legacy/LandingPageNutri').then(m => ({ default: m.LandingPageNutri })))
// [LEGACY] const LandingPageCoaching    = lazy(() => import('./pages/legacy/LandingPageCoaching').then(m => ({ default: m.LandingPageCoaching })))
// [LEGACY] const PublicMealPlan         = lazy(() => import('./pages/legacy/PublicMealPlan'))
// [LEGACY] const NutritionistDirectory  = lazy(() => import('./pages/legacy/NutritionistDirectory'))
// [LEGACY] const NutritionistProfile    = lazy(() => import('./pages/legacy/NutritionistProfile'))
// [LEGACY] const NutritionistNearMe     = lazy(() => import('./pages/legacy/NutritionistNearMe'))
// [LEGACY] const PublicReviewForm       = lazy(() => import('./pages/legacy/PublicReviewForm'))
// [LEGACY] const OgImageTemplate        = lazy(() => import('./pages/legacy/OgImageTemplate'))

import './App.css'

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading, error } = useAuth()

  if (loading) return <PageSkeleton />

  if (error && !isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900 p-4">
        <div className="max-w-md w-full bg-white dark:bg-gray-800 rounded-lg shadow-lg p-6 text-center">
          <h2 className="text-xl font-bold text-red-600 dark:text-red-400 mb-2">Erro de Conexão</h2>
          <p className="text-gray-700 dark:text-gray-300 mb-4">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="bg-blue-600 hover:bg-blue-700 text-white font-medium py-2 px-4 rounded"
          >
            Tentar Novamente
          </button>
        </div>
      </div>
    )
  }

  if (!isAuthenticated) return <Navigate to="/login" replace />

  return children
}

function Root() {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return <PageSkeleton />
  if (!isAuthenticated) {
    if (SELLER_MODE) return <Suspense fallback={<PageSkeleton />}><SellerLandingPage /></Suspense>
    return <LandingPage />
  }
  return (
    <Layout>
      <Suspense fallback={<PageSkeleton />}>
        <SellerDashboard />
      </Suspense>
    </Layout>
  )
}

function AppContent() {
  const { isAuthenticated, needsTermsAcceptance } = useAuth()

  return (
    <Router>
      <Analytics />
      <Routes>
        <Route path="/" element={<Root />} />
        <Route path="/landing" element={<Navigate to="/" replace />} />
        <Route path="/login" element={isAuthenticated ? <Navigate to="/" replace /> : <Login />} />
        <Route path="/auth/google" element={
          <Suspense fallback={<PageSkeleton />}><GoogleAuthCallback /></Suspense>
        } />
        <Route path="/politica-de-privacidade" element={
          <Suspense fallback={<PageSkeleton />}><PrivacyPolicy /></Suspense>
        } />
        <Route path="/exclusao-de-dados" element={
          <Suspense fallback={<PageSkeleton />}><DataDeletion /></Suspense>
        } />
        <Route path="/termos-de-uso" element={
          <Suspense fallback={<PageSkeleton />}><TermsOfUse /></Suspense>
        } />

        <Route path="/loja/:slug" element={
          <Suspense fallback={<PageSkeleton />}><PublicStore /></Suspense>
        } />
        <Route path="/loja/:slug/pedido/:token" element={
          <Suspense fallback={<PageSkeleton />}><PublicStoreOrder /></Suspense>
        } />

        {/* [LEGACY] /descobrir, /nutricionistas/*, /agendar/*, /anamnese/*, /d/:token, /plano/:token, /avaliar/:id, /og/* */}

        {protectedRoutes.map(({ path, element: Page }) => (
          <Route
            key={path}
            path={path}
            element={
              <ProtectedRoute>
                <Layout>
                  <Suspense fallback={<PageSkeleton />}>
                    {createElement(Page)}
                  </Suspense>
                </Layout>
              </ProtectedRoute>
            }
          />
        ))}

        {COACHING_ONLY && <Route path="*" element={<Navigate to="/coaching" replace />} />}
      </Routes>
      {needsTermsAcceptance && <TermsAcceptanceModal />}
    </Router>
  )
}

function App() {
  return (
    <HelmetProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <AuthProvider>
              <BankAccountProvider>
                <CommandPaletteProvider>
                <ModalProvider>
                  <AppContent />
                  <Toaster />
                </ModalProvider>
              </CommandPaletteProvider>
              </BankAccountProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </ErrorBoundary>
    </HelmetProvider>
  )
}

export default App
