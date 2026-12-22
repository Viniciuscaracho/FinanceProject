import { lazy } from 'react'
import { Navigate } from 'react-router-dom'
import { COACHING_ONLY, COACHING_ONLY_ROUTES, PERSONAL_MODE, SELLER_MODE } from './featureFlags'

// LandingPage — eager (primeira tela para usuários não autenticados)
export { LandingPage } from '../pages/LandingPage'
export const SellerLandingPage = lazy(() => import('../pages/SellerLandingPage').then(m => ({ default: m.SellerLandingPage })))

// Páginas públicas — lazy loaded para reduzir o bundle inicial
export const PublicAppointmentBooking = lazy(() => import('../pages/PublicAppointmentBooking').then(m => ({ default: m.PublicAppointmentBooking })))
export const AppointmentManage = lazy(() => import('../pages/AppointmentManage').then(m => ({ default: m.AppointmentManage })))
export const PublicDiscover = lazy(() => import('../pages/PublicDiscover').then(m => ({ default: m.PublicDiscover })))
export const PublicProfessionalProfile = lazy(() => import('../pages/PublicProfessionalProfile').then(m => ({ default: m.PublicProfessionalProfile })))
export const PublicAnamneseForm = lazy(() => import('../pages/PublicAnamneseForm').then(m => ({ default: m.PublicAnamneseForm })))
export const PublicPatientDocument = lazy(() => import('../pages/PublicPatientDocument').then(m => ({ default: m.PublicPatientDocument })))

// Protected pages - lazy loaded
export const Dashboard = lazy(() => import('../legacy/pages/Dashboard').then(m => ({ default: m.Dashboard })))
export const SellerDashboard = lazy(() => import('../pages/SellerDashboard').then(m => ({ default: m.SellerDashboard })))
export const Transactions = lazy(() => import('../pages/Transactions').then(m => ({ default: m.Transactions })))
export const Contacts = lazy(() => import('../legacy/pages/Contacts').then(m => ({ default: m.Contacts })))
export const Appointments = lazy(() => import('../legacy/pages/Appointments').then(m => ({ default: m.Appointments })))
export const FinancialReports = lazy(() => import('../legacy/pages/FinancialReports').then(m => ({ default: m.FinancialReports })))
export const DocumentTemplates = lazy(() => import('../pages/DocumentTemplates').then(m => ({ default: m.DocumentTemplates })))
export const DocumentTemplateForm = lazy(() => import('../pages/DocumentTemplateForm').then(m => ({ default: m.DocumentTemplateForm })))
export const Commissions = lazy(() => import('../pages/Commissions').then(m => ({ default: m.Commissions })))
export const Professionals = lazy(() => import('../pages/Professionals').then(m => ({ default: m.Professionals })))
export const Services = lazy(() => import('../pages/Services').then(m => ({ default: m.Services })))
export const WorkingHours = lazy(() => import('../pages/WorkingHours').then(m => ({ default: m.WorkingHours })))
export const Imports = lazy(() => import('../pages/Imports').then(m => ({ default: m.Imports })))
export const AppointmentLinks = lazy(() => import('../pages/AppointmentLinks').then(m => ({ default: m.AppointmentLinks })))
export const AppointmentNotes = lazy(() => import('../pages/AppointmentNotes').then(m => ({ default: m.AppointmentNotes })))
export const Subscription = lazy(() => import('../pages/Subscription').then(m => ({ default: m.Subscription })))
export const Admin = lazy(() => import('../pages/Admin').then(m => ({ default: m.Admin })))
export const AdminAccountDetails = lazy(() => import('../pages/AdminAccountDetails').then(m => ({ default: m.AdminAccountDetails })))
export const Profile = lazy(() => import('../pages/Profile').then(m => ({ default: m.Profile })))
export const Settings = lazy(() => import('../pages/Settings').then(m => ({ default: m.Settings })))
export const CompanySettings = lazy(() => import('../pages/CompanySettings').then(m => ({ default: m.CompanySettings })))
export const Vitrine = lazy(() => import('../legacy/pages/Vitrine').then(m => ({ default: m.Vitrine })))
export const AnamneseTemplates = lazy(() => import('../pages/AnamneseTemplates').then(m => ({ default: m.AnamneseTemplates })))
export const PatientProfile = lazy(() => import('../pages/PatientProfile').then(m => ({ default: m.PatientProfile })))
export const MealPlanBuilder         = lazy(() => import('../pages/MealPlanBuilder'))
export const MealPlanTemplates       = lazy(() => import('../legacy/pages/MealPlanTemplates'))
export const MealPlanTemplateBuilder = lazy(() => import('../pages/MealPlanTemplateBuilder'))
export const CoachingDashboard = lazy(() => import('../legacy/pages/CoachingDashboard').then(m => ({ default: m.CoachingDashboard })))
export const WhatsappGroups = lazy(() => import('../pages/WhatsappGroups').then(m => ({ default: m.WhatsappGroups })))
export const WhatsappConversations = lazy(() => import('../pages/WhatsappConversations').then(m => ({ default: m.WhatsappConversations })))
export const Products = lazy(() => import('../pages/Products').then(m => ({ default: m.Products })))
export const EnglishLearning  = lazy(() => import('../pages/EnglishLearning').then(m => ({ default: m.EnglishLearning })))
export const PersonalDashboard = lazy(() => import('../pages/PersonalDashboard').then(m => ({ default: m.PersonalDashboard })))
export const KnowledgeBase = lazy(() => import('../pages/KnowledgeBase').then(m => ({ default: m.KnowledgeBase })))

