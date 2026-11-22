/**
 * Utilitário de Alerta Sonoro Suave utilizando Web Audio API nativa.
 * Gera um acorde harmônico suave e elegante de doceria sem dependências externas de arquivos de áudio.
 */
class AudioAlertService {
  private ctx: AudioContext | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Toca um chime suave de 2 notas (C5 -> E5 -> G5) para notificar novo pedido
   */
  public playNewOrderChime() {
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      // Nota 1: C5 (523.25 Hz)
      this.playTone(ctx, 523.25, now, 0.45, 0.15);

      // Nota 2: E5 (659.25 Hz)
      this.playTone(ctx, 659.25, now + 0.12, 0.45, 0.18);

      // Nota 3: G5 (783.99 Hz)
      this.playTone(ctx, 783.99, now + 0.24, 0.6, 0.2);
    } catch (e) {
      console.warn('Alerta sonoro não pôde ser reproduzido:', e);
    }
  }

  private playTone(
    ctx: AudioContext,
    freq: number,
    startTime: number,
    duration: number,
    peakGain: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.exponentialRampToValueAtTime(peakGain, startTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(startTime);
    osc.stop(startTime + duration);
  }
}

export const audioAlert = new AudioAlertService();
