import { Injectable } from '@angular/core';
import { BehaviorSubject, finalize, forkJoin, timeout } from 'rxjs';
import { ToastrService } from 'ngx-toastr';
import { CloudOrderPage, CloudOrderStatus } from '../interfaces/cloud-order';
import { CloudOrderService } from './cloud-order.service';
import { TokenService } from './token.service';

export type CloudOrderAlertMode = 'BELL_AND_VOICE' | 'VOICE' | 'BELL';
const PENDING_STATUSES: CloudOrderStatus[] = ['PENDING_REVIEW', 'REVIEW_REQUIRED'];
const POLL_INTERVAL_MS = 30_000;
const REMINDER_INTERVAL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 20_000;
const NEW_ALERT_PRIORITY_MS = 10_000;
const RECOGNIZED_KEY = 'pixels-cloud-order-recognized-ids';
const BASELINE_KEY = 'pixels-cloud-order-notification-baseline';
const SOUND_SESSION_KEY = 'pixels-cloud-order-sound-enabled';
const MODE_KEY = 'pixels-cloud-order-alert-mode';
const VOLUME_KEY = 'pixels-cloud-order-alert-volume';

@Injectable({ providedIn: 'root' })
export class CloudOrderNotificationService {
  readonly pendingCount$ = new BehaviorSubject<number>(0);
  readonly soundEnabled$ = new BehaviorSubject<boolean>(this.readSessionSoundState());
  readonly mode$ = new BehaviorSubject<CloudOrderAlertMode>(this.readMode());
  readonly volume$ = new BehaviorSubject<number>(this.readVolume());
  private pollingTimer?: ReturnType<typeof setInterval>;
  private reminderTimer?: ReturnType<typeof setInterval>;
  private refreshInFlight = false;
  private refreshQueued = false;
  private started = false;
  private audioContext?: AudioContext;
  private audioArmed = false;
  private activeOscillators: OscillatorNode[] = [];
  private voices: SpeechSynthesisVoice[] = [];
  private voiceListenerAttached = false;
  private activeUtterance?: SpeechSynthesisUtterance;
  private speechSequence = 0;
  private lastNewAlertAt = 0;
  private readonly visibilityHandler = () => { if (document.visibilityState === 'visible') this.refreshNow(); };

  constructor(private readonly api: CloudOrderService, private readonly toast: ToastrService, private readonly token: TokenService) {}

  initialize(): void { this.token.isLogged.subscribe(loggedIn => { if (!loggedIn) { this.stop(true); return; } queueMicrotask(() => this.canReadCloudOrders() ? this.start() : this.stop(true)); }); }
  start(): void { if (this.started || !this.canReadCloudOrders()) return; this.started = true; document.addEventListener('visibilitychange', this.visibilityHandler); this.refreshNow(); this.pollingTimer = setInterval(() => this.refreshNow(), POLL_INTERVAL_MS); }
  stop(clearSession = false): void { if (this.pollingTimer) clearInterval(this.pollingTimer); if (this.reminderTimer) clearInterval(this.reminderTimer); this.pollingTimer = undefined; this.reminderTimer = undefined; this.refreshInFlight = false; this.refreshQueued = false; this.started = false; document.removeEventListener('visibilitychange', this.visibilityHandler); this.cancelAlert(); this.pendingCount$.next(0); if (clearSession) this.clearRecognition(); }
  refreshNow(): void { if (!this.started) return; if (this.refreshInFlight) { this.refreshQueued = true; return; } if (!this.canReadCloudOrders()) { this.stop(true); return; } if (document.visibilityState === 'hidden') return; this.refreshInFlight = true; forkJoin(PENDING_STATUSES.map(status => this.api.list(status, '', 0, 50))).pipe(timeout({ first: REQUEST_TIMEOUT_MS }), finalize(() => this.releaseRefresh())).subscribe({ next: pages => this.applyPages(pages), error: () => {} }); }
  toggleSound(): boolean { const enabled = !this.soundEnabled$.value; this.soundEnabled$.next(enabled); sessionStorage.setItem(SOUND_SESSION_KEY, String(enabled)); if (enabled) this.armAudio(); else this.cancelAlert(); this.updateReminder(); return enabled; }
  setMode(mode: CloudOrderAlertMode): void { this.mode$.next(mode); localStorage.setItem(MODE_KEY, mode); }
  setVolume(volume: number): void { const normalized = Math.min(1, Math.max(0.2, volume)); this.volume$.next(normalized); localStorage.setItem(VOLUME_KEY, String(normalized)); }
  testAlert(): void { this.playAlert(1); }

