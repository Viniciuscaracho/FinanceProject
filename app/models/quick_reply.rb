# frozen_string_literal: true

# == Schema Information
#
# Table name: quick_replies
#
#  id            :bigint           not null, primary key
#  body          :text
#  keywords      :string           default([]), not null, is an Array
#  show_in_store :boolean          default(TRUE), not null
#  title         :string           not null
#  created_at    :datetime         not null
#  updated_at    :datetime         not null
#  account_id    :bigint           not null
#
# Indexes
#
#  index_quick_replies_on_account_id  (account_id)
#
# Foreign Keys
#
#  fk_rails_...  (account_id => accounts.id)
#
# Resposta padrão da vendedora para um tipo de dúvida: texto, imagem ou os
# dois. As palavras-chave dizem quando sugerir na conversa.
class QuickReply < ApplicationRecord
  MAX_PER_ACCOUNT = 50
  MAX_IMAGE_SIZE = 5.megabytes
  IMAGE_TYPES = %w[image/jpeg image/png image/webp].freeze

  acts_as_tenant :account

  # O texto fica cifrado no banco; título, palavras e imagem não.
  encrypts :body

  belongs_to :account
  has_one_attached :image

  before_validation :normalize

  validates :title, presence: true, length: { maximum: 60 }
  # 1024 é o limite de legenda de imagem no WhatsApp.
  validates :body, length: { maximum: 1000 }
  validates :keywords, length: { maximum: 20 }
  validate :has_content
  validate :without_restricted_products
  validate :account_limit, on: :create

  # Respostas cujas palavras aparecem no texto, a que mais casou primeiro.
  def self.matching(replies, text)
    said = fold(text)
    scored = replies.map do |reply|
      score = reply.keywords.count { |word| said.match?(/(?<![a-z0-9])#{Regexp.escape(fold(word))}s?(?![a-z0-9])/) }
      [reply, score]
    end
    scored.select { |_, score| score.positive? }.sort_by { |_, score| -score }.map(&:first)
  end

  # A partir deste tamanho o texto é reconhecido mesmo no meio de outro.
  MIN_EMBEDDED_LENGTH = 20

  # Troca o texto de respostas prontas por um marcador com o título, para que
  # ele não vá para a IA. Compara o conteúdo porque o eco do WhatsApp e o
  # "copiar e colar" chegam sem marca nenhuma.
  def self.redact(replies, text)
    replies.sort_by { |r| -r.body.to_s.length }.reduce(text.to_s.squish) do |said, reply|
      body = reply.body.to_s.squish
      next said if body.blank?

      marker = sent_marker(reply.title)
      next marker if said == body

      body.length < MIN_EMBEDDED_LENGTH ? said : said.gsub(body) { marker }
    end
  end

  def self.sent_marker(title)
    "[resposta pronta enviada: #{title}]"
  end

  def self.fold(text)
    I18n.transliterate(text.to_s.downcase).squish
  end

  private

  def normalize
    self.title = title.to_s.strip
    self.body = body.to_s.strip.presence
    self.keywords = Array(keywords).map { |w| w.to_s.squish.downcase.first(40) }.reject(&:blank?).uniq
  end

  def has_content
    errors.add(:base, 'Escreva um texto ou envie uma imagem') if body.blank? && !image.attached?
  end


  def account_limit
    return unless account && QuickReply.where(account_id: account_id).count >= MAX_PER_ACCOUNT

    errors.add(:base, "O limite é de #{MAX_PER_ACCOUNT} respostas")
  end
end
