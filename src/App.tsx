import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  Store,
  Smartphone,
  ShieldCheck,
  Clock,
  FileText,
  Maximize2,
  UserPlus,
  QrCode,
  Wallet,
  Quote,
  ExternalLink,
  User,
} from 'lucide-react';
import { RegistrationModal, LeadSubmission } from './components/RegistrationModal';
import { EarningsSimulator } from './components/EarningsSimulator';
import { PortalPanel } from './components/PortalPanel';
import { getSavedSession, SessionAccount } from './utils/authHelper';
import {
  initVisitorTracking,
  trackVisitorClick,
  updateVisitorPage,
  describeClickedElement,
} from './utils/visitorTracker';
import { MercadoLivreLogo } from './components/MercadoLivreLogo';
import heroImageBundled from './assets/images/hero_ponto_coleta_1793587343994.jpg';
import scannerImageBundled from './assets/images/app_scanner_workflow_1793587344394.jpg';

const HERO_IMAGE = heroImageBundled;
const SCANNER_IMAGE = scannerImageBundled;
const ML_LOGO_URL =
  'https://http2.mlstatic.com/frontend-assets/ml-web-navigation/ui-navigation/6.6.92/mercadolibre/logo-pt__large_plus.png';

interface FAQItem {
  question: string;
  answer: string;
}

const FAQS: FAQItem[] = [
  {
    question: 'Existe algum custo ou taxa para se tornar um Ponto de Coleta?',
    answer:
      'Não. O credenciamento é 100% gratuito. Você não paga taxa de adesão, mensalidade nem precisa comprar equipamentos caros — toda a gestão de leitura de pacotes é feita diretamente pelo aplicativo oficial no seu celular.',
  },
  {
    question: 'Quais são os requisitos mínimos para o meu estabelecimento?',
    answer:
      'Ter CNPJ ativo (inclusive MEI) ou CPF regularizado com comércio estabelecido, espaço seguro e coberto para armazenar os pacotes (a partir de 2m² ou prateleiras dedicadas), internet Wi-Fi ou 4G/5G e funcionamento em horário comercial regular.',
  },
  {
    question: 'Como e quando recebo o pagamento pelos pacotes?',
    answer:
      'Os valores referentes a cada pacote recebido, coletado ou entregue são contabilizados automaticamente na leitura do código QR pelo app e creditados diretamente na sua conta Mercado Pago conforme o ciclo quinzenal/mensal de fechamento.',
  },
  {
    question: 'Quanto tempo leva para meu ponto ser aprovado?',
    answer:
      'Após preencher o formulário de cadastro, nossa equipe de expansão logística analisa a demanda da sua microrregião e entra em contato por WhatsApp ou telefone em até 48 horas úteis para concluir a ativação.',
  },
  {
    question: 'Que tipos de pacotes vou receber na minha loja?',
    answer:
      'Você poderá atender três fluxos conforme seu espaço: compradores retirando encomendas perto de casa, clientes fazendo devoluções rápidas e vendedores locais postando suas vendas diárias do Mercado Livre.',
  },
];

