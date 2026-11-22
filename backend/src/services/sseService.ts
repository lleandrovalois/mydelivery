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
    this.clients.forEach((client) => {
      try {
        client.res.write(payload);
      } catch (err) {
        console.error(`Erro ao enviar SSE para cliente ${client.id}:`, err);
      }
    });
  }
}

export const sseService = new SSEService();
