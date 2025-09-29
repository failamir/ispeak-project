/*
  iFLYTEK (XFYUN) ISE Pronunciation Assessment WebSocket client
  - Auth signing same as IAT: HMAC-SHA256 over host/date/request-line
  - Sends reference text and streams PCM16k audio frames (status 0/1/2)
  - Parses XML results (learning-engine) to derive key scores

  Note: For production, move signing server-side so API_SECRET isn't exposed.
*/

const APP_ID = import.meta.env.VITE_XFYUN_APPID as string;
const API_KEY = import.meta.env.VITE_XFYUN_API_KEY as string;
const API_SECRET = import.meta.env.VITE_XFYUN_API_SECRET as string;
const SCHEME = (import.meta.env.VITE_XFYUN_SCHEME || 'wss') as string;
const ISE_HOST = (import.meta.env.VITE_XFYUN_ISE_HOST || 'ise-api-sg.xf-yun.com') as string;
const ISE_PATH = (import.meta.env.VITE_XFYUN_ISE_PATH || '/v2/ise') as string;
const ISE_SIGN_URL = (import.meta.env.VITE_XFYUN_ISE_SIGN_URL || '') as string;

export type IseCategory = 'read_sentence' | 'read_word' | 'read_chapter' | string;

export interface IseStartOptions {
  referenceText: string; // The expected text to be read
  category?: IseCategory; // default 'read_sentence'
  ent?: string; // engine type, e.g., 'en_vip'
  rst?: 'plain' | 'xml'; // result type; xml recommended for full detail
  onResult?: (summary: IseSummary, rawXml?: string, rawMsg?: any) => void;
  onError?: (error: Error | any) => void;
  onOpen?: () => void;
  onClose?: () => void;
}

export interface IseSummary {
  totalScore?: number;
  fluencyScore?: number;
  accuracyScore?: number;
  integrityScore?: number;
  rhythmScore?: number;
  details?: {
    words?: Array<{ content: string; score?: number; start?: number; end?: number }>
  };
}

// Defaults based on typical English ISE config
const DEFAULT_CATEGORY: IseCategory = 'read_sentence';
const DEFAULT_ENT = 'en_vip';
const DEFAULT_RST: 'xml' = 'xml';

function rfc1123Date(d: Date = new Date()): string {
  return d.toUTCString();
}

