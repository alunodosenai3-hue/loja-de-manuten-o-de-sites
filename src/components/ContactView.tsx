import { useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react';
import type { StoreData } from '../types/store';
import { buildWhatsappUrl, isSafeHref } from '../utils/storeHelpers';
import { getSiteTexts } from '../utils/siteTexts';

interface ContactViewProps {
  store: StoreData;
}

export function ContactView({ store }: ContactViewProps) {
  const { contact } = store;
  const texts = getSiteTexts(store);
  const whatsappUrl = buildWhatsappUrl(contact.whatsappNumber, contact.whatsappMessage);
  const activeSocials = contact.socialLinks.filter((s) => s.active && isSafeHref(s.url));

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = (await res.json()) as { ok?: boolean; message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || 'Não foi possível enviar sua mensagem.');
      } else {
        setSuccess(data.message || 'Mensagem enviada com sucesso!');
        setName('');
        setEmail('');
        setPhone('');
        setSubject('');
        setMessage('');
      }
    } catch {
      setError('Erro de conexão ao enviar a mensagem. Tente novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      <div className="pb-6 border-b border-[#E8DFD1]">
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#1F1C18]">
          {texts.contactPageTitle}
        </h1>
        <p className="mt-2 text-base text-[#5A5248] max-w-2xl">
          {texts.contactPageSubtitle}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Contact Details */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-[#E8DFD1] p-6 space-y-5">
            <h2 className="font-display text-xl font-bold text-[#1F1C18]">
              {texts.contactInfoTitle}
            </h2>

            <dl className="space-y-4 text-sm text-[#4A433A]">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#D97706] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-[#1F1C18]">Endereço</dt>
                  <dd className="mt-0.5">
                    {contact.address || 'Ainda não informado — configure em Administração > Contatos'}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-[#D97706] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-[#1F1C18]">Telefone</dt>
                  <dd className="mt-0.5">
                    {contact.phone ? (
                      <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="text-[#0284C7] hover:underline">
                        {contact.phone}
                      </a>
                    ) : (
                      'Ainda não informado'
                    )}
                  </dd>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-[#D97706] mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <dt className="font-semibold text-[#1F1C18]">E-mail</dt>
                  <dd className="mt-0.5 break-all">
                    {contact.email ? (
                      <a href={`mailto:${contact.email}`} className="text-[#0284C7] hover:underline">
                        {contact.email}
                      </a>
                    ) : (
                      'Ainda não informado'
                    )}
                  </dd>
                </div>
              </div>

              {contact.businessHours && (
                <div className="flex items-start gap-3">
                  <Clock className="w-5 h-5 text-[#D97706] mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <dt className="font-semibold text-[#1F1C18]">Horário de atendimento</dt>
                    <dd className="mt-0.5">{contact.businessHours}</dd>
                  </div>
                </div>
              )}
            </dl>

            <div className="pt-2">
              {whatsappUrl ? (
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0284C7] hover:bg-[#0369A1] text-white font-semibold text-sm transition-colors"
                >
                  <MessageCircle className="w-4 h-4" aria-hidden="true" />
                  <span>{contact.whatsappButtonText || 'Conversar pelo WhatsApp'}</span>
                </a>
              ) : (
                <div className="rounded-xl bg-[#FFFBEB] border border-[#F59E0B]/40 p-3.5 text-xs text-[#4A433A]">
                  O botão direto de WhatsApp será ativado automaticamente assim que o número for cadastrado em <strong>Administração &gt; Contatos</strong>.
                </div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E8DFD1] p-6 space-y-3">
            <h2 className="font-display text-lg font-bold text-[#1F1C18]">{texts.contactSocialTitle}</h2>
            {activeSocials.length > 0 ? (
              <ul className="space-y-2.5">
                {activeSocials.map((social) => (
                  <li key={social.id}>
                    <a
                      href={social.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 text-sm font-medium text-[#0284C7] hover:underline"
                    >
                      <ExternalLink className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>{social.label || social.platform}</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[#6E6559]">
                Nenhum perfil social informado até o momento.
              </p>
            )}
          </div>
        </div>

        {/* Functional Contact Form */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E8DFD1] p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold text-[#1F1C18]">
            {texts.contactFormTitle}
          </h2>
          <p className="mt-1 text-sm text-[#5A5248]">
            {texts.contactFormSubtitle}
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-name" className="block text-sm font-medium text-[#1F1C18] mb-1">
                  Nome completo *
                </label>
                <input
                  id="contact-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm text-[#1F1C18]"
                  placeholder="Seu nome"
                />
              </div>

              <div>
                <label htmlFor="contact-email" className="block text-sm font-medium text-[#1F1C18] mb-1">
                  E-mail *
                </label>
                <input
                  id="contact-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm text-[#1F1C18]"
                  placeholder="voce@exemplo.com"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="contact-phone" className="block text-sm font-medium text-[#1F1C18] mb-1">
                  Telefone / WhatsApp
                </label>
                <input
                  id="contact-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm text-[#1F1C18]"
                  placeholder="(71) 9..."
                />
              </div>

              <div>
                <label htmlFor="contact-subject" className="block text-sm font-medium text-[#1F1C18] mb-1">
                  Assunto
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm text-[#1F1C18]"
                  placeholder="Ex.: Orçamento para criação de site"
                />
              </div>
            </div>

            <div>
              <label htmlFor="contact-message" className="block text-sm font-medium text-[#1F1C18] mb-1">
                Mensagem *
              </label>
              <textarea
                id="contact-message"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#E8DFD1] bg-[#FFFCF7] text-sm text-[#1F1C18]"
                placeholder="Escreva sua dúvida ou solicitação..."
              />
            </div>

            {error && (
              <div role="alert" className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
                {error}
              </div>
            )}

            {success && (
              <div role="status" className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{success}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#F59E0B] hover:bg-[#D97706] disabled:opacity-60 text-[#1F1C18] font-semibold text-sm transition-colors"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
              <span>{submitting ? 'Enviando...' : texts.contactFormSubmitText}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
