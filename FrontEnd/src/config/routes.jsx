import { lazy } from 'react'
import { Navigate } from 'react-router-dom'
import { PERSONAL_MODE, SELLER_MODE } from './featureFlags'

// LandingPage — eager (primeira tela para usuários não autenticados)
export { LandingPage } from '../pages/LandingPage'
export const SellerLandingPage = lazy(() => import('../pages/SellerLandingPage').then(m => ({ default: m.SellerLandingPage })))

// ─── Páginas públicas ativas ───────────────────────────────────────────────
// [LEGACY] export const PublicAppointmentBooking = lazy(() => import('../pages/legacy/PublicAppointmentBooking').then(m => ({ default: m.PublicAppointmentBooking })))
// [LEGACY] export const AppointmentManage = lazy(() => import('../pages/legacy/AppointmentManage').then(m => ({ default: m.AppointmentManage })))
// [LEGACY] export const PublicDiscover = lazy(() => import('../pages/legacy/PublicDiscover').then(m => ({ default: m.PublicDiscover })))
// [LEGACY] export const PublicProfessionalProfile = lazy(() => import('../pages/legacy/PublicProfessionalProfile').then(m => ({ default: m.PublicProfessionalProfile })))
// [LEGACY] export const PublicAnamneseForm = lazy(() => import('../pages/legacy/PublicAnamneseForm').then(m => ({ default: m.PublicAnamneseForm })))
// [LEGACY] export const PublicPatientDocument = lazy(() => import('../pages/legacy/PublicPatientDocument').then(m => ({ default: m.PublicPatientDocument })))

// ─── Páginas protegidas ativas (vendedores de Monjauro) ────────────────────
export const SellerDashboard    = lazy(() => import('../pages/SellerDashboard').then(m => ({ default: m.SellerDashboard })))
export const Transactions       = lazy(() => import('../pages/Transactions').then(m => ({ default: m.Transactions })))
export const Contacts           = lazy(() => import('../pages/Contacts').then(m => ({ default: m.Contacts })))
export const FinancialReports   = lazy(() => import('../pages/FinancialReports').then(m => ({ default: m.FinancialReports })))
export const StoreAdmin         = lazy(() => import('../pages/StoreAdmin').then(m => ({ default: m.StoreAdmin })))
export const PublicStore        = lazy(() => import('../pages/PublicStore').then(m => ({ default: m.PublicStore })))
export const PublicStoreOrder   = lazy(() => import('../pages/PublicStoreOrder').then(m => ({ default: m.PublicStoreOrder })))
export const QuickReplies       = lazy(() => import('../pages/QuickReplies').then(m => ({ default: m.QuickReplies })))
export const Creatives          = lazy(() => import('../pages/Creatives').then(m => ({ default: m.Creatives })))
export const ScheduledMessages  = lazy(() => import('../pages/ScheduledMessages').then(m => ({ default: m.ScheduledMessages })))
export const Products           = lazy(() => import('../pages/Products').then(m => ({ default: m.Products })))
export const WhatsappGroups     = lazy(() => import('../pages/WhatsappGroups').then(m => ({ default: m.WhatsappGroups })))
export const WhatsappConversations = lazy(() => import('../pages/WhatsappConversations').then(m => ({ default: m.WhatsappConversations })))
export const Subscription       = lazy(() => import('../pages/Subscription').then(m => ({ default: m.Subscription })))
export const Admin              = lazy(() => import('../pages/Admin').then(m => ({ default: m.Admin })))
export const AdminAccountDetails = lazy(() => import('../pages/AdminAccountDetails').then(m => ({ default: m.AdminAccountDetails })))
export const Profile            = lazy(() => import('../pages/Profile').then(m => ({ default: m.Profile })))
export const Settings           = lazy(() => import('../pages/Settings').then(m => ({ default: m.Settings })))
export const CompanySettings    = lazy(() => import('../pages/CompanySettings').then(m => ({ default: m.CompanySettings })))

