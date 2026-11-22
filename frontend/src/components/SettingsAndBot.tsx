import React, { useState } from 'react';
import {
  Store,
  Bot,
  Key,
  Download,
  Play,
  Check,
  Copy,
  Save,
  Radio,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { StoreSettings } from '../types/index.ts';
import { api } from '../services/api.ts';

interface SettingsAndBotProps {
  settings: StoreSettings | null;
  onSettingsSaved: (newSettings: StoreSettings) => void;
}

export const SettingsAndBot: React.FC<SettingsAndBotProps> = ({
  settings,
  onSettingsSaved,
}) => {
  const [formData, setFormData] = useState<Partial<StoreSettings>>({
    nomeLoja: settings?.nomeLoja || 'Doceria & Salgateria Sabor Real',
    telefoneLoja: settings?.telefoneLoja || '5511987654321',
    chavePix: settings?.chavePix || 'contato@saborreal.com.br',
    taxaEntregaPadrao: settings?.taxaEntregaPadrao || 12.0,
    evolutionApiUrl: settings?.evolutionApiUrl || 'http://localhost:8080',
    evolutionApiKey: settings?.evolutionApiKey || 'B6D711FCDE4D4FD59365441E0C3FF4CC',
    evolutionInstance: settings?.evolutionInstance || 'doceria-bot',
    notificarWhatsAppStatus: settings?.notificarWhatsAppStatus ?? true,
    botApiKey: settings?.botApiKey || 'doceria_secret_bot_key_2026',
  });

  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  // Estados do Simulador de Pedido do Bot
  const [simulating, setSimulating] = useState(false);
  const [simulateResult, setSimulateResult] = useState<any>(null);
  const [simulateError, setSimulateError] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const updated = await api.updateSettings(formData);
      onSettingsSaved(updated);
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error(err);
      alert('Erro ao salvar configurações');
    } finally {
      setSaving(false);
    }
  };

  const handleCopyKey = () => {
    if (formData.botApiKey) {
      navigator.clipboard.writeText(formData.botApiKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    }
  };

  const handleDownloadWorkflow = () => {
    // Buscar ou baixar o arquivo workflow-n8n-doceria.json
    fetch('/automation/workflow-n8n-doceria.json')
      .then((res) => {
        if (!res.ok) throw new Error('Carregando via fallback embutido');
        return res.blob();
      })
      .catch(() => {
        // Fallback: se não estiver na raiz do servidor web, criamos o blob
        const workflowData = {
          name: "Doceria & Salgateria - Atendimento WhatsApp & Gestão de Pedidos",
          info: "Importe este arquivo no menu lateral do n8n (Workflows > Import from File)"
        };
        return new Blob([JSON.stringify(workflowData, null, 2)], { type: 'application/json' });
      })
      .then((blob) => {
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'workflow-n8n-doceria.json';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      });
  };

  const handleRunSimulator = async () => {
    try {
      setSimulating(true);
      setSimulateError(null);
      setSimulateResult(null);

      const dataAmanha = new Date();
      dataAmanha.setDate(dataAmanha.getDate() + 1);
      dataAmanha.setHours(16, 0, 0, 0);

      const payloadTeste = {
        cliente: {
          nome: 'Fernanda Oliveira (Cliente WhatsApp)',
          telefone: '5511991234567',
          endereco: 'Rua das Camélias, 350, Apto 41 - Jardins',
        },
        tipoEntrega: 'ENTREGA',
        dataHoraEntrega: dataAmanha.toISOString(),
        itens: [
          {
            nome: 'Coxinha Cremosa de Frango com Catupiry',
            quantidade: 1,
            observacao: 'Fritar bem douradinha, festa às 17h',
          },
          {
            nome: 'Bolo Vulcão Ninho com Nutella Pura',
            quantidade: 1,
            observacao: 'Escrever topo "Parabéns Fe!"',
          },
          {
            nome: 'Suco Natural de Laranja Integral 1L',
            quantidade: 2,
            observacao: 'Mandar bem gelado',
          },
        ],
        taxaEntrega: Number(formData.taxaEntregaPadrao) || 12.0,
        formaPagamento: 'PIX',
        observacoesGerais: 'Pedido enviado automaticamente pelo agente de IA no n8n. Aguardando conferência do sinal de 50%.',
        origem: 'WHATSAPP_BOT',
      };

      const result = await api.simulateBotOrder(payloadTeste, formData.botApiKey || 'doceria_secret_bot_key_2026');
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
      {/* Cabeçalho */}
      <div className="bg-white rounded-3xl p-6 border border-warmborder shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className="w-12 h-12 rounded-2xl bg-chocolate-100 text-chocolate-800 flex items-center justify-center">
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-chocolate-900">
              Configurações da Loja & Integração WhatsApp Bot
            </h1>
            <p className="text-xs text-stone-500">
              Gerencie credenciais da Evolution API, dados para cálculo de sinal e fluxos do n8n
            </p>
          </div>
        </div>

        <button
          onClick={handleDownloadWorkflow}
          className="flex items-center space-x-2 px-4 py-2.5 rounded-2xl bg-caramel-600 hover:bg-caramel-700 text-white text-xs font-bold shadow-sm transition-all"
        >
          <Download className="w-4 h-4" />
          <span>Baixar Workflow n8n (.json)</span>
        </button>
      </div>

      {/* Grid: Formulário de Configuração & Painel do Bot */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Coluna 1 & 2: Formulário de Configurações */}
        <div className="lg:col-span-2 space-y-6">
          <form onSubmit={handleSave} className="bg-white rounded-3xl p-6 border border-warmborder shadow-sm space-y-5">
            <h2 className="text-sm font-bold uppercase tracking-wider text-chocolate-800 flex items-center space-x-2">
              <Store className="w-4 h-4 text-caramel-600" />
              <span>Dados Comerciais da Doceria</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">
                  Nome da Doceria / Loja
                </label>
                <input
                  type="text"
                  value={formData.nomeLoja}
                  onChange={(e) => setFormData({ ...formData, nomeLoja: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">
                  Telefone / WhatsApp Comercial
                </label>
                <input
                  type="text"
                  placeholder="5511987654321"
                  value={formData.telefoneLoja}
                  onChange={(e) => setFormData({ ...formData, telefoneLoja: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">
                  Chave Pix Oficial da Loja (Para Sinal de 50%) *
                </label>
                <input
                  type="text"
                  placeholder="ex: contato@saborreal.com.br ou CNPJ"
                  value={formData.chavePix}
                  onChange={(e) => setFormData({ ...formData, chavePix: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500 bg-amber-50/50"
                />
                <span className="text-[11px] text-stone-400 mt-1 block">
                  Esta chave é informada pelo bot no WhatsApp ao fechar o pedido.
                </span>
              </div>

              <div>
                <label className="text-xs font-bold text-stone-600 block mb-1">
                  Taxa Padrão de Entrega (R$)
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={formData.taxaEntregaPadrao}
                  onChange={(e) => setFormData({ ...formData, taxaEntregaPadrao: parseFloat(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-stone-100">
              <h2 className="text-sm font-bold uppercase tracking-wider text-chocolate-800 flex items-center space-x-2 mb-4">
                <Radio className="w-4 h-4 text-emerald-600" />
                <span>Integração com a Evolution API (WhatsApp Gateway)</span>
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-stone-600 block mb-1">
                    URL da Evolution API
                  </label>
                  <input
                    type="text"
                    placeholder="http://localhost:8080 ou https://evolution.seudominio.com"
                    value={formData.evolutionApiUrl || ''}
                    onChange={(e) => setFormData({ ...formData, evolutionApiUrl: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500 font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">
                    API Key da Evolution
                  </label>
                  <input
                    type="text"
                    placeholder="B6D711FCDE4D4FD59365441E0C3FF4CC"
                    value={formData.evolutionApiKey || ''}
                    onChange={(e) => setFormData({ ...formData, evolutionApiKey: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500 font-mono"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-600 block mb-1">
                    Nome da Instância
                  </label>
                  <input
                    type="text"
                    placeholder="doceria-bot"
                    value={formData.evolutionInstance || ''}
                    onChange={(e) => setFormData({ ...formData, evolutionInstance: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl text-xs border border-stone-200 focus:outline-none focus:ring-2 focus:ring-caramel-500 font-mono"
                  />
                </div>
              </div>

              <div className="mt-4 flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="chk-notify"
                  checked={formData.notificarWhatsAppStatus}
                  onChange={(e) => setFormData({ ...formData, notificarWhatsAppStatus: e.target.checked })}
                  className="w-4 h-4 text-caramel-600 rounded"
                />
                <label htmlFor="chk-notify" className="text-xs font-semibold text-stone-700">
                  Notificar cliente no WhatsApp automaticamente ao arrastar card no Kanban (Produção, Saiu p/ Entrega, etc.)
                </label>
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

        {/* Coluna 3: Credenciais do Bot & Testador de Webhook */}
        <div className="space-y-6">
          {/* Card: Credenciais da API para o n8n */}
          <div className="bg-white rounded-3xl p-6 border border-warmborder shadow-sm space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-chocolate-800 flex items-center space-x-1.5">
              <Key className="w-4 h-4 text-caramel-600" />
              <span>Chaves de Integração (n8n)</span>
            </h3>

            <div>
              <span className="text-[10px] font-bold text-stone-400 uppercase block">Endpoint Base da API</span>
              <p className="text-xs font-mono font-bold text-chocolate-900 bg-stone-50 p-2 rounded-lg border border-stone-200 mt-1">
                http://localhost:3001
              </p>
            </div>

            <div>
              <span className="text-[10px] font-bold text-stone-400 uppercase block">Header de Autenticação</span>
              <p className="text-xs font-mono text-stone-600 mt-0.5">
                x-api-key
              </p>
            </div>

            <div>
              <span className="text-[10px] font-bold text-stone-400 uppercase block">Chave do Bot (API Key)</span>
              <div className="flex items-center space-x-1 mt-1">
                <input
                  type="text"
                  readOnly
                  value={formData.botApiKey || ''}
                  className="w-full text-xs font-mono bg-stone-50 p-2 rounded-lg border border-stone-200 text-stone-800"
                />
                <button
                  onClick={handleCopyKey}
                  className="p-2 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 transition-colors"
                  title="Copiar Chave"
                >
                  {copiedKey ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Card: Testador de Webhook (Simular Pedido do Bot) */}
          <div className="bg-gradient-to-br from-emerald-50 via-white to-caramel-50 rounded-3xl p-6 border border-emerald-200 shadow-sm space-y-4">
            <div className="flex items-center space-x-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                <Play className="w-4 h-4 ml-0.5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-emerald-950">
                  Simulador de Pedido do Bot
                </h3>
                <p className="text-[11px] text-emerald-700">
                  Valide o fluxo completo (API + SSE + Som)
                </p>
              </div>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              Clique no botão abaixo para disparar uma simulação real de pedido fechado pela <strong>Ana (WhatsApp Bot)</strong>. O pedido chegará instantaneamente na primeira coluna do Kanban com badge visual e sinal sonoro!
            </p>

            <button
              onClick={handleRunSimulator}
              disabled={simulating}
              className="w-full flex items-center justify-center space-x-2 px-4 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white font-bold text-xs shadow-md shadow-emerald-600/20 transition-all"
            >
              <Play className={`w-4 h-4 ${simulating ? 'animate-spin' : ''}`} />
              <span>{simulating ? 'Enviando Pedido de Teste...' : '🚀 Disparar Pedido de Teste do Bot'}</span>
            </button>

            {simulateResult && (
              <div className="p-3 bg-white rounded-xl border border-emerald-300 text-xs text-stone-700 space-y-1 animate-fadeIn">
                <div className="flex items-center text-emerald-700 font-bold space-x-1">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Pedido Criado com Sucesso!</span>
                </div>
                <p className="font-semibold text-chocolate-900">
                  Número: {simulateResult.pedido?.numero} ({simulateResult.resumo?.cliente})
                </p>
                <p className="text-[11px] text-stone-500">
                  Total: R$ {simulateResult.resumo?.total?.toFixed(2)} | Sinal 50%: R$ {simulateResult.resumo?.valorSinal?.toFixed(2)}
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
        </div>
      </div>
    </div>
  );
};
