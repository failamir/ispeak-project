/*
  iFLYTEK (XFYUN) Short Form ASR (IAT) WebSocket client
  - Handles auth signing (HMAC-SHA256 over host, date, request-line)
  - Streams PCM16k audio frames with status 0/1/2
  - Emits partial/final results via callbacks

  Usage:
    import { XfyunIatClient } from './xfyunIat';

    const client = new XfyunIatClient();
    await client.start({
      onResult: (text, isFinal, raw) => { console.log(text, isFinal, raw); },
      onError: (err) => console.error(err),
      params: { language: 'en_us' } // optional overrides
    });

    // Feed PCM16k mono 16-bit signed little-endian bytes
    client.sendAudio(pcmInt16ArrayBuffer);

    // When finished
    await client.stop();
*/

const APP_ID = import.meta.env.VITE_XFYUN_APPID as string;
const API_KEY = import.meta.env.VITE_XFYUN_API_KEY as string;
const API_SECRET = import.meta.env.VITE_XFYUN_API_SECRET as string;
const SCHEME = (import.meta.env.VITE_XFYUN_SCHEME || 'wss') as string;
const HOST = (import.meta.env.VITE_XFYUN_HOST || 'iat-api-sg.xf-yun.com') as string;
const PATH = (import.meta.env.VITE_XFYUN_IAT_PATH || '/v2/iat') as string;
const IAT_SIGN_URL = (import.meta.env.VITE_XFYUN_IAT_SIGN_URL || '') as string;

export interface IatStartOptions {
  params?: Partial<IatBusinessParams>;
  onResult?: (text: string, isFinal: boolean, raw?: any) => void;
  onError?: (error: Error | string | any) => void;
  onOpen?: () => void;
  onClose?: () => void;
}

export interface IatBusinessParams {
  language: 'zh_cn' | 'en_us' | string;
  domain: 'iat' | string;
  accent?: string; // optional for English; commonly 'mandarin' for zh
  vad_eos?: number; // endpointing timeout
  vad_speech_timeout?: number;
  dwa?: 'wpgs' | 'none'; // dynamic result; 'wpgs' enables partial results
  rate?: number; // 16000
  // Additional fields as per docs can be added here
}

// Default IAT business params tuned for English
const DEFAULT_BUSINESS: IatBusinessParams = {
  language: 'en_us',
  domain: 'iat',
  vad_eos: 10000, // 10s end of speech
  dwa: 'wpgs',
  rate: 16000,
};

// Utility: RFC1123 date string
function rfc1123Date(d: Date = new Date()): string {
  return d.toUTCString();
}

// Utility: base64 from ArrayBuffer
function base64FromArrayBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

// HMAC-SHA256 using Web Crypto
async function hmacSha256Base64(key: string, text: string): Promise<string> {
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(text));
  return base64FromArrayBuffer(signature);
}

// Build signed URL for IAT WS
async function buildSignedIatUrl(): Promise<string> {
  // Prefer backend signing if configured
  if (IAT_SIGN_URL) {
    try {
      const resp = await fetch(IAT_SIGN_URL, { method: 'GET' });
      if (!resp.ok) throw new Error(`IAT sign fetch failed: ${resp.status}`);
      const data = await resp.json();
      if (typeof data.url === 'string' && data.url.startsWith('ws')) return data.url;
    } catch (e) {
      console.warn('[XFYUN-IAT] Backend signing failed, falling back to local signing', e);
    }
  }
  if (!APP_ID || !API_KEY || !API_SECRET) {
    throw new Error('Missing XFYUN env config: VITE_XFYUN_APPID, VITE_XFYUN_API_KEY, VITE_XFYUN_API_SECRET');
  }
  const host = HOST;
  const path = PATH;
  const date = rfc1123Date();

  const signatureOrigin = `host: ${host}\ndate: ${date}\nGET ${path} HTTP/1.1`;
  const signature = await hmacSha256Base64(API_SECRET, signatureOrigin);
  const authorizationOrigin = `api_key=\"${API_KEY}\", algorithm=\"hmac-sha256\", headers=\"host date request-line\", signature=\"${signature}\"`;

  const url = `${SCHEME}://${host}${path}` +
    `?authorization=${encodeURIComponent(btoa(authorizationOrigin))}` +
    `&date=${encodeURIComponent(date)}` +
    `&host=${encodeURIComponent(host)}`;

  return url;
}

export type IatConnectionState = 'idle' | 'connecting' | 'open' | 'closed' | 'error';

export class XfyunIatClient {
  private ws: WebSocket | null = null;
  private state: IatConnectionState = 'idle';
  private callbacks: Required<Pick<IatStartOptions, 'onResult' | 'onError' | 'onOpen' | 'onClose'>> = {
    onResult: () => {},
    onError: () => {},
    onOpen: () => {},
    onClose: () => {},
  };
  private business: IatBusinessParams = { ...DEFAULT_BUSINESS };
  private firstFrameSent = false;
  private closed = false;
  private sendQueue: ArrayBuffer[] = [];
  private frameTimer: number | null = null;