export default function App() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentView, setCurrentView] = useState<'landing' | 'portal'>('landing');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [logoError, setLogoError] = useState(false);
  const [recentSubmissions, setRecentSubmissions] = useState<LeadSubmission[]>([]);
  const [session, setSession] = useState<SessionAccount | null>(() => getSavedSession());

  const activePageLabel = isModalOpen
    ? 'Modal de Cadastro'
    : currentView === 'portal'
    ? 'Área do Cliente'
    : 'Página Principal';

  useEffect(() => {
    if (session?.role === 'admin') return;

    void initVisitorTracking(activePageLabel);

    const handleDocumentClick = (e: MouseEvent) => {
      const label = describeClickedElement(e.target);
      trackVisitorClick(label, activePageLabel);
    };

    document.addEventListener('click', handleDocumentClick, { capture: true });
    return () => {
      document.removeEventListener('click', handleDocumentClick, { capture: true });
    };
  }, [session?.role, activePageLabel]);

  useEffect(() => {
    if (session?.role === 'admin') return;
    updateVisitorPage(activePageLabel);
  }, [session?.role, activePageLabel]);

  const handleOpenModal = (e?: React.MouseEvent) => {
    if (e) e.preventDefault();
    setIsModalOpen(true);
  };

  const handleSuccessSubmit = (lead: LeadSubmission) => {
    setRecentSubmissions((prev) => [lead, ...prev]);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#333333]">
      {/* Sticky Header - 3-Zone Top Bar Contract (No public mention of Admin) */}
      <header className="sticky top-0 z-40 bg-[#fff159] border-b border-black/5 shadow-[0_1px_3px_rgba(0,0,0,0.06)]">
        <div className="max-w-[1140px] mx-auto px-4 md:px-6 h-14 md:h-16 flex items-center justify-between gap-3 md:gap-8">
          {/* Zone 1: Brand Logo */}
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              setCurrentView('landing');
            }}
            className="flex items-center whitespace-nowrap shrink-0 focus:outline-none"
            aria-label="Mercado Livre - Ponto de Coleta"
          >
            {!logoError ? (
              <img
                src={ML_LOGO_URL}
                alt="Mercado Livre"
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="h-7 md:h-9 w-auto block"
              />
            ) : (
              <MercadoLivreLogo className="h-7 md:h-9 w-auto" />
            )}
          </a>

          {/* Zone 2: 5 Single-line Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#333333]/85">
            <a
              href="#vantagens"
              onClick={() => setCurrentView('landing')}
              className="hover:text-[#333333] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Vantagens
            </a>
            <a
              href="#simulador"
              onClick={() => setCurrentView('landing')}
              className="hover:text-[#333333] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Simulador
            </a>
            <a
              href="#como-funciona"
              onClick={() => setCurrentView('landing')}
              className="hover:text-[#333333] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Como Funciona
            </a>
            <a
              href="#duvidas"
              onClick={() => setCurrentView('landing')}
              className="hover:text-[#333333] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Dúvidas
            </a>
            <button
              type="button"
              onClick={() => setCurrentView(currentView === 'portal' ? 'landing' : 'portal')}
              className="hover:text-[#333333] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer font-semibold"
            >
              {session ? `Minha Conta (${session.nome.split(' ')[0]})` : 'Entrar'}
            </button>
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCurrentView('portal')}
              className="md:hidden text-xs font-bold text-[#333333] px-3 py-1.5 rounded-full bg-white/75 hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
            >
              {session ? 'Conta' : 'Entrar'}
            </button>
            <button
              type="button"
              onClick={handleOpenModal}
              className="text-xs md:text-sm font-bold text-[#333333] bg-white hover:bg-[#f8f8f8] px-3.5 md:px-4 py-2 rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.08)] transition-all cursor-pointer whitespace-nowrap shrink-0"
            >
              Cadastrar
            </button>
          </div>
        </div>
      </header>

      {currentView === 'portal' ? (
        <PortalPanel
          session={session}
          onSessionChange={setSession}
          onBackToSite={() => setCurrentView('landing')}
          onOpenNewRegistration={() => setIsModalOpen(true)}
        />
      ) : (
        /* Main Landing Content */
        <main className="flex-1">
          {/* Hero Section */}
          <section className="bg-gradient-to-b from-[#fff159] via-[#fff89e] to-white pt-10 pb-16 md:pt-16 md:pb-24">
            <div className="max-w-[1140px] mx-auto px-5 md:px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                {/* Left Column: Core Value Proposition & Primary CTA */}
                <div className="lg:col-span-6 text-center lg:text-left">
                  <p className="text-xs md:text-[13px] font-semibold text-[#333333]/80 mb-3">
                    Programa Oficial de Parceiros Logísticos · Rede de Agências Mercado Livre
                  </p>
                  <h1 className="text-[30px] sm:text-4xl md:text-[44px] font-extrabold text-[#333333] tracking-tight leading-[1.15] mb-4">
                    Seja um Ponto de Coleta
                  </h1>
                  <p className="text-[15px] md:text-[17px] text-[#555555] max-w-[480px] mx-auto lg:mx-0 mb-7 leading-relaxed">
                    Receba pacotes do Mercado Livre no seu estabelecimento e aumente seu movimento
                    diário com remuneração de <strong>R$ 3,00 a R$ 6,00 por pacote</strong> processado.
                  </p>

                  <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-3">
                    <button
                      type="button"
                      onClick={handleOpenModal}
                      className="w-full sm:w-auto sm:min-w-[260px] py-4 px-6 bg-[#3483fa] hover:bg-[#2968c8] text-white font-bold text-base rounded-[10px] btn-hero-pulse transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Quero ser ponto de coleta
                    </button>

                    <button
                      type="button"
                      onClick={() => setCurrentView('portal')}
                      className="w-full sm:w-auto py-3.5 px-5 bg-white/90 hover:bg-white text-[#333333] border border-black/15 font-bold text-sm rounded-[10px] transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      <User className="w-4 h-4 text-[#3483fa]" />
                      <span>{session ? 'Acessar Minha Conta' : 'Entrar na Minha Conta'}</span>
                    </button>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center justify-center lg:justify-start gap-x-3 gap-y-1 text-xs text-[#555555]">
                    <span>Sem taxa de adesão</span>
                    <span aria-hidden="true">·</span>
                    <span>Aprovação em até 48h</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#00a650]">Atendimento direto no WhatsApp</span>
                  </div>
                </div>

                {/* Right Column: High-Fidelity Partner Store Visual */}
                <div className="lg:col-span-6">
                  <div className="relative rounded-2xl overflow-hidden border border-black/10 shadow-[0_12px_36px_rgba(0,0,0,0.12)] bg-[#f5f5f5] aspect-video">
                    <img
                      src={HERO_IMAGE}
                      alt="Estabelecimento parceiro Ponto de Coleta Mercado Livre atendendo clientes"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.src.endsWith('/images/hero_ponto_coleta.jpg')) {
                          target.src = '/images/hero_ponto_coleta.jpg';
                        }
                      }}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-5 md:p-6">
                      <div className="text-white text-left">
                        <p className="text-xs font-medium text-[#fff159] mb-0.5">
                          Parceria para comércios de bairro
                        </p>
                        <p className="text-sm md:text-base font-bold leading-snug">
                          Transforme espaço ocioso da sua loja em fluxo constante de novos clientes
                          e receita recorrente.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Stats Row - Overlapping Hero identical to mercadolivrecoleta.vercel.app */}
          <div className="-mt-8 md:-mt-12 pb-10 md:pb-14 relative z-10">
            <div className="max-w-[980px] mx-auto px-5 md:px-6">
              <div className="bg-white rounded-2xl shadow-[0_4px_20px_rgba(0,0,0,0.09)] border border-[#e0e0e0] grid grid-cols-1 md:grid-cols-3 overflow-hidden">
                <div className="text-center py-6 px-4 border-b md:border-b-0 md:border-r border-[#e0e0e0]">
                  <div className="text-2xl md:text-[28px] font-extrabold text-[#3483fa] font-mono-num">
                    12.000+
                  </div>
                  <div className="text-xs text-[#666666] mt-1 font-medium">
                    Pontos ativos no Brasil
                  </div>
                </div>
                <div className="text-center py-6 px-4 border-b md:border-b-0 md:border-r border-[#e0e0e0]">
                  <div className="text-2xl md:text-[28px] font-extrabold text-[#3483fa] font-mono-num">
                    5.500+
                  </div>
                  <div className="text-xs text-[#666666] mt-1 font-medium">Cidades atendidas</div>
                </div>
                <div className="text-center py-6 px-4">
                  <div className="text-2xl md:text-[28px] font-extrabold text-[#3483fa] font-mono-num">
                    R$ 3 a 6
                  </div>
                  <div className="text-xs text-[#666666] mt-1 font-medium">Por pacote*</div>
                </div>
              </div>
            </div>
          </div>

          {/* Active Registration Status Banner */}
          {recentSubmissions.length > 0 && (
            <section id="status-credenciamento" className="pb-8">
              <div className="max-w-[980px] mx-auto px-5 md:px-6">
                <div className="bg-[#f0faf4] border border-[#b7e4c7] rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <CheckCircle2 className="w-6 h-6 text-[#00a650] shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-bold text-[#1b4332]">
                        Solicitação de Credenciamento Recebida ({recentSubmissions[0].protocol})
                      </h3>
                      <p className="text-xs text-[#2d6a4f] mt-0.5">
                        Responsável: <strong>{recentSubmissions[0].nomeResponsavel}</strong> ·{' '}
                        {recentSubmissions[0].endereco} · Em análise pela equipe regional (prazo até
                        48h).
                      </p>
                    </div>
                  </div>
                  <div className="text-xs font-bold text-[#00a650] whitespace-nowrap shrink-0 flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-full border border-[#a3e6be]">
                    <span className="w-2 h-2 rounded-full bg-[#00a650] animate-pulse"></span>
                    <span>Retorno em até 48h no WhatsApp</span>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Benefits Section (#vantagens) */}
          <section id="vantagens" className="py-12 md:py-20">
            <div className="max-w-[980px] mx-auto px-5 md:px-6">
              <h2 className="text-xl md:text-[28px] font-extrabold text-center text-[#333333] mb-1.5">
                Por que ser ponto de coleta?
              </h2>
              <p className="text-[13px] md:text-[15px] text-[#666666] text-center max-w-[520px] mx-auto mb-8 md:mb-10">
                Vantagens reais para o seu comércio crescer sem custos fixos adicionais
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
                <div className="bg-white border border-[#e0e0e0] rounded-xl p-5 md:p-6 flex items-start gap-3.5 hover:border-[#3483fa]/50 transition-colors">
                  <CheckCircle2 className="w-6 h-6 text-[#00a650] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-[15px] font-bold text-[#333333] mb-1">Mais movimento</h3>
                    <p className="text-[13px] text-[#666666] leading-relaxed">
                      Cliente que busca pedido ou posta encomenda conhece sua loja e pode comprar no
                      seu local.
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#e0e0e0] rounded-xl p-5 md:p-6 flex items-start gap-3.5 hover:border-[#3483fa]/50 transition-colors">
                  <CheckCircle2 className="w-6 h-6 text-[#00a650] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-[15px] font-bold text-[#333333] mb-1">Sem investimento</h3>
                    <p className="text-[13px] text-[#666666] leading-relaxed">
                      Você recebe e entrega pacotes usando apenas seu celular, sem comprar estoque
                      ou maquinário.
                    </p>
                  </div>
                </div>

                <div className="bg-white border border-[#e0e0e0] rounded-xl p-5 md:p-6 flex items-start gap-3.5 hover:border-[#3483fa]/50 transition-colors">
                  <CheckCircle2 className="w-6 h-6 text-[#00a650] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-[15px] font-bold text-[#333333] mb-1">Marca conhecida</h3>
                    <p className="text-[13px] text-[#666666] leading-relaxed">
                      Parceria oficial com o Mercado Livre destaca seu ponto no mapa e aumenta a
                      credibilidade.
                    </p>
                  </div>
                </div>
              </div>

              {/* Attributable Partner Testimonials */}
              <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                <div className="bg-[#fafafa] border border-[#e8e8e8] rounded-xl p-5 flex flex-col justify-between">
                  <div className="flex items-start gap-3 mb-3">
                    <Quote className="w-5 h-5 text-[#3483fa] shrink-0 mt-0.5" />
                    <p className="text-xs md:text-[13px] text-[#444444] leading-relaxed">
                      “Antes tínhamos movimento fraco no período da manhã. Depois que ativamos o
                      Ponto de Coleta, recebemos cerca de 75 pacotes por dia e as vendas de itens de
                      papelaria cresceram 32% no trimestre.”
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#666666] pt-3 border-t border-[#eeeeee]">
                    <span className="font-bold text-[#333333]">Ricardo Almeida</span>
                    <span>Papelaria & Presentes Central · Campinas, SP</span>
                  </div>
                </div>

                <div className="bg-[#fafafa] border border-[#e8e8e8] rounded-xl p-5 flex flex-col justify-between">
                  <div className="flex items-start gap-3 mb-3">
                    <Quote className="w-5 h-5 text-[#3483fa] shrink-0 mt-0.5" />
                    <p className="text-xs md:text-[13px] text-[#444444] leading-relaxed">
                      “O processo no aplicativo leva menos de 15 segundos por pacote. O repasse
                      mensal paga integralmente o aluguel e a internet do nosso espaço, além de
                      fidelizar os moradores do bairro.”
                    </p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-[#666666] pt-3 border-t border-[#eeeeee]">
                    <span className="font-bold text-[#333333]">Fernanda Costa</span>
                    <span>Empório & Conveniência Bela Vista · Belo Horizonte, MG</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Interactive Earnings Simulator */}
          <EarningsSimulator onOpenModal={() => setIsModalOpen(true)} />

          {/* How It Works Section (#como-funciona) */}
          <section id="como-funciona" className="py-16 md:py-24 bg-white">
            <div className="max-w-[1140px] mx-auto px-5 md:px-6">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
                <div className="lg:col-span-6">
                  <p className="text-xs font-semibold text-[#3483fa] mb-2">
                    Operação Simples no Dia a Dia
                  </p>
                  <h2 className="text-2xl md:text-[30px] font-extrabold text-[#333333] tracking-tight mb-4">
                    Como funciona na prática?
                  </h2>
                  <p className="text-sm md:text-[15px] text-[#666666] mb-8 leading-relaxed">
                    Todo o controle de entrada e saída de pacotes é realizado pela câmera do seu
                    celular no aplicativo oficial, com rastreabilidade em tempo real.
                  </p>

                  <div className="space-y-6">
                    <div className="flex items-start gap-4">
                      <div className="w-9 h-9 rounded-xl bg-[#fff159] text-[#333333] font-extrabold text-sm grid place-items-center shrink-0">
                        01
                      </div>
                      <div>
                        <h3 className="text-[15px] font-bold text-[#333333] mb-1 flex items-center gap-2">
                          <UserPlus className="w-4 h-4 text-[#3483fa]" />
                          01. Cadastro e validação rápida
                        </h3>
                        <p className="text-[13px] text-[#666666] leading-relaxed">
                          Você envia os dados do seu comércio pelo formulário. Nossa equipe valida a
                          localização e entra em contato pelo WhatsApp em até 48h.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="w-9 h-9 rounded-xl bg-[#fff159] text-[#333333] font-extrabold text-sm grid place-items-center shrink-0">
                        02
                      </div>
                      <div>
                        <h3 className="text-[15px] font-bold text-[#333333] mb-1 flex items-center gap-2">
                          <QrCode className="w-4 h-4 text-[#3483fa]" />
                          02. Escaneie pacotes pelo aplicativo
                        </h3>
                        <p className="text-[13px] text-[#666666] leading-relaxed">
                          Quando o motorista do Mercado Livre, vendedor ou comprador chega à sua
                          loja, basta bipar o QR Code da etiqueta pelo app em poucos segundos.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-4">
                      <div className="w-9 h-9 rounded-xl bg-[#fff159] text-[#333333] font-extrabold text-sm grid place-items-center shrink-0">
                        03
                      </div>
                      <div>
                        <h3 className="text-[15px] font-bold text-[#333333] mb-1 flex items-center gap-2">
                          <Wallet className="w-4 h-4 text-[#00a650]" />
                          03. Receba seus ganhos automaticamente
                        </h3>
                        <p className="text-[13px] text-[#666666] leading-relaxed">
                          Acompanhe no painel do app quantos pacotes foram movimentados no dia e
                          receba os repasses diretamente na sua conta digital.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-6">
                  <div className="rounded-2xl overflow-hidden border border-[#e0e0e0] bg-[#f8f9fa] shadow-sm">
                    <img
                      src={SCANNER_IMAGE}
                      alt="Leitura de etiqueta QR Code de pacote Mercado Livre pelo celular"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.src.endsWith('/images/app_scanner_workflow.jpg')) {
                          target.src = '/images/app_scanner_workflow.jpg';
                        }
                      }}
                      className="w-full h-[320px] md:h-[360px] object-cover"
                    />
                    <div className="p-5 bg-white border-t border-[#e0e0e0] flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-bold text-[#333333]">
                          Aplicativo Oficial Mercado Coleta
                        </p>
                        <p className="text-xs text-[#666666]">
                          Tecnologia rápida e intuitiva para ler códigos QR de encomendas.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleOpenModal}
                        className="inline-flex items-center gap-2 bg-[#3483fa] hover:bg-[#2968c8] text-white px-5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm"
                      >
                        <span>Cadastrar Meu Espaço</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Requirements Section (#requisitos) */}
          <section id="requisitos" className="py-14 md:py-20 bg-[#fafafa] border-t border-[#eaeaea]">
            <div className="max-w-[980px] mx-auto px-5 md:px-6">
              <div className="text-center max-w-xl mx-auto mb-10">
                <h2 className="text-xl md:text-[28px] font-extrabold text-[#333333] mb-2">
                  O que é preciso para participar?
                </h2>
                <p className="text-[13px] md:text-[15px] text-[#666666]">
                  Critérios simples para garantir agilidade e segurança para você e para os clientes
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-white border border-[#e0e0e0] rounded-xl p-5">
                  <FileText className="w-5 h-5 text-[#3483fa] mb-3" />
                  <h3 className="text-sm font-bold text-[#333333] mb-1">CNPJ ou CPF Regular</h3>
                  <p className="text-xs text-[#666666] leading-relaxed">
                    Aceitamos MEI, ME, LTDA e também comerciantes cadastrados com CPF em avaliação
                    regional.
                  </p>
                </div>

                <div className="bg-white border border-[#e0e0e0] rounded-xl p-5">
                  <Maximize2 className="w-5 h-5 text-[#3483fa] mb-3" />
                  <h3 className="text-sm font-bold text-[#333333] mb-1">Espaço para Pacotes</h3>
                  <p className="text-xs text-[#666666] leading-relaxed">
                    Uma estante, armário ou pequena área interna segura e livre de umidade para
                    guardar os pacotes do dia.
                  </p>
                </div>

                <div className="bg-white border border-[#e0e0e0] rounded-xl p-5">
                  <Smartphone className="w-5 h-5 text-[#3483fa] mb-3" />
                  <h3 className="text-sm font-bold text-[#333333] mb-1">Celular com Internet</h3>
                  <p className="text-xs text-[#666666] leading-relaxed">
                    Smartphone com câmera e acesso à internet (Wi-Fi ou dados móveis) para escanear
                    as etiquetas.
                  </p>
                </div>

                <div className="bg-white border border-[#e0e0e0] rounded-xl p-5">
                  <Clock className="w-5 h-5 text-[#3483fa] mb-3" />
                  <h3 className="text-sm font-bold text-[#333333] mb-1">Horário Comercial Fixo</h3>
                  <p className="text-xs text-[#666666] leading-relaxed">
                    Funcionamento regular de segunda a sexta (e opcionalmente aos sábados) para
                    receber clientes e coletas.
                  </p>
                </div>

                <div className="bg-white border border-[#e0e0e0] rounded-xl p-5">
                  <Store className="w-5 h-5 text-[#3483fa] mb-3" />
                  <h3 className="text-sm font-bold text-[#333333] mb-1">Fácil Acesso de Rua</h3>
                  <p className="text-xs text-[#666666] leading-relaxed">
                    Lojas térreas, galerias ou comércios de bairro que permitam parada rápida de
                    clientes e veículos de coleta.
                  </p>
                </div>

                <div className="bg-white border border-[#e0e0e0] rounded-xl p-5">
                  <ShieldCheck className="w-5 h-5 text-[#00a650] mb-3" />
                  <h3 className="text-sm font-bold text-[#333333] mb-1">Sinalização Gratuita</h3>
                  <p className="text-xs text-[#666666] leading-relaxed">
                    Fornecemos materiais visuais oficiais (adesivos e banner Ponto de Coleta) sem
                    custo para identificar sua loja.
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* FAQ Section (#duvidas) */}
          <section id="duvidas" className="py-14 md:py-20 bg-white border-t border-[#eeeeee]">
            <div className="max-w-[780px] mx-auto px-5 md:px-6">
              <h2 className="text-xl md:text-[28px] font-extrabold text-center text-[#333333] mb-2">
                Perguntas frequentes
              </h2>
              <p className="text-[13px] md:text-[15px] text-[#666666] text-center mb-8">
                Tire suas dúvidas sobre o programa Ponto de Coleta Mercado Livre
              </p>

              <div className="divide-y divide-[#e5e5e5] border-y border-[#e5e5e5]">
                {FAQS.map((faq, idx) => {
                  const isOpen = openFaqIndex === idx;
                  return (
                    <div key={idx} className="py-4">
                      <button
                        type="button"
                        onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                        className="w-full flex items-center justify-between gap-4 text-left font-bold text-sm md:text-[15px] text-[#333333] hover:text-[#3483fa] transition-colors cursor-pointer"
                      >
                        <span>{faq.question}</span>
                        <ChevronDown
                          className={`w-4 h-4 text-[#666666] shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#3483fa]' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2.5 text-xs md:text-[13px] text-[#666666] leading-relaxed pr-6">
                          {faq.answer}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Bottom CTA Section (#cadastro) */}
          <section
            id="cadastro"
            className="py-14 md:py-20 bg-[#f5f5f5] text-center border-t border-[#e0e0e0]"
          >
            <div className="max-w-[980px] mx-auto px-5 md:px-6">
              <h2 className="text-xl md:text-[28px] font-extrabold text-[#333333] mb-2">
                Pronto para começar?
              </h2>
              <p className="text-[13px] md:text-[15px] text-[#666666] max-w-[420px] mx-auto mb-6">
                Cadastre seu ponto e nossa equipe entra em contato em até 48h.
              </p>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button
                  type="button"
                  onClick={handleOpenModal}
                  className="w-full max-w-[280px] py-4 px-6 bg-[#3483fa] hover:bg-[#2968c8] text-white font-bold text-base rounded-[10px] btn-hero-pulse transition-colors cursor-pointer whitespace-nowrap shadow-lg shadow-[#3483fa]/25"
                >
                  Cadastrar meu ponto
                </button>
              </div>
            </div>
          </section>
        </main>
      )}

      {/* Quiet Footer */}
      <footer className="py-8 bg-white border-t border-[#e5e5e5] text-center">
        <div className="max-w-[980px] mx-auto px-5 md:px-6 space-y-3">
          <div className="flex flex-wrap items-center justify-center gap-4 text-xs font-semibold text-[#555555]">
            <span>Programa Ponto de Coleta Mercado Livre</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={handleOpenModal}
              className="text-[#3483fa] hover:underline cursor-pointer"
            >
              Cadastre seu Ponto
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setCurrentView('portal')}
              className="text-[#3483fa] hover:underline cursor-pointer"
            >
              Acessar Minha Conta
            </button>
          </div>
          <p className="text-[11px] text-[#999999]">
            *Os valores pagos por pacote variam de acordo com a localização, demanda logística e
            modalidade operacional contratada. O cadastro não gera vínculo de exclusividade.
          </p>
        </div>
      </footer>

      {/* Two-step Registration Modal */}
      <RegistrationModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        session={session}
        onSessionUpdate={setSession}
        onSuccessSubmit={handleSuccessSubmit}
      />
    </div>
  );
}
