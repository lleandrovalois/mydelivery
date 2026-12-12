import { Response } from 'express';

class TrackingSseService {
  private channels = new Map<string, Set<Response>>();

  subscribe(token: string, res: Response) {
    let set = this.channels.get(token);
    if (!set) {
      set = new Set();
      this.channels.set(token, set);
    }
    set.add(res);
  }

  unsubscribe(token: string, res: Response) {
    const set = this.channels.get(token);
    if (!set) return;
    set.delete(res);
    if (set.size === 0) {
      this.channels.delete(token);
    }
  }

  publish(token: string | null | undefined, event: string, payload: any) {
    if (!token) return;
    const set = this.channels.get(token);
    if (!set || set.size === 0) return;

    const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
    for (const res of Array.from(set)) {
      try {
        res.write(data);
      } catch {
        this.unsubscribe(token, res);
      }
    }
  }
}

export const trackingSseService = new TrackingSseService();
