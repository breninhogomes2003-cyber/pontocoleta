import React, { useState } from 'react';
import { Package, TrendingUp, Users, ArrowRight, Calculator } from 'lucide-react';
import { formatBRL } from '../utils/validators';

interface EarningsSimulatorProps {
  onOpenModal: () => void;
}

type OperationTier = {
  id: 'retirada' | 'ambos' | 'hub';
  label: string;
  ratePerPackage: number;
  description: string;
};

const TIERS: OperationTier[] = [
  {
    id: 'retirada',
    label: 'Retirada & Devolução',
    ratePerPackage: 3.0,
    description: 'Ideal para pequenos comércios: receba devoluções e pacotes de retirada rápida.',
  },
  {
    id: 'ambos',
    label: 'Coleta de Vendedores + Retirada',
    ratePerPackage: 4.5,
    description: 'Modalidade mais popular: receba postagens de vendedores locais e retiradas.',
  },
  {
    id: 'hub',
    label: 'Ponto de Alto Volume',
    ratePerPackage: 6.0,
    description: 'Para espaços amplos em avenidas movimentadas com alto giro diário de pacotes.',
  },
];

export function EarningsSimulator({ onOpenModal }: EarningsSimulatorProps) {
  const [packagesPerDay, setPackagesPerDay] = useState<number>(45);
  const [daysPerMonth, setDaysPerMonth] = useState<22 | 26 | 30>(26);
  const [selectedTier, setSelectedTier] = useState<OperationTier>(TIERS[1]);

  const monthlyPackages = packagesPerDay * daysPerMonth;
  const directRevenue = monthlyPackages * selectedTier.ratePerPackage;
  // Estimate that ~18% of people entering the store to drop/pick a package buy an item (avg ticket R$ 15 profit)
  const extraStoreFootTraffic = Math.round(monthlyPackages * 0.65);
  const estimatedCrossSellRevenue = Math.round(extraStoreFootTraffic * 0.18 * 18);
  const totalPotentialBenefit = directRevenue + estimatedCrossSellRevenue;

  return (
    <section id="simulador" className="py-16 md:py-24 bg-[#f8f9fa] border-y border-[#e8e8e8]">
      <div className="max-w-[1140px] mx-auto px-5 md:px-6">
        <div className="max-w-2xl mx-auto text-center mb-10 md:mb-14">
          <p className="text-xs font-semibold text-[#3483fa] mb-2">
            Simulador de Ganhos · R$ 3,00 a R$ 6,00 por Pacote
          </p>
          <h2 className="text-2xl md:text-[32px] font-extrabold tracking-tight text-[#333333] mb-3 leading-tight">
            Quanto seu estabelecimento pode faturar?
          </h2>
          <p className="text-sm md:text-[15px] text-[#666666]">
            Remuneração de <strong>R$ 3,00 a R$ 6,00 por pacote</strong>. Ajuste o volume diário e
            descubra seu ganho direto mais o aumento de vendas no balcão.
          </p>
        </div>

        <div className="bg-white border border-[#e0e0e0] rounded-2xl p-6 md:p-10 shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            {/* Left Column: Controls */}
            <div className="lg:col-span-7 flex flex-col justify-between space-y-7">
              {/* Modalidade Selector (Functional Interactive Segmented Control) */}
              <div>
                <label className="block text-[13px] font-bold text-[#333333] mb-2.5">
                  1. Perfil de operação do seu ponto (R$ 3,00 a R$ 6,00/pacote)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 bg-[#f5f5f5] rounded-xl">
                  {TIERS.map((tier) => {
                    const active = selectedTier.id === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => setSelectedTier(tier)}
                        className={`px-3 py-2.5 rounded-lg text-xs font-bold transition-all text-center cursor-pointer whitespace-nowrap truncate ${
                          active
                            ? 'bg-white text-[#333333] shadow-sm border border-[#e0e0e0]'
                            : 'text-[#666666] hover:text-[#333333]'
                        }`}
                      >
                        {tier.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-[#666666]">
                  {selectedTier.description} Valor de{' '}
                  <strong className="font-mono-num text-[#333333]">
                    R$ {selectedTier.ratePerPackage.toFixed(2).replace('.', ',')}
                  </strong>{' '}
                  por pacote processado*.
                </p>
              </div>

              {/* Packages Per Day Slider */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="packagesRange"
                    className="text-[13px] font-bold text-[#333333] flex items-center gap-2"
                  >
                    <Package className="w-4 h-4 text-[#3483fa]" />
                    2. Pacotes recebidos ou entregues por dia
                  </label>
                  <span className="font-mono-num text-lg font-extrabold text-[#3483fa]">
                    {packagesPerDay} pacotes/dia
                  </span>
                </div>
                <input
                  id="packagesRange"
                  type="range"
                  min={10}
                  max={180}
                  step={5}
                  value={packagesPerDay}
                  onChange={(e) => setPackagesPerDay(Number(e.target.value))}
                  className="w-full h-2.5 bg-[#e0e0e0] rounded-lg appearance-none cursor-pointer accent-[#3483fa]"
                />
                <div className="flex justify-between text-[11px] font-mono-num text-[#888888] mt-1.5">
                  <span>10 pac/dia (Iniciante)</span>
                  <span>80 pac/dia (Médio)</span>
                  <span>180 pac/dia (Alto fluxo)</span>
                </div>
              </div>

              {/* Operating Days Selector */}
              <div>
                <label className="block text-[13px] font-bold text-[#333333] mb-2.5">
                  3. Dias de funcionamento no mês
                </label>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#f5f5f5] rounded-xl">
                  {([22, 26, 30] as const).map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setDaysPerMonth(days)}
                      className={`px-2 sm:px-3 py-2 rounded-lg text-[11px] sm:text-xs font-bold transition-all cursor-pointer text-center truncate ${
                        daysPerMonth === days
                          ? 'bg-white text-[#3483fa] shadow-sm border border-[#e0e0e0]'
                          : 'text-[#666666] hover:text-[#333333]'
                      }`}
                    >
                      <span className="font-mono-num">{days}</span>d{' '}
                      <span className="hidden sm:inline">
                        {days === 22 ? '(Seg–Sex)' : days === 26 ? '(Seg–Sáb)' : '(Todos)'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Column: Live Calculation Results */}
            <div className="lg:col-span-5 bg-[#fffdf0] border border-[#f2e27c] rounded-2xl p-6 md:p-7 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs text-[#666666] mb-2">
                  <span>Repasse Direto Estimado (Pacotes)</span>
                  <span className="font-mono-num font-semibold text-[#333333]">
                    {monthlyPackages} pacotes/mês
                  </span>
                </div>

                <div className="text-3xl md:text-4xl font-extrabold font-mono-num text-[#00a650] tracking-tight mb-5">
                  {formatBRL(directRevenue)}
                  <span className="text-sm font-normal text-[#666666] ml-1.5">/mês*</span>
                </div>

                <div className="space-y-3 pt-4 border-t border-[#f0e49b] text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#555555] flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-[#3483fa] shrink-0" />
                      Novos visitantes no seu balcão:
                    </span>
                    <span className="font-mono-num font-bold text-[#333333]">
                      +{extraStoreFootTraffic} clientes/mês
                    </span>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[#555555] flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-[#00a650] shrink-0" />
                      Vendas extras estimadas na loja:
                    </span>
                    <span className="font-mono-num font-bold text-[#00a650]">
                      +{formatBRL(estimatedCrossSellRevenue)}/mês
                    </span>
                  </div>

                  <div className="pt-3 border-t border-[#f0e49b] flex items-center justify-between text-sm">
                    <span className="font-bold text-[#333333] flex items-center gap-1.5">
                      <Calculator className="w-4 h-4 text-[#333333] shrink-0" />
                      Impacto Total no Comércio:
                    </span>
                    <span className="font-mono-num font-extrabold text-[#333333] text-base">
                      {formatBRL(totalPotentialBenefit)}/mês
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4">
                <button
                  type="button"
                  onClick={onOpenModal}
                  className="w-full py-3.5 px-5 bg-[#3483fa] hover:bg-[#2968c8] text-white font-bold text-sm rounded-xl shadow-md shadow-[#3483fa]/20 transition-all flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <span>Quero habilitar meu comércio</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-[11px] text-[#777777] mt-2.5 text-center">
                  *Valores simulados variam conforme região, tamanho do pacote e modalidade.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
