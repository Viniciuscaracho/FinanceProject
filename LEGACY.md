# Legado — Referência de Código

Este documento mapeia o código legado que permanece no projeto por limitação do autoloader do Rails (mover arquivos quebraria referências de namespace). O código é valioso como referência de padrões e regras de negócio para o novo foco: **vendedores de Monjauro**.

> **Regra:** nada aqui deve ser deletado sem decisão consciente. Para reativar uma feature, descomenta as rotas em `FrontEnd/src/config/routes.jsx` e `App.jsx`.

---

## Frontend

Pages movidas para `FrontEnd/src/pages/legacy/`:

| Page | Domínio |
|------|---------|
| `CoachingDashboard.jsx` | Coaching IA |
| `AthleteDashboard.jsx` | Coaching IA |
| `EnglishLearning.jsx` | Coaching IA |
| `KnowledgeBase.jsx` | Coaching IA |
| `LandingPageCoaching.jsx` | Coaching IA |
| `PersonalDashboard.jsx` | Coaching IA |
| `MealPlanBuilder.jsx` | Nutrição |
| `MealPlanTemplateBuilder.jsx` | Nutrição |
| `MealPlanTemplates.jsx` | Nutrição |
| `AnamneseTemplates.jsx` | Nutrição |
| `PatientProfile.jsx` | Nutrição |
| `PublicAnamneseForm.jsx` | Nutrição |
| `PublicMealPlan.jsx` | Nutrição |
| `PublicPatientDocument.jsx` | Nutrição |
| `NutritionistDirectory.jsx` | Nutrição / SEO |
| `NutritionistNearMe.jsx` | Nutrição / SEO |
| `NutritionistProfile.jsx` | Nutrição / SEO |
| `LandingPageNutri.jsx` | Nutrição |
| `Appointments.jsx` | Agendamento |
| `AppointmentManage.jsx` | Agendamento |
| `AppointmentLinks.jsx` | Agendamento |
| `AppointmentNotes.jsx` | Agendamento |
| `AppointmentReports.jsx` | Agendamento |
| `PublicAppointmentBooking.jsx` | Agendamento |
| `WorkingHours.jsx` | Agendamento |
| `Professionals.jsx` | Diretório |
| `Commissions.jsx` | Profissionais |
| `Vitrine.jsx` | Diretório |
| `PublicProfessionalProfile.jsx` | Diretório |
| `PublicReviewForm.jsx` | Avaliações |
| `PublicDiscover.jsx` | Diretório |
| `Services.jsx` | Catálogo de serviços |
| `OgImageTemplate.jsx` | SEO |
| `Imports.jsx` | Utilitário |

---

## Backend — Models (permanecem em `app/models/`)

### Coaching / IA
- `coaching_profile.rb`, `coaching_assessment.rb`, `coaching_insight.rb`
- `coaching_credit.rb`, `coaching_credit_wallet.rb`, `coaching_credit_transaction.rb`
- `english_card.rb`, `english_session.rb`
- `knowledge_node.rb`, `knowledge_edge.rb`
- `ai_token_usage.rb`
- `timeline_event.rb` (usado pelo coaching)

### Nutrição / Saúde
- `meal_plan.rb`, `meal_plan_day.rb`, `meal_food.rb`, `food.rb`, `meal.rb`
- `anamnese_template.rb`, `anamnese_response.rb`
- `patient_document.rb`, `patient_goal.rb`, `patient_note.rb`

### Agendamento
- `appointment.rb`, `appointment_link.rb`, `appointment_note.rb`, `appointment_commission.rb`

### Fiscal / Documentos
- `invoice.rb`, `invoice_line.rb`, `invoice_template.rb`
- `national_service_code.rb`, `nbs_code.rb`
- `company_nfse_config.rb`, `service_nfse_config.rb`
- `contract.rb`, `contract_template.rb`
- `document_template.rb`, `receipt_template.rb`
- `zero_paper_item.rb`

### Profissionais / Diretório
- `review.rb`, `feedback.rb`, `help_user.rb`
- `medium_article.rb`, `youtube_video.rb`
- `professional_commission.rb`, `professional_document_template.rb`
- `referral_code.rb`, `domain.rb`, `person.rb`
- `business_sector.rb`, `sector_activity.rb`, `segment.rb`
- `cost_center.rb`, `exchange_rate.rb`
- `bank.rb`, `bank_account.rb`, `address.rb`, `city.rb`, `state.rb`
- `cnae.rb`, `secondary_cnae.rb`

---

## Backend — Services (permanecem em `app/services/`)

| Pasta | Domínio |
|-------|---------|
| `app/services/coaching/` | Coaching IA |
| `app/services/english/` | English learning |
| `app/services/appointments/` | Agendamento |
| `app/services/appointment_webhooks/` | Agendamento |
| `app/services/meal_plans/` | Nutrição |
| `app/services/foods/` | Nutrição |
| `app/services/documents/` | Documentos / NFS-e |
| `app/services/invoices/` | Fiscal |
| `app/services/barber_management/` | Legado barbearia |
| `app/services/google_calendar/` | Google Calendar |

---

## Backend — Jobs (permanecem em `app/jobs/`)

- `coaching_alerts_job.rb`, `app/jobs/coaching/`
- `appointment_billing_notifications_job.rb`
- `appointment_reminder_job.rb`
- `google_calendar_sync_job.rb`
- `feedback_deliver_job.rb`

---

## Rake Tasks

Movidas para `lib/tasks/legacy/`:
- `foods.rake`, `demo_data.rake`, `simulate_chatbot.rake`, `auto_annotate_models.rake`

Movidas para `lib/tasks/legacy/meta_ads/`:
- Todos os `meta_ads_*.rb` (campanhas específicas de Meta Ads)

---

## Arquivos Soltos

Movidos para `legacy/` (raiz):
- `demo-maj-emagrecedores.html`, `update_colors.py`, `update_colors2.py`