  async start(opts: IatStartOptions = {}): Promise<void> {
    if (this.state === 'open' || this.state === 'connecting') return;
    this.closed = false;
    this.business = { ...DEFAULT_BUSINESS, ...(opts.params || {}) };
    this.callbacks.onResult = opts.onResult || this.callbacks.onResult;
    this.callbacks.onError = opts.onError || this.callbacks.onError;
    this.callbacks.onOpen = opts.onOpen || this.callbacks.onOpen;
    this.callbacks.onClose = opts.onClose || this.callbacks.onClose;

    try {
      const url = await buildSignedIatUrl();
      this.state = 'connecting';
      this.ws = new WebSocket(url);

      this.ws.onopen = () => {
        this.state = 'open';
        this.callbacks.onOpen();
        // Start frame pump at ~40ms intervals (1280 bytes at 16k 16bit mono)
        this.startFramePump();
      };

      this.ws.onmessage = (evt) => {
        this.handleMessage(evt.data);
      };

      this.ws.onerror = (evt: Event) => {
        this.state = 'error';
        this.callbacks.onError(new Error('WebSocket error'));
      };

      this.ws.onclose = () => {
        this.state = 'closed';
        this.stopFramePump();
        this.callbacks.onClose();
      };
    } catch (err) {
      this.state = 'error';
      this.callbacks.onError(err);
      throw err;
    }
  }

  // Queue raw PCM16 mono 16k 16-bit little endian audio
  sendAudio(buffer: ArrayBuffer) {
    if (this.closed) return;
    this.sendQueue.push(buffer);
  }

  async stop(): Promise<void> {
    this.closed = true;
    // Ensure final frame is sent
    this.flushFinalFrame();
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      try {
        this.ws.close();
      } catch {}
    }
  }

  getState(): IatConnectionState {
    return this.state;
  }

  private startFramePump() {
    if (this.frameTimer) return;
    const intervalMs = 40; // ~20-50ms recommended
    this.frameTimer = window.setInterval(() => {
      try {
        this.pumpFrame();
      } catch (e) {
        this.callbacks.onError(e);
      }
    }, intervalMs);
  }

  private stopFramePump() {
    if (this.frameTimer) {
      clearInterval(this.frameTimer);
      this.frameTimer = null;
    }
  }

  private concatQueued(maxBytes: number): ArrayBuffer | null {
    if (this.sendQueue.length === 0) return null;
    let total = 0;
    const chunks: Uint8Array[] = [];
    while (this.sendQueue.length > 0 && total < maxBytes) {
      const ab = this.sendQueue[0];
      const arr = new Uint8Array(ab);
      if (total + arr.byteLength > maxBytes) break;
      chunks.push(arr);
      total += arr.byteLength;
      this.sendQueue.shift();
    }
    if (chunks.length === 0) return null;
    const out = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) { out.set(c, offset); offset += c.byteLength; }
    return out.buffer;
  }

  private pumpFrame() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;

    // Determine frame status
    const isFirst = !this.firstFrameSent;
    const isEnd = this.closed && this.sendQueue.length === 0;

    // Target ~1280 bytes per frame (40ms at 16k x 2 bytes)
    const targetBytes = 1280;
    let payload: ArrayBuffer | null = null;
    if (!isEnd) payload = this.concatQueued(targetBytes);

    // If nothing to send yet and not end, skip
    if (!isEnd && (!payload || payload.byteLength === 0)) return;

    const dataObj: any = {
      data: {
        status: isFirst ? 0 : (isEnd ? 2 : 1),
        format: 'audio/L16;rate=16000',
        encoding: 'raw',
        audio: payload && payload.byteLength ? base64FromArrayBuffer(payload) : '',
      }
    };

    if (isFirst) {
      dataObj.common = { app_id: APP_ID };
      dataObj.business = {
        language: this.business.language,
        domain: this.business.domain,
        vad_eos: this.business.vad_eos,
        dwa: this.business.dwa,
        rate: this.business.rate,
      };
    }

    this.ws!.send(JSON.stringify(dataObj));
    if (isFirst) this.firstFrameSent = true;

    // After sending final frame, stop pump
    if (isEnd) this.stopFramePump();
  }

  private flushFinalFrame() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    // If first frame never sent, send empty first then final
    if (!this.firstFrameSent) {
      this.ws.send(JSON.stringify({
        common: { app_id: APP_ID },
        business: {
          language: this.business.language,
          domain: this.business.domain,
          vad_eos: this.business.vad_eos,
          dwa: this.business.dwa,
          rate: this.business.rate,
        },
        data: {
          status: 0,
          format: 'audio/L16;rate=16000',
          encoding: 'raw',
          audio: ''
        }
      }));
      this.firstFrameSent = true;
    }
    this.ws.send(JSON.stringify({
      data: {
        status: 2,
        format: 'audio/L16;rate=16000',
        encoding: 'raw',
        audio: ''
      }
    }));
  }

  private handleMessage(raw: any) {
    try {
      const msg = typeof raw === 'string' ? JSON.parse(raw) : JSON.parse(new TextDecoder().decode(raw));
      const { code, message, data } = msg;
      if (code !== 0) {
        this.callbacks.onError(new Error(`IAT error ${code}: ${message}`));
        return;
      }
      if (!data) return;
      const isFinal = data.status === 2;
      const text = extractIatResultText(data);
      if (text) this.callbacks.onResult(text, isFinal, msg);
    } catch (e) {
      // Some messages may be non-JSON or unexpected
      this.callbacks.onError(e);
    }
  }
}

// Extract text from IAT result structure
function extractIatResultText(data: any): string {
  // When dwa == 'wpgs', results are incremental in data.result.ws[].cw[].w
  try {
    const ws = data?.result?.ws;
    if (!Array.isArray(ws)) return '';
    let text = '';
    for (const w of ws) {
      const cws = w.cw;
      if (!Array.isArray(cws)) continue;
      // pick best candidate
      text += cws[0]?.w || '';
    }
    return text;
  } catch {
    return '';
  }
}
