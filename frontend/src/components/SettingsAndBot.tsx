import React, { useState, useEffect } from 'react';
import {
  Store,
  Bot,
  Key,
  Play,
  Check,
  Save,
  Radio,
  CheckCircle2,
  AlertCircle,
  QrCode,
  WifiOff,
  ShieldCheck,
  Plus,
  Trash2,
  MapPin,
  PauseCircle,
  PlayCircle,
  Clock,
  Truck,
} from 'lucide-react';
import { BairroTaxa, Courier, StoreSettings } from '../types/index.ts';
import { api, formatDateTime, formatPhone, WhatsAppStatus } from '../services/api.ts';

interface SettingsAndBotProps {
  settings: StoreSettings | null;
  whatsappStatus: WhatsAppStatus | null;
  botGloballyPaused?: boolean;
  botPauseBusy?: boolean;
  onToggleGlobalBotPause?: (pausado: boolean, minutos?: number) => void;
  onSettingsSaved: (newSettings: StoreSettings) => void;
}

export const SettingsAndBot: React.FC<SettingsAndBotProps> = ({
  settings,
  whatsappStatus,
  botGloballyPaused = false,
  botPauseBusy = false,
  onToggleGlobalBotPause,
  onSettingsSaved,
}) => {
  const [formData, setFormData] = useState<any>({
    nomeLoja: settings?.nomeLoja || 'Minha Loja Delivery',
    subtituloLoja: settings?.subtituloLoja || 'Gestão de Pedidos & Atendimento WhatsApp',
    nomeAtendenteBot: settings?.nomeAtendenteBot || 'Ana',
    telefoneLoja: settings?.telefoneLoja || '',
    chavePix: settings?.chavePix || '',
    bancoPix: settings?.bancoPix || '',
    taxaEntregaPadrao: settings?.taxaEntregaPadrao ?? 12.0,
    percentualSinal: settings?.percentualSinal ?? 50.0,
    horarioFuncionamento: settings?.horarioFuncionamento || 'Segunda a Sábado, das 08h às 19h',
    antecedenciaMinimaHoras: settings?.antecedenciaMinimaHoras ?? 24,
    mensagemBoasVindasBot: settings?.mensagemBoasVindasBot || '',
    permitirSimulador: settings?.permitirSimulador ?? false,
    evolutionApiUrl: settings?.evolutionApiUrl || 'http://delivery-evolution-api:8080',
    evolutionApiKey: '',
    evolutionInstance: settings?.evolutionInstance || 'doceria-bot',
    notificarWhatsAppStatus: settings?.notificarWhatsAppStatus ?? true,
    botApiKey: '',
  });

  const [taxasBairro, setTaxasBairro] = useState<BairroTaxa[]>(settings?.taxasPorBairroParsed || []);
  const [novoBairro, setNovoBairro] = useState('');
  const [novaTaxaBairro, setNovaTaxaBairro] = useState('');

  const [couriers, setCouriers] = useState<Courier[]>([]);
  const [novoEntregadorNome, setNovoEntregadorNome] = useState('');
  const [novoEntregadorFone, setNovoEntregadorFone] = useState('');
  const [savingCourier, setSavingCourier] = useState(false);

  useEffect(() => {
    api.getCouriers().then(setCouriers).catch(() => {});
  }, []);

  const handleAddCourier = async () => {
    if (!novoEntregadorNome.trim() || novoEntregadorFone.replace(/\D/g, '').length < 10) {
      alert('Informe o nome e o WhatsApp com DDD do entregador.');
      return;
    }
    try {
      setSavingCourier(true);
      const created = await api.createCourier(novoEntregadorNome.trim(), novoEntregadorFone.trim());
      setCouriers((prev) => [...prev, created]);
      setNovoEntregadorNome('');
      setNovoEntregadorFone('');
    } catch (err: any) {
      alert(err?.message || 'Erro ao cadastrar entregador');
    } finally {
      setSavingCourier(false);
    }
  };

  const handleRemoveCourier = async (id: string) => {
    try {
      await api.deleteCourier(id);
      setCouriers((prev) => prev.filter((c) => c.id !== id));
    } catch {
      alert('Erro ao remover entregador');
    }
  };

  useEffect(() => {
    if (settings) {
      setFormData((prev: any) => ({
        ...prev,
        nomeLoja: settings.nomeLoja,
        subtituloLoja: settings.subtituloLoja || 'Gestão de Pedidos & Atendimento WhatsApp',
        nomeAtendenteBot: settings.nomeAtendenteBot || 'Ana',
        telefoneLoja: settings.telefoneLoja,
        chavePix: settings.chavePix,
        bancoPix: settings.bancoPix || '',
        taxaEntregaPadrao: settings.taxaEntregaPadrao,
        percentualSinal: settings.percentualSinal ?? 50,
        horarioFuncionamento: settings.horarioFuncionamento || '',
        antecedenciaMinimaHoras: settings.antecedenciaMinimaHoras ?? 24,
        mensagemBoasVindasBot: settings.mensagemBoasVindasBot || '',
        permitirSimulador: Boolean(settings.permitirSimulador),
        evolutionApiUrl: settings.evolutionApiUrl || prev.evolutionApiUrl,
        evolutionInstance: settings.evolutionInstance || prev.evolutionInstance,
        notificarWhatsAppStatus: settings.notificarWhatsAppStatus,
      }));
      setTaxasBairro(settings.taxasPorBairroParsed || []);
    }
  }, [settings]);

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [simulateResult, setSimulateResult] = useState<any>(null);
  const [simulateError, setSimulateError] = useState<string | null>(null);

  const handleAddBairro = () => {
    const b = novoBairro.trim();
    const t = parseFloat(novaTaxaBairro);
    if (!b || isNaN(t) || t < 0) return;
    setTaxasBairro((prev) => [...prev.filter((item) => item.bairro.toLowerCase() !== b.toLowerCase()), { bairro: b, taxa: t }]);
    setNovoBairro('');
    setNovaTaxaBairro('');
  };

  const handleRemoveBairro = (idx: number) => {
    setTaxasBairro((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const updated = await api.updateSettings({
        ...formData,
        taxasPorBairro: taxasBairro,
      });
      onSettingsSaved(updated);
      setFormData((prev: any) => ({ ...prev, evolutionApiKey: '', botApiKey: '' }));
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar configurações');
    } finally {
      setSaving(false);
    }
  };

  const handleRunSimulator = async () => {
    try {
      setSimulating(true);
      setSimulateError(null);
      setSimulateResult(null);

      const produtos = await api.getProducts({ ativo: 'true' });
      if (produtos.length === 0) {
        setSimulateError('Cadastre ao menos 1 produto ativo no cardápio para testar.');
        return;
      }

      const dataAmanha = new Date();
      dataAmanha.setDate(dataAmanha.getDate() + 1);
      dataAmanha.setHours(16, 0, 0, 0);

      const payloadTeste = {
        cliente: {
          nome: 'Cliente Teste (Simulador)',
          telefone: '5511991234567',
          endereco: 'Rua de Teste, 100 - Centro',
        },
        tipoEntrega: 'ENTREGA',
        dataHoraEntrega: dataAmanha.toISOString(),
        itens: [{ produtoId: produtos[0].id, nome: produtos[0].nome, quantidade: 1, observacao: 'Pedido de teste' }],
        taxaEntrega: Number(formData.taxaEntregaPadrao ?? 12.0),
        formaPagamento: 'PIX',
        observacoesGerais: 'Pedido de teste disparado pelo painel administrativo.',
        origem: 'WHATSAPP_BOT',
      };

      const result = await api.simulateBotOrder(payloadTeste);
      setSimulateResult(result);
    } catch (err: any) {
      console.error(err);
      setSimulateError(err.message || 'Erro ao simular pedido');
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div className="space-y-8 animate-fadeIn max-w-5xl mx-auto">
      <div className="bg-white rounded-3xl p-6 border border-warmborder shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-chocolate-100 text-chocolate-800 flex items-center justify-center">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-chocolate-900">Configurações da Loja & Bot WhatsApp</h1>
            <p className="text-xs text-stone-500">
              Personalize marca, chave Pix, sinal, frete por bairro, regras do bot e conexão WhatsApp
            </p>
          </div>
        </div>

        <a
          href="/api/configuracoes/qrcode"
          target="_blank"
          rel="noopener noreferrer"
          className={`flex items-center space-x-2 px-4 py-2.5 rounded-2xl text-white text-xs font-bold shadow-sm transition-all ${
            whatsappStatus?.connected ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-rose-600 hover:bg-rose-700 animate-pulse'
          }`}
        >
          {whatsappStatus?.connected ? <QrCode className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          <span>{whatsappStatus?.connected ? 'WhatsApp Conectado (Ver Status)' : 'Reconectar WhatsApp (QR Code)'}</span>
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSave} className="bg-white rounded-3xl p-6 border border-warmborder shadow-sm space-y-6">
            {/* Identidade e Regras Comerciais */}
            <div className="space-y-4">
              <h2 className="text-sm font-bold uppercase tracking-wider text-chocolate-800 flex items-center space-x-2">
                <Store className="w-4 h-4 text-caramel-600" />
                <span>Identidade & Regras Comerciais</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Nome da Loja *</label>
                  <input
                    type="text"
                    required
                    value={formData.nomeLoja || ''}
                    onChange={(e) => setFormData({ ...formData, nomeLoja: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Subtítulo / Segmento</label>
                  <input
                    type="text"
                    placeholder="Ex: Doces, Salgados & Encomendas"
                    value={formData.subtituloLoja || ''}
                    onChange={(e) => setFormData({ ...formData, subtituloLoja: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Nome da Atendente Virtual (Bot)</label>
                  <input
                    type="text"
                    placeholder="Ex: Ana"
                    value={formData.nomeAtendenteBot || ''}
                    onChange={(e) => setFormData({ ...formData, nomeAtendenteBot: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">WhatsApp Comercial da Loja</label>
                  <input
                    type="text"
                    placeholder="55DDD999999999"
                    value={formData.telefoneLoja || ''}
                    onChange={(e) => setFormData({ ...formData, telefoneLoja: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Chave Pix Oficial da Loja</label>
                  <input
                    type="text"
                    placeholder="CNPJ, e-mail, telefone ou chave aleatória"
                    value={formData.chavePix || ''}
                    onChange={(e) => setFormData({ ...formData, chavePix: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500 bg-amber-50/50"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">
                    Banco / Instituição da Chave Pix (validação de comprovantes)
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: Nubank, Itaú, Mercado Pago, Banco do Brasil..."
                    value={formData.bancoPix || ''}
                    onChange={(e) => setFormData({ ...formData, bancoPix: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500 bg-amber-50/50"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-bold text-stone-600 block mb-1">Sinal (%)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="5"
                      value={formData.percentualSinal ?? 50}
                      onChange={(e) => setFormData({ ...formData, percentualSinal: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-stone-600 block mb-1">Taxa Padrão (R$)</label>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={formData.taxaEntregaPadrao ?? 0}
                      onChange={(e) => setFormData({ ...formData, taxaEntregaPadrao: parseFloat(e.target.value) || 0 })}
                      className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Horário de Funcionamento</label>
                  <input
                    type="text"
                    placeholder="Ex: Seg a Sáb, 08h às 19h"
                    value={formData.horarioFuncionamento || ''}
                    onChange={(e) => setFormData({ ...formData, horarioFuncionamento: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Antecedência Mínima (horas)</label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={formData.antecedenciaMinimaHoras ?? 24}
                    onChange={(e) => setFormData({ ...formData, antecedenciaMinimaHoras: parseInt(e.target.value, 10) || 0 })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-stone-600 block mb-1">
                    Regras / Instruções Extras para o Bot IA (opcional)
                  </label>
                  <textarea
                    rows={2}
                    placeholder="Ex: Não entregamos aos domingos. Retirada na Rua X, nº 100. Formas de pagamento aceitas..."
                    value={formData.mensagemBoasVindasBot || ''}
                    onChange={(e) => setFormData({ ...formData, mensagemBoasVindasBot: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                  />
                </div>
              </div>
            </div>

            {/* Tabela de Taxas por Bairro */}
            <div className="pt-4 border-t border-stone-100 space-y-3">
              <h2 className="text-sm font-bold uppercase tracking-wider text-chocolate-800 flex items-center space-x-2">
                <MapPin className="w-4 h-4 text-caramel-600" />
                <span>Taxas de Entrega por Bairro (opcional)</span>
              </h2>
              <p className="text-[11px] text-stone-500">
                Se o endereço do cliente contiver um bairro listado abaixo, o sistema aplicará automaticamente essa taxa (senão usa a taxa padrão).
              </p>

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Nome do bairro (ex: Centro)"
                  value={novoBairro}
                  onChange={(e) => setNovoBairro(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl text-xs border border-stone-200"
                />
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  placeholder="Taxa R$"
                  value={novaTaxaBairro}
                  onChange={(e) => setNovaTaxaBairro(e.target.value)}
                  className="w-28 px-3 py-2 rounded-xl text-xs border border-stone-200"
                />
                <button
                  type="button"
                  onClick={handleAddBairro}
                  className="px-3 py-2 rounded-xl bg-caramel-600 hover:bg-caramel-700 text-white text-xs font-bold flex items-center space-x-1"
                >
                  <Plus className="w-4 h-4" />
                  <span>Adicionar</span>
                </button>
              </div>

              {taxasBairro.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {taxasBairro.map((item, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-stone-100 text-stone-700 text-xs font-semibold border border-stone-200"
                    >
                      <span>{item.bairro}: R$ {item.taxa.toFixed(2)}</span>
                      <button type="button" onClick={() => handleRemoveBairro(idx)} className="text-stone-400 hover:text-rose-600">
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Integração Evolution */}
            <div className="pt-4 border-t border-stone-100">
              <h2 className="text-sm font-bold uppercase tracking-wider text-chocolate-800 flex items-center space-x-2 mb-4">
                <Radio className="w-4 h-4 text-emerald-600" />
                <span>Integração Evolution API (WhatsApp Gateway)</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-stone-600 block mb-1">URL da Evolution API</label>
                  <input
                    type="text"
                    value={formData.evolutionApiUrl || ''}
                    onChange={(e) => setFormData({ ...formData, evolutionApiUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Nova API Key (opcional)</label>
                  <input
                    type="password"
                    placeholder={
                      settings?.hasEvolutionApiKey
                        ? `Configurada (${settings.evolutionApiKeyMasked}) — deixe vazio para manter`
                        : 'Informe a API Key da Evolution'
                    }
                    value={formData.evolutionApiKey || ''}
                    onChange={(e) => setFormData({ ...formData, evolutionApiKey: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">Nome da Instância</label>
                  <input
                    type="text"
                    value={formData.evolutionInstance || ''}
                    onChange={(e) => setFormData({ ...formData, evolutionInstance: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 font-mono"
                  />
                </div>
              </div>

              <div className="mt-4 space-y-2">
                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="chk-notify"
                    checked={Boolean(formData.notificarWhatsAppStatus)}
                    onChange={(e) => setFormData({ ...formData, notificarWhatsAppStatus: e.target.checked })}
                    className="w-4 h-4 text-caramel-600 rounded"
                  />
                  <label htmlFor="chk-notify" className="text-xs font-semibold text-stone-700">
                    Notificar cliente no WhatsApp automaticamente ao mudar o status ou confirmar pagamento (sinal/quitação) do pedido
                  </label>
                </div>

                <div className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    id="chk-sim"
                    checked={Boolean(formData.permitirSimulador)}
                    onChange={(e) => setFormData({ ...formData, permitirSimulador: e.target.checked })}
                    className="w-4 h-4 text-caramel-600 rounded"
                  />
                  <label htmlFor="chk-sim" className="text-xs font-semibold text-stone-600">
                    Exibir simulador de pedidos de teste nesta tela (recomendado desmarcar em produção)
                  </label>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-stone-100 flex items-center justify-between">
              {saveSuccess && (
                <span className="text-xs font-bold text-emerald-600 flex items-center space-x-1">
                  <Check className="w-4 h-4" />
                  <span>Configurações salvas com sucesso!</span>
                </span>
              )}
              <div className="ml-auto">
                <button
                  type="submit"
                  disabled={saving}
                  className="flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-chocolate-700 hover:bg-chocolate-800 text-white text-xs font-bold shadow-sm transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Salvando...' : 'Salvar Alterações'}</span>
                </button>
              </div>
            </div>
          </form>
        </div>

        <div className="space-y-6">
          {onToggleGlobalBotPause && (
            <div
              className={`rounded-3xl p-6 border shadow-sm space-y-4 ${
                botGloballyPaused
                  ? 'bg-amber-50 border-amber-300'
                  : 'bg-white border-warmborder'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-chocolate-800 flex items-center space-x-1.5">
                  {botGloballyPaused ? (
                    <PauseCircle className="w-4 h-4 text-amber-600" />
                  ) : (
                    <Bot className="w-4 h-4 text-emerald-600" />
                  )}
                  <span>Controle Global do Bot</span>
                </h3>
                <span
                  className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full ${
                    botGloballyPaused
                      ? 'bg-amber-200 text-amber-950'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {botGloballyPaused ? 'PAUSADO' : 'ATIVO'}
                </span>
              </div>

              <p className="text-xs text-stone-600 leading-relaxed">
                {botGloballyPaused ? (
                  <>
                    O atendimento automático está <strong>pausado para todos os clientes</strong>
                    {settings?.botPausadoAte
                      ? ` até ${formatDateTime(settings.botPausadoAte)}`
                      : ' (até você retomar manualmente)'}
                    .
                  </>
                ) : (
                  'Pause temporariamente ou por tempo indeterminado as respostas automáticas do WhatsApp para todos os clientes (inclusive novos).'
                )}
              </p>

              {botGloballyPaused ? (
                <button
                  type="button"
                  disabled={botPauseBusy}
                  onClick={() => onToggleGlobalBotPause(false)}
                  className="w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all"
                >
                  <PlayCircle className="w-4 h-4" />
                  <span>{botPauseBusy ? 'Atualizando...' : 'Retomar Bot para Todos'}</span>
                </button>
              ) : (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={botPauseBusy}
                    onClick={() => onToggleGlobalBotPause(true)}
                    className="w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-2xl bg-amber-500 hover:bg-amber-600 text-amber-950 font-bold text-xs shadow-sm transition-all"
                  >
                    <PauseCircle className="w-4 h-4" />
                    <span>{botPauseBusy ? 'Pausando...' : 'Pausar Bot para Todos'}</span>
                  </button>

                  <div>
                    <span className="text-[10px] font-bold text-stone-400 uppercase flex items-center space-x-1 mb-1.5">
                      <Clock className="w-3 h-3" />
                      <span>Ou pausar por tempo determinado:</span>
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[
                        { label: '30 min', min: 30 },
                        { label: '1 hora', min: 60 },
                        { label: '2 horas', min: 120 },
                      ].map((opt) => (
                        <button
                          key={opt.min}
                          type="button"
                          disabled={botPauseBusy}
                          onClick={() => onToggleGlobalBotPause(true, opt.min)}
                          className="py-1.5 px-2 rounded-xl text-[11px] font-semibold bg-stone-100 hover:bg-amber-100 text-stone-700 hover:text-amber-900 border border-stone-200 transition-colors"
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="bg-white rounded-3xl p-6 border border-warmborder shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-chocolate-800 flex items-center space-x-1.5">
              <Truck className="w-4 h-4 text-caramel-600" />
              <span>Entregadores (Link Mágico)</span>
            </h3>
            <p className="text-[11px] text-stone-500">
              Cadastre seus entregadores para enviar o link da entrega no WhatsApp com 1 clique.
            </p>
            <div className="space-y-2">
              <input
                type="text"
                placeholder="Nome do entregador (ex: João Motoboy)"
                value={novoEntregadorNome}
                onChange={(e) => setNovoEntregadorNome(e.target.value)}
                className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="WhatsApp com DDD"
                  value={novoEntregadorFone}
                  onChange={(e) => setNovoEntregadorFone(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl text-xs border border-stone-200"
                />
                <button
                  type="button"
                  disabled={savingCourier}
                  onClick={handleAddCourier}
                  className="px-3 py-2 rounded-xl bg-caramel-600 hover:bg-caramel-700 text-white text-xs font-bold flex items-center space-x-1 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </button>
              </div>
            </div>
            {couriers.length > 0 ? (
              <div className="space-y-1.5 pt-1">
                {couriers.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-stone-50 border border-stone-200 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-chocolate-900 truncate">{c.nome}</p>
                      <p className="text-[11px] text-stone-500 font-mono">{formatPhone(c.telefone)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveCourier(c.id)}
                      className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                      title="Remover entregador"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-stone-400 italic">Nenhum entregador cadastrado ainda.</p>
            )}
          </div>

          <div className="bg-white rounded-3xl p-6 border border-warmborder shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-chocolate-800 flex items-center space-x-1.5">
              <Key className="w-4 h-4 text-caramel-600" />
              <span>Segurança da Integração (n8n)</span>
            </h3>

            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-start space-x-2">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
              <span>Chaves secretas protegidas no servidor e comunicação interna via Docker.</span>
            </div>

            <div>
              <span className="text-[10px] font-bold text-stone-400 uppercase block">Endpoint Interno da API</span>
              <p className="text-xs font-mono font-bold text-chocolate-900 bg-stone-50 p-2 rounded-lg border border-stone-200 mt-1">
                http://delivery-backend:3001/api/bot
              </p>
            </div>

            <div>
              <span className="text-[10px] font-bold text-stone-400 uppercase block">Chave do Bot (x-api-key)</span>
              <p className="text-xs font-mono text-stone-600 bg-stone-50 p-2 rounded-lg border border-stone-200 mt-1">
                {settings?.hasBotApiKey ? settings.botApiKeyMasked : 'Configurada via .env'}
              </p>
            </div>
          </div>

          {formData.permitirSimulador && (
            <div className="bg-gradient-to-br from-emerald-50 via-white to-caramel-50 rounded-3xl p-6 border border-emerald-200 shadow-sm space-y-4">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                  <Play className="w-4 h-4 ml-0.5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-emerald-950">Simulador de Pedido</h3>
                  <p className="text-[11px] text-emerald-700">Modo de testes ativo</p>
                </div>
              </div>

              <button
                onClick={handleRunSimulator}
                disabled={simulating}
                className="w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs shadow-md transition-all"
              >
                <Play className={`w-4 h-4 ${simulating ? 'animate-spin' : ''}`} />
                <span>{simulating ? 'Enviando...' : 'Disparar Pedido de Teste'}</span>
              </button>

              {simulateResult && (
                <div className="p-3 bg-white rounded-xl border border-emerald-300 text-xs text-stone-700 space-y-1">
                  <div className="flex items-center text-emerald-700 font-bold space-x-1">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Pedido Criado!</span>
                  </div>
                  <p className="font-semibold text-chocolate-900">
                    {simulateResult.pedido?.numero} ({simulateResult.resumo?.cliente})
                  </p>
                </div>
              )}

              {simulateError && (
                <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 text-xs text-rose-700 flex items-start space-x-1.5">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{simulateError}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
