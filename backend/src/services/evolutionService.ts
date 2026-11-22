import { prisma } from '../db.js';

export const evolutionService = {
  /**
   * Dispara notificação de mudança de status para a Evolution API se configurada
   */
  async notifyOrderStatus(orderId: string, novoStatus: string) {
    try {
      const settings = await prisma.storeSettings.findUnique({
        where: { id: 'default' },
      });

      if (!settings || !settings.notificarWhatsAppStatus) {
        return;
      }

      if (!settings.evolutionApiUrl || !settings.evolutionApiKey || !settings.evolutionInstance) {
        // Evolution API não configurada totalmente, ignorar envio automático
        return;
      }

      const order = await prisma.order.findUnique({
        where: { id: orderId },
        include: { cliente: true, itens: true },
      });

      if (!order || !order.cliente.telefone) return;

      const statusMap: Record<string, string> = {
        CONFIRMADO: '🎉 *Pedido Confirmado!* Seu pedido já foi agendado com sucesso e o sinal foi registrado.',
        EM_PRODUCAO: '👩‍🍳 *Na Cozinha!* Nossos confeiteiros e salgadeiros já começaram a preparar suas delícias.',
        PRONTO_ENTREGA: order.tipoEntrega === 'ENTREGA'
          ? '🛵 *Saiu para Entrega!* Suas delícias estão a caminho do seu endereço!'
          : '🎁 *Pronto para Retirada!* Suas delícias já estão embaladas e prontas te esperando aqui no balcão!',
        CONCLUIDO: '✨ *Pedido Concluído!* Muito obrigado por escolher a nossa doceria e salgaderia. Bom apetite!',
      };

      const mensagemStatus = statusMap[novoStatus];
      if (!mensagemStatus) return;

      const mensagem = `Olá, *${order.cliente.nome}*!\n\n` +
        `Atualização sobre o seu pedido *${order.numero}*:\n` +
        `${mensagemStatus}\n\n` +
        `Qualquer dúvida estamos à disposição! 🧁`;

      // Limpar número (deixar apenas dígitos)
      let phone = order.cliente.telefone.replace(/\D/g, '');
      if (!phone.startsWith('55') && phone.length <= 11) {
        phone = `55${phone}`;
      }

      const cleanUrl = settings.evolutionApiUrl.replace(/\/$/, '');
      const url = `${cleanUrl}/message/sendText/${settings.evolutionInstance}`;

      await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: settings.evolutionApiKey,
        },
        body: JSON.stringify({
          number: phone,
          options: {
            delay: 1200,
            presence: 'composing',
            linkPreview: false,
          },
          text: mensagem,
        }),
      });

      console.log(`[Evolution API] Mensagem enviada para ${phone} sobre pedido ${order.numero}`);
    } catch (error) {
      console.error('[Evolution API] Falha ao enviar notificação de status:', error);
    }
  },
};