function base64FromArrayBuffer(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function base64FromString(str: string): string {
  return btoa(unescape(encodeURIComponent(str)));
}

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
  const bytes = new Uint8Array(signature);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

async function buildSignedIseUrl(): Promise<string> {
  // Prefer backend signing if configured
  if (ISE_SIGN_URL) {
    try {
      const resp = await fetch(ISE_SIGN_URL, { method: 'GET' });
      if (!resp.ok) throw new Error(`ISE sign fetch failed: ${resp.status}`);
      const data = await resp.json();
      if (typeof data.url === 'string' && data.url.startsWith('ws')) {
        console.debug('[XFYUN-ISE] Using backend-signed URL');
        return data.url;
      }
    } catch (e) {
      console.warn('[XFYUN-ISE] Backend signing failed, falling back to local signing', e);
    }
  }
  if (!APP_ID || !API_KEY || !API_SECRET) {
    throw new Error('Missing XFYUN env config for ISE');
  }
  const host = ISE_HOST;
  const path = ISE_PATH;
  const date = rfc1123Date();
  const signatureOrigin = `host: ${host}\ndate: ${date}\nGET ${path} HTTP/1.1`;
  const signature = await hmacSha256Base64(API_SECRET, signatureOrigin);
  const authorizationOrigin = `api_key=\"${API_KEY}\", algorithm=\"hmac-sha256\", headers=\"host date request-line\", signature=\"${signature}\"`;
  const url = `${SCHEME}://${host}${path}`
    + `?authorization=${encodeURIComponent(btoa(authorizationOrigin))}`
    + `&date=${encodeURIComponent(date)}`
    + `&host=${encodeURIComponent(host)}`;
  console.debug('[XFYUN-ISE] Built signed URL', { host, path, scheme: SCHEME });
  return url;
}

export type IseState = 'idle' | 'connecting' | 'open' | 'closed' | 'error';

export class XfyunIseClient {
  private ws: WebSocket | null = null;
  private state: IseState = 'idle';
  private firstFrame = false;
  private closed = false;
  private sendQueue: ArrayBuffer[] = [];
  private frameTimer: number | null = null;
  private opts: Required<Pick<IseStartOptions, 'referenceText' | 'category' | 'ent' | 'rst'>> &
    Required<Pick<IseStartOptions, 'onResult' | 'onError' | 'onOpen' | 'onClose'>> = {
      referenceText: '',
      category: DEFAULT_CATEGORY,
      ent: DEFAULT_ENT,
      rst: DEFAULT_RST,
      onResult: () => {},
      onError: () => {},
      onOpen: () => {},
      onClose: () => {},
    };

  async start(options: IseStartOptions): Promise<void> {
    this.closed = false;
    this.firstFrame = false;
    this.sendQueue = [];

    this.opts.referenceText = options.referenceText || '';
    this.opts.category = (options.category || DEFAULT_CATEGORY) as IseCategory;
    this.opts.ent = options.ent || DEFAULT_ENT;
    this.opts.rst = options.rst || DEFAULT_RST;
    this.opts.onResult = options.onResult || this.opts.onResult;
    this.opts.onError = options.onError || this.opts.onError;
    this.opts.onOpen = options.onOpen || this.opts.onOpen;
    this.opts.onClose = options.onClose || this.opts.onClose;

    const url = await buildSignedIseUrl();
    console.debug('[XFYUN-ISE] Connecting WebSocket...', url);
    this.state = 'connecting';
    this.ws = new WebSocket(url);

    this.ws.onopen = () => {
      this.state = 'open';
      console.debug('[XFYUN-ISE] WebSocket open');
      this.opts.onOpen();
      // Send an immediate first frame to start the session, even if no audio yet
      try { this.sendFirstFrame(); } catch (e) { console.error('[XFYUN-ISE] sendFirstFrame error', e); }
      this.startFramePump();
    };

    this.ws.onmessage = (evt) => {
      // console.debug('[XFYUN-ISE] Message', evt.data);
      this.handleMessage(evt.data);
    };

    this.ws.onerror = (evt) => {
      this.state = 'error';
      console.error('[XFYUN-ISE] WebSocket error', evt);
      this.opts.onError(new Error('ISE WebSocket error'));
    };

    this.ws.onclose = () => {
      this.state = 'closed';
      console.debug('[XFYUN-ISE] WebSocket closed');
      this.stopFramePump();
      this.opts.onClose();
    };
  }

  sendAudio(buffer: ArrayBuffer) {
    if (this.closed) return;
    this.sendQueue.push(buffer);
  }

  async stop(): Promise<void> {
    this.closed = true;
    this.flushFinalFrame();
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      try { this.ws.close(); } catch {}
    }
  }

  getState(): IseState { return this.state; }

  private startFramePump() {
    if (this.frameTimer) return;
    const intervalMs = 40;
    this.frameTimer = window.setInterval(() => {
      try { this.pumpFrame(); } catch (e) { this.opts.onError(e as any); }
    }, intervalMs);
  }

  private stopFramePump() {
    if (this.frameTimer) { clearInterval(this.frameTimer); this.frameTimer = null; }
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

    const isFirst = !this.firstFrame;
    const isEnd = this.closed && this.sendQueue.length === 0;

    const targetBytes = 1280; // ~40ms at 16k 16bit mono
    const payload = !isEnd ? this.concatQueued(targetBytes) : null;
    // If it's the very first frame and no payload yet, do nothing here;
    // the initial status-0 frame is already sent in onopen.
    if (isFirst && (!payload || payload.byteLength === 0) && !isEnd) return;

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
        ent: this.opts.ent,                // engine, e.g., 'en_vip'
        category: this.opts.category,      // read_sentence / read_word / read_chapter
        rst: this.opts.rst,                // 'xml' for detailed scoring
        text: base64FromString(this.opts.referenceText),
      };
    }

    try {
      this.ws!.send(JSON.stringify(dataObj));
      // console.debug('[XFYUN-ISE] Sent frame', dataObj.data.status, payload ? (payload as ArrayBuffer).byteLength : 0);
    } catch (e) {
      console.error('[XFYUN-ISE] Send frame failed', e);
      this.opts.onError(e as any);
    }
    if (isFirst) this.firstFrame = true;

    if (isEnd) this.stopFramePump();
  }

  private flushFinalFrame() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (!this.firstFrame) {
      this.ws.send(JSON.stringify({
        common: { app_id: APP_ID },
        business: {
          ent: this.opts.ent,
          category: this.opts.category,
          rst: this.opts.rst,
          text: base64FromString(this.opts.referenceText),
        },
        data: {
          status: 0,
          format: 'audio/L16;rate=16000',
          encoding: 'raw',
          audio: ''
        }
      }));
      this.firstFrame = true;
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

  // Send initial status-0 frame immediately on open to start the session
  private sendFirstFrame() {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    if (this.firstFrame) return;
    const dataObj: any = {
      common: { app_id: APP_ID },
      business: {
        ent: this.opts.ent,
        category: this.opts.category,
        rst: this.opts.rst,
        text: base64FromString(this.opts.referenceText),
      },
      data: {
        status: 0,
        format: 'audio/L16;rate=16000',
        encoding: 'raw',
        audio: ''
      }
    };
    this.ws.send(JSON.stringify(dataObj));
    this.firstFrame = true;
    console.debug('[XFYUN-ISE] First frame sent');
  }

  private handleMessage(raw: any) {
    try {
      const msg = typeof raw === 'string' ? JSON.parse(raw) : JSON.parse(new TextDecoder().decode(raw));
      const { code, message, data } = msg || {};
      if (code !== 0) {
        this.opts.onError(new Error(`ISE error ${code}: ${message}`));
        return;
      }
      if (!data) return;
      // ISE returns result in data.result with 'xml' content base64 or plain string depending on rst
      const result = data?.result;
      if (!result) return;

      let xmlString = '';
      if (typeof result === 'string') {
        xmlString = result; // plain xml string
      } else if (typeof result?.xml === 'string') {
        // Some responses use xml field base64-encoded
        try {
          xmlString = decodeBase64ToString(result.xml);
        } catch {
          xmlString = result.xml;
        }
      } else if (typeof result?.data === 'string') {
        // Some variants use 'data' for base64 xml
        try {
          xmlString = decodeBase64ToString(result.data);
        } catch {
          xmlString = result.data;
        }
      }

      if (xmlString) {
        const summary = parseIseXml(xmlString);
        this.opts.onResult(summary, xmlString, msg);
      }
    } catch (e) {
      this.opts.onError(e as any);
    }
  }
}

