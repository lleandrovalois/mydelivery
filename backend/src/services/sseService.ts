import { Response } from 'express';

interface SSEClient {
  id: string;
  res: Response;
}

class SSEService {
  private clients: SSEClient[] = [];

  public addClient(id: string, res: Response) {
    this.clients.push({ id, res });
  }

  public removeClient(id: string) {
    this.clients = this.clients.filter((client) => client.id !== id);
  }

  public broadcast(event: string, data: any) {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    const deadIds: string[] = [];

    for (const client of this.clients) {
      try {
        if (client.res.writableEnded || client.res.destroyed) {
          deadIds.push(client.id);
          continue;
        }
        client.res.write(payload);
      } catch (err) {
        console.error(`Erro ao enviar SSE para cliente ${client.id}:`, err);
        deadIds.push(client.id);
      }
    }

    if (deadIds.length > 0) {
      this.clients = this.clients.filter((c) => !deadIds.includes(c.id));
    }
  }
}

export const sseService = new SSEService();