const baseProtectedRoutes = [
  { path: '/',                              element: SELLER_MODE ? SellerDashboard : Dashboard },
  { path: '/legacy/dashboard',              element: Dashboard },
  { path: '/me',                            element: PersonalDashboard },
  { path: '/transactions',                  element: Transactions },
  { path: '/contacts',                      element: Contacts },
  { path: '/contacts/:id',                  element: PatientProfile },
  { path: '/coaching',                      element: CoachingDashboard },
  { path: '/whatsapp-groups',               element: WhatsappGroups },
  { path: '/whatsapp-conversations',        element: WhatsappConversations },
  { path: '/products',                      element: Products },
  { path: '/english',                       element: EnglishLearning },
  { path: '/learn',                         element: KnowledgeBase },
  { path: '/contacts/:contactId/meal-plans/:planId', element: MealPlanBuilder },
  { path: '/meal-plan-templates',                   element: MealPlanTemplates },
  { path: '/meal-plan-templates/:templateId',        element: MealPlanTemplateBuilder },
  { path: '/appointments',                  element: Appointments },
  { path: '/appointment-links',             element: AppointmentLinks },
  { path: '/appointment-notes',             element: AppointmentNotes },
  { path: '/professionals',                 element: Professionals },
  { path: '/services',                      element: Services },
  { path: '/working-hours',                 element: WorkingHours },
  { path: '/reports',                       element: FinancialReports },
  { path: '/commissions',                   element: Commissions },
  { path: '/imports',                       element: Imports },
  { path: '/document-templates',            element: DocumentTemplates },
  { path: '/document-templates/:type/new',  element: DocumentTemplateForm },
  { path: '/document-templates/:type/:id/edit', element: DocumentTemplateForm },
  { path: '/subscription',                  element: Subscription },
  { path: '/admin',                         element: Admin },
  { path: '/admin/accounts/:id',            element: AdminAccountDetails },
  { path: '/profile',                       element: Profile },
  { path: '/settings',                      element: Settings },
  { path: '/company-settings',              element: CompanySettings },
  { path: '/vitrine',                       element: Vitrine },
  { path: '/anamnese',                      element: AnamneseTemplates },
  {
    path: '/reconciliations',
    element: lazy(() => Promise.resolve({
      default: () => (
        <div className="p-8 text-center text-gray-500">Página de Conciliações em desenvolvimento</div>
      )
    }))
  },
]

// Modo enxuto de coaching: mantém apenas as rotas essenciais.
// A home (/) é tratada pelo Root/NutriRoot que redireciona para /coaching.
const sellerDisabledPaths = new Set([
  '/contacts',
  '/contacts/:id',
  '/contacts/:contactId/meal-plans/:planId',
  '/reports',
])

function SellerRedirect() {
  return <Navigate to="/" replace />
}

export const protectedRoutes = COACHING_ONLY
  ? baseProtectedRoutes.filter(r => r.path !== '/' && COACHING_ONLY_ROUTES.includes(r.path))
  : SELLER_MODE && !PERSONAL_MODE
    ? baseProtectedRoutes.map(route => sellerDisabledPaths.has(route.path) ? { ...route, element: SellerRedirect } : route)
    : baseProtectedRoutes