function decodeBase64ToString(b64: string): string {
  const str = atob(b64);
  // Convert binary string to UTF-8
  const bytes = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i);
  return new TextDecoder('utf-8').decode(bytes);
}

  // Very lightweight XML parser to pick common fields. We use DOMParser here.
  function parseIseXml(xml: string): IseSummary {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(xml, 'application/xml');

      // Many engines provide <read_sentence> or <read_word> root
      const total = doc.querySelector('read_sentence, read_word, read_chapter');
      const totalScoreAttr = total?.getAttribute('total_score');
      const totalScore = totalScoreAttr ? parseFloat(totalScoreAttr) : undefined;

    const summary: IseSummary = {
      totalScore: isNaN(Number(totalScore)) ? undefined : totalScore,
      // Some schemas include sub-scores as attributes
      fluencyScore: parseFloat(total?.getAttribute('fluency_score') || '') || undefined,
      integrityScore: parseFloat(total?.getAttribute('integrity_score') || '') || undefined,
      rhythmScore: parseFloat(total?.getAttribute('rhythm_score') || '') || undefined,
      details: { words: [] }
    };

    // Extract word-level scores: <word content="..." ... score=".." beg_pos=".." end_pos=".." />
    const words = Array.from(doc.querySelectorAll('word'));
    for (const w of words) {
      (summary.details!.words as any).push({
        content: w.getAttribute('content') || '',
        score: parseFloat(w.getAttribute('score') || '') || undefined,
        start: parseInt(w.getAttribute('beg_pos') || ''),
        end: parseInt(w.getAttribute('end_pos') || '')
      });
    }
    return summary;
  } catch {
    return {};
  }
}
