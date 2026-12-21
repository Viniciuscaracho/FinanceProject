# frozen_string_literal: true

# == Schema Information
#
# Product é um subtipo STI de Offer (tabela `offers`, coluna `type`),
# reaproveitando preço/moeda/unidade já existentes. Campos próprios
# (adicionados em 20261216160000_add_auto_reply_fields_to_offers.rb):
#
#  auto_reply_text :text    — texto enviado junto com a foto quando o
#                              tópico é identificado numa pergunta do grupo
#  keywords        :string  — array de palavras-chave que disparam o match
#                              (ex.: ["retatrutida", "reta"])
#  stock_quantity  :integer — estoque simples (sem variação)
#
# A correspondência pergunta → produto e o envio automático em si ainda não
# existem — isso é o próximo passo (agente de IA). Este model é só o
# catálogo: o "lugar pra colocar a imagem e o texto" de cada tópico.
class Product < Offer
  include Discardable

  has_one_attached :image

  monetize :cost_price_cents, with_model_currency: :currency
  monetize :selling_price_cents, with_model_currency: :currency

  validates :name, presence: true
  validates :stock_quantity, numericality: { greater_than_or_equal_to: 0 }, allow_nil: true
  validates :cost_price_cents, numericality: { greater_than_or_equal_to: 0, less_than_or_equal_to: 999_999_999_999 }, allow_blank: true
  validates :selling_price_cents, numericality: { greater_than_or_equal_to: 0, less_than_or_equal_to: 999_999_999_999 }, allow_blank: true

  scope :in_stock, -> { where('stock_quantity > 0') }

  def selling_price_cents=(value)
    super(TransactionsHelper.parse_str_to_cents(value: value.presence || 0))
  end

  def keywords=(value)
    super(Array(value).map { |k| k.to_s.strip.downcase }.reject(&:blank?).uniq)
  end
end