// ─── Legado — mantido como referência em pages/legacy/, não roteado ────────
// [LEGACY] export const Dashboard = lazy(() => import('../pages/legacy/Dashboard').then(m => ({ default: m.Dashboard })))
// [LEGACY] export const Appointments = lazy(() => import('../pages/legacy/Appointments').then(m => ({ default: m.Appointments })))
// [LEGACY] export const AppointmentLinks = lazy(() => import('../pages/legacy/AppointmentLinks').then(m => ({ default: m.AppointmentLinks })))
// [LEGACY] export const AppointmentNotes = lazy(() => import('../pages/legacy/AppointmentNotes').then(m => ({ default: m.AppointmentNotes })))
// [LEGACY] export const Professionals = lazy(() => import('../pages/legacy/Professionals').then(m => ({ default: m.Professionals })))
// [LEGACY] export const Services = lazy(() => import('../pages/legacy/Services').then(m => ({ default: m.Services })))
// [LEGACY] export const WorkingHours = lazy(() => import('../pages/legacy/WorkingHours').then(m => ({ default: m.WorkingHours })))
// [LEGACY] export const Commissions = lazy(() => import('../pages/legacy/Commissions').then(m => ({ default: m.Commissions })))
// [LEGACY] export const Imports = lazy(() => import('../pages/legacy/Imports').then(m => ({ default: m.Imports })))
// [LEGACY] export const DocumentTemplates = lazy(() => import('../pages/legacy/DocumentTemplates').then(m => ({ default: m.DocumentTemplates })))
// [LEGACY] export const DocumentTemplateForm = lazy(() => import('../pages/legacy/DocumentTemplateForm').then(m => ({ default: m.DocumentTemplateForm })))
// [LEGACY] export const Vitrine = lazy(() => import('../pages/legacy/Vitrine').then(m => ({ default: m.Vitrine })))
// [LEGACY] export const AnamneseTemplates = lazy(() => import('../pages/legacy/AnamneseTemplates').then(m => ({ default: m.AnamneseTemplates })))
// [LEGACY] export const PatientProfile = lazy(() => import('../pages/legacy/PatientProfile').then(m => ({ default: m.PatientProfile })))
// [LEGACY] export const MealPlanBuilder = lazy(() => import('../pages/legacy/MealPlanBuilder'))
// [LEGACY] export const MealPlanTemplates = lazy(() => import('../pages/legacy/MealPlanTemplates'))
// [LEGACY] export const MealPlanTemplateBuilder = lazy(() => import('../pages/legacy/MealPlanTemplateBuilder'))
// [LEGACY] export const CoachingDashboard = lazy(() => import('../pages/legacy/CoachingDashboard').then(m => ({ default: m.CoachingDashboard })))
// [LEGACY] export const EnglishLearning = lazy(() => import('../pages/legacy/EnglishLearning').then(m => ({ default: m.EnglishLearning })))
// [LEGACY] export const PersonalDashboard = lazy(() => import('../pages/legacy/PersonalDashboard').then(m => ({ default: m.PersonalDashboard })))
// [LEGACY] export const KnowledgeBase = lazy(() => import('../pages/legacy/KnowledgeBase').then(m => ({ default: m.KnowledgeBase })))

const baseProtectedRoutes = [
  // ─── Ativas ──────────────────────────────────────────────────────────────
  { path: '/',                    element: SellerDashboard },
  { path: '/transactions',        element: Transactions },
  { path: '/contacts',            element: Contacts },
  { path: '/products',            element: Products },
  { path: '/store',               element: StoreAdmin },
  { path: '/quick-replies',       element: QuickReplies },
  { path: '/scheduled-messages',  element: ScheduledMessages },
  { path: '/creatives',           element: Creatives },
  { path: '/whatsapp-groups',     element: WhatsappGroups },
  { path: '/whatsapp-conversations', element: WhatsappConversations },
  { path: '/reports',             element: FinancialReports },
  { path: '/subscription',        element: Subscription },
  { path: '/admin',               element: Admin },
  { path: '/admin/accounts/:id',  element: AdminAccountDetails },
  { path: '/profile',             element: Profile },
  { path: '/settings',            element: Settings },
  { path: '/company-settings',    element: CompanySettings },
  {
    path: '/reconciliations',
    element: lazy(() => Promise.resolve({
      default: () => (
        <div className="p-8 text-center text-gray-500">Página em desenvolvimento</div>
      )
    }))
  },

  // ─── Legado — comentado, mantido como referência ──────────────────────────
  // [LEGACY] { path: '/legacy/dashboard',              element: Dashboard },
  // [LEGACY] { path: '/me',                            element: PersonalDashboard },
  // [LEGACY] { path: '/contacts/:id',                  element: PatientProfile },
  // [LEGACY] { path: '/coaching',                      element: CoachingDashboard },
  // [LEGACY] { path: '/english',                       element: EnglishLearning },
  // [LEGACY] { path: '/learn',                         element: KnowledgeBase },
  // [LEGACY] { path: '/contacts/:contactId/meal-plans/:planId', element: MealPlanBuilder },
  // [LEGACY] { path: '/meal-plan-templates',           element: MealPlanTemplates },
  // [LEGACY] { path: '/meal-plan-templates/:templateId', element: MealPlanTemplateBuilder },
  // [LEGACY] { path: '/appointments',                  element: Appointments },
  // [LEGACY] { path: '/appointment-links',             element: AppointmentLinks },
  // [LEGACY] { path: '/appointment-notes',             element: AppointmentNotes },
  // [LEGACY] { path: '/professionals',                 element: Professionals },
  // [LEGACY] { path: '/services',                      element: Services },
  // [LEGACY] { path: '/working-hours',                 element: WorkingHours },
  // [LEGACY] { path: '/commissions',                   element: Commissions },
  // [LEGACY] { path: '/imports',                       element: Imports },
  // [LEGACY] { path: '/document-templates',            element: DocumentTemplates },
  // [LEGACY] { path: '/document-templates/:type/new',  element: DocumentTemplateForm },
  // [LEGACY] { path: '/document-templates/:type/:id/edit', element: DocumentTemplateForm },
  // [LEGACY] { path: '/vitrine',                       element: Vitrine },
  // [LEGACY] { path: '/anamnese',                      element: AnamneseTemplates },
]

function SellerRedirect() {
  return <Navigate to="/" replace />
}

export const protectedRoutes = baseProtectedRoutes