  private applyPages(pages: CloudOrderPage[]): void { const orders = pages.flatMap(page => page.contenido); const ids = new Set(orders.map(order => order.id)); this.pendingCount$.next(pages.reduce((total, page) => total + page.totalElementos, 0)); const recognized = this.recognizedIds(); if (!sessionStorage.getItem(BASELINE_KEY)) { ids.forEach(id => recognized.add(id)); this.persistRecognized(recognized); sessionStorage.setItem(BASELINE_KEY, 'true'); } else { const newIds = [...ids].filter(id => !recognized.has(id)); if (newIds.length) { try { this.toast.info(newIds.length === 1 ? '🔔 Nuevo pedido online recibido' : `🔔 ${newIds.length} pedidos online nuevos recibidos`); this.playAlert(newIds.length, true); } finally { newIds.forEach(id => recognized.add(id)); this.persistRecognized(recognized); } } } this.updateReminder(); }
  private releaseRefresh(): void { this.refreshInFlight = false; if (!this.refreshQueued || !this.started) return; this.refreshQueued = false; queueMicrotask(() => this.refreshNow()); }
  private updateReminder(): void { if (!this.pendingCount$.value || !this.soundEnabled$.value) { if (this.reminderTimer) clearInterval(this.reminderTimer); this.reminderTimer = undefined; return; } if (!this.reminderTimer) this.reminderTimer = setInterval(() => this.playReminder(), REMINDER_INTERVAL_MS); }
  private playReminder(): void { if (Date.now() - this.lastNewAlertAt < NEW_ALERT_PRIORITY_MS) return; this.playAlert(); }
  private playAlert(newOrders?: number, isNew = false): void { if (!this.soundEnabled$.value || !this.audioArmed || !this.started) return; this.cancelAlert(); if (isNew) this.lastNewAlertAt = Date.now(); const mode = this.mode$.value; const text = newOrders && newOrders > 1 ? `¡Atención! Tenés ${newOrders} pedidos online nuevos` : '¡Atención! Nuevo pedido online'; const voice = this.spanishVoice(); if (mode === 'BELL' || mode === 'BELL_AND_VOICE' || (!voice && mode === 'VOICE')) this.playBell(); if ((mode === 'VOICE' || mode === 'BELL_AND_VOICE') && voice) this.speak(text, voice); }
  private playBell(): void { try { const context = this.audioContext; if (!context || context.state !== 'running') return; [1046.5, 1318.5].forEach((frequency, index) => { const start = context.currentTime + index * .22; const oscillator = context.createOscillator(); const gain = context.createGain(); oscillator.type = 'sine'; oscillator.frequency.value = frequency; gain.gain.setValueAtTime(.0001, start); gain.gain.exponentialRampToValueAtTime(.22 * this.volume$.value, start + .015); gain.gain.exponentialRampToValueAtTime(.0001, start + .16); oscillator.connect(gain).connect(context.destination); oscillator.onended = () => this.activeOscillators = this.activeOscillators.filter(value => value !== oscillator); this.activeOscillators.push(oscillator); oscillator.start(start); oscillator.stop(start + .18); }); } catch {} }
  private speak(text: string, voice: SpeechSynthesisVoice): void { if (typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return; try { const sequence = this.speechSequence; const utterance = new SpeechSynthesisUtterance(text); utterance.lang = voice.lang || 'es-AR'; utterance.voice = voice; utterance.volume = this.volume$.value; utterance.rate = 1; utterance.onend = utterance.onerror = () => { if (sequence === this.speechSequence) this.activeUtterance = undefined; }; this.activeUtterance = utterance; speechSynthesis.speak(utterance); } catch {} }
  private cancelAlert(): void { this.speechSequence++; this.activeUtterance = undefined; this.activeOscillators.splice(0).forEach(oscillator => { try { oscillator.stop(); } catch {} }); if (typeof speechSynthesis !== 'undefined') { try { speechSynthesis.cancel(); } catch {} } }
  private armAudio(): void { try { const AudioContextType = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext; if (!AudioContextType) return; this.audioContext ??= new AudioContextType(); this.loadVoices(); void this.audioContext.resume().then(() => this.audioArmed = this.audioContext?.state === 'running').catch(() => this.audioArmed = false); } catch { this.audioArmed = false; } }
  private loadVoices(): void { if (typeof speechSynthesis === 'undefined') return; this.voices = speechSynthesis.getVoices(); if (!this.voiceListenerAttached) { speechSynthesis.addEventListener('voiceschanged', () => this.voices = speechSynthesis.getVoices()); this.voiceListenerAttached = true; } }
  private spanishVoice(): SpeechSynthesisVoice | undefined { if (!this.voices.length) this.loadVoices(); return this.voices.find(voice => voice.lang.toLowerCase().startsWith('es-ar')) || this.voices.find(voice => voice.lang.toLowerCase().startsWith('es')); }
  private canReadCloudOrders(): boolean { const roles = this.token.getAuthorities(); return this.token.isTokenValid() && (this.token.hasPermission('VENTAS_VER') || roles.includes('ADMIN') || roles.includes('ROLE_ADMIN')); }
  private recognizedIds(): Set<number> { try { return new Set<number>(JSON.parse(sessionStorage.getItem(RECOGNIZED_KEY) || '[]')); } catch { return new Set<number>(); } }
  private persistRecognized(ids: Set<number>): void { sessionStorage.setItem(RECOGNIZED_KEY, JSON.stringify([...ids].slice(-500))); }
  private clearRecognition(): void { sessionStorage.removeItem(RECOGNIZED_KEY); sessionStorage.removeItem(BASELINE_KEY); sessionStorage.removeItem(SOUND_SESSION_KEY); }
  private readSessionSoundState(): boolean { return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SOUND_SESSION_KEY) === 'true'; }
  private readMode(): CloudOrderAlertMode { const value = typeof localStorage === 'undefined' ? null : localStorage.getItem(MODE_KEY); return value === 'VOICE' || value === 'BELL' || value === 'BELL_AND_VOICE' ? value : 'BELL_AND_VOICE'; }
  private readVolume(): number { const value = Number(typeof localStorage === 'undefined' ? NaN : localStorage.getItem(VOLUME_KEY)); return Number.isFinite(value) ? Math.min(1, Math.max(.2, value)) : .9; }
}
