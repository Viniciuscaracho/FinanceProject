# == Schema Information
#
# Table name: coaching_assessments
#
#  id                 :bigint           not null, primary key
#  arm_cm             :decimal(5, 1)
#  assessed_on        :date             not null
#  assessment_type    :string           default("monthly"), not null
#  blood_pressure     :string
#  body_fat_pct       :decimal(4, 1)
#  chest_cm           :decimal(5, 1)
#  energy_score       :integer
#  hip_cm             :decimal(5, 1)
#  motivation_score   :integer
#  muscle_mass_kg     :decimal(5, 2)
#  notes              :text
#  plank_seconds      :decimal(6, 1)
#  push_up_reps       :integer
#  resting_hr_bpm     :integer
#  sleep_score        :integer
#  squat_reps         :integer
#  stress_score       :integer
#  thigh_cm           :decimal(5, 1)
#  visceral_fat_index :decimal(4, 1)
#  vo2max_estimate    :decimal(4, 1)
#  waist_cm           :decimal(5, 1)
#  weight_kg          :decimal(5, 2)
#  created_at         :datetime         not null
#  updated_at         :datetime         not null
#  account_id         :bigint           not null
#  account_user_id    :bigint
#  contact_id         :bigint           not null
#
# Indexes
#
#  idx_coaching_assessments_contact_timeline                 (account_id,contact_id,assessed_on)
#  index_coaching_assessments_on_account_id                  (account_id)
#  index_coaching_assessments_on_account_id_and_assessed_on  (account_id,assessed_on)
#  index_coaching_assessments_on_account_user_id             (account_user_id)
#  index_coaching_assessments_on_contact_id                  (contact_id)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#  fk_rails_...  (account_user_id => account_users.id)
#  fk_rails_...  (contact_id => people.id)
#
class CoachingAssessment < ApplicationRecord
  belongs_to :account
  belongs_to :contact, foreign_key: :contact_id, class_name: 'Person'
  belongs_to :account_user, optional: true

  TYPES = %w[initial monthly quarterly annual custom].freeze

  validates :assessed_on,     presence: true
  validates :assessment_type, inclusion: { in: TYPES }

  scope :chronological, -> { order(assessed_on: :asc) }
end
