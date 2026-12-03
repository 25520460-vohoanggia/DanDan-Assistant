import { useEffect, useState } from 'react';
import {
  SCAM_ARCHETYPES,
  analyzeScamHeuristic,
  localSemanticSearch,
  redactPiiLocally,
  restorePiiLocally
} from './edgeAiHeuristics';

const MODEL_ID = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';

class EdgeAiController {
  constructor() {
    this.worker = null;
    this.reqSeq = 0;
    this.pending = new Map();
    this.listeners = new Set();
    this.localCollections = new Map();
    this.warmUpScheduled = false;
    this.loadStarted = false;
    this.settledLite = false;

    this.state = {
      status: 'idle', // 'idle' | 'loading' | 'ready' | 'ready-lite' | 'fallback'
      progress: 0,
      backend: 'Edge Cục bộ',
      modelId: MODEL_ID,
      inferencesCount: 0,
      lastLatencyMs: 0,
      indexedVectorsCount: SCAM_ARCHETYPES.length,
      piiRedactedCount: 0,
      scamsBlockedCount: 0,
      collectionCounts: {
        notes: 0,
        emails: 0,
        schedules: 0,
        briefArticles: 0
      },
      lastError: ''
    };
  }

  getState() {
    return this.state;
  }

  subscribe(listener) {
    this.listeners.add(listener);
    listener(this.state);
    return () => this.listeners.delete(listener);
  }

  emit(patch = {}) {
    this.state = {
      ...this.state,
      ...patch
    };
    this.listeners.forEach((fn) => {
      try {
        fn(this.state);
      } catch {
        // Ignore subscriber errors
      }
    });
  }

  terminateWorker() {
    if (this.worker) {
      try {
        this.worker.terminate();
      } catch {
        // Ignore termination failures
      }
      this.worker = null;
    }
    for (const [reqId, pendingReq] of this.pending.entries()) {
      clearTimeout(pendingReq.timer);
      pendingReq.reject(new Error('Worker settled to On-Device Fast Engine'));
      this.pending.delete(reqId);
    }
  }

  settleReadyLite(reason = '') {
    this.settledLite = true;
    this.terminateWorker();
    this.emit({
      status: 'ready-lite',
      progress: 100,
      backend: 'On-Device Fast Engine',
      lastError: reason
    });
    return { status: 'ready-lite', backend: 'On-Device Fast Engine' };
  }

  ensureWorker() {
    if (this.settledLite) return null;
    if (this.worker) return this.worker;
    if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;

    try {
      this.worker = new Worker(new URL('../workers/edgeAi.worker.js', import.meta.url), {
        type: 'module'
      });
      this.worker.onmessage = (event) => {
        const data = event.data || {};
        if (data.type === 'status') {
          if ((this.settledLite || this.state.status === 'ready') && data.status === 'loading') {
            return;
          }
          if (data.status === 'ready-lite' || data.status === 'fallback') {
            this.settleReadyLite(data.error || '');
            return;
          }
          this.emit({
            status: data.status || this.state.status,
            progress: Number.isFinite(data.progress) ? data.progress : this.state.progress,
            backend: data.backend || this.state.backend,
            lastError: data.error || ''
          });
          return;
        }
        const pendingReq = this.pending.get(data.reqId);
        if (pendingReq) {
          clearTimeout(pendingReq.timer);
          this.pending.delete(data.reqId);
          if (data.ok) {
            pendingReq.resolve(data.result);
          } else {
            pendingReq.reject(new Error(data.error || 'Edge worker failure'));
          }
        }
      };
      this.worker.onerror = () => {
        this.settleReadyLite();
      };
    } catch {
      this.settleReadyLite();
    }
    return this.worker;
  }

  scheduleWarmUp() {
    if (this.warmUpScheduled || this.loadStarted || this.settledLite || typeof window === 'undefined') return;
    this.warmUpScheduled = true;
    window.setTimeout(() => {
      this.loadModel().catch(() => {});
    }, 1800);
  }

  callWorker(action, payload, timeoutMs = 2400) {
    const worker = this.ensureWorker();
    if (!worker) return Promise.reject(new Error('No Web Worker'));

    const reqId = `edge_${++this.reqSeq}`;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(reqId);
        reject(new Error('Edge worker timeout'));
      }, timeoutMs);

      this.pending.set(reqId, { resolve, reject, timer });
      worker.postMessage({ reqId, action, payload });
    });
  }

  async loadModel({ forceRetry = false } = {}) {
    if (forceRetry && this.state.status !== 'ready') {
      this.settledLite = false;
      this.loadStarted = false;
    }
    if (this.state.status === 'ready') return { status: 'ready', backend: this.state.backend };
    if (this.settledLite) return { status: 'ready-lite', backend: this.state.backend };
    if (this.loadStarted && this.state.status === 'loading') {
      return { status: 'loading', backend: this.state.backend };
    }
    this.loadStarted = true;
    const worker = this.ensureWorker();
    if (!worker) {
      return this.settleReadyLite();
    }
    try {
      const res = await this.callWorker('loadModel', {}, 15000);
      if (res?.status === 'ready-lite' || res?.status === 'fallback') {
        return this.settleReadyLite();
      }
      return res;
    } catch (err) {
      return this.settleReadyLite(err?.message || '');
    }
  }

  recomputeIndexedCount() {
    let total = SCAM_ARCHETYPES.length;
    const nextCounts = { ...this.state.collectionCounts };
    for (const [key, list] of this.localCollections.entries()) {
      const len = Array.isArray(list) ? list.length : 0;
      nextCounts[key] = len;
      total += len;
    }
    this.emit({
      indexedVectorsCount: total,
      collectionCounts: nextCounts
    });
  }

  async indexCollection(collection, items = []) {
    const normalized = (Array.isArray(items) ? items : [])
      .map((item) => ({
        id: item.id,
        text: String(item.text || '').trim(),
        meta: item.meta || {}
      }))
      .filter((item) => item.text);

    this.localCollections.set(collection, normalized);
    this.recomputeIndexedCount();

    const worker = this.ensureWorker();
    if (!worker) {
      return { count: normalized.length, totalVectors: this.state.indexedVectorsCount, engine: 'edge-local' };
    }

    try {
      const res = await this.callWorker('indexCollection', { collection, items: normalized }, 3500);
      if (Number.isFinite(res?.totalVectors)) {
        this.emit({ indexedVectorsCount: res.totalVectors });
      }
      return res;
    } catch {
      return { count: normalized.length, totalVectors: this.state.indexedVectorsCount, engine: 'edge-local' };
    }
  }

  async semanticSearch(query, collection = 'notes', topK = 4) {
    const cleanQuery = String(query || '').trim();
    const localItems = this.localCollections.get(collection) || [];
    if (!cleanQuery || localItems.length === 0) {
      return { matches: [], elapsedMs: 1, engine: 'edge-local' };
    }

    let result;
    if (this.state.status === 'ready') {
      try {
        result = await this.callWorker('semanticSearch', { query: cleanQuery, collection, topK }, 2200);
      } catch {
        result = localSemanticSearch(cleanQuery, localItems, topK);
      }
    } else {
      result = localSemanticSearch(cleanQuery, localItems, topK);
    }

    this.emit({
      inferencesCount: this.state.inferencesCount + 1,
      lastLatencyMs: Math.max(1, Number(result?.elapsedMs || 2))
    });
    return result;
  }

  async analyzeScamOnDevice(text) {
    const cleanText = String(text || '').trim();
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    let result;

    if (this.state.status === 'ready') {
      try {
        result = await this.callWorker('analyzeScam', { text: cleanText }, 2400);
      } catch {
        result = analyzeScamHeuristic(cleanText);
      }
    } else {
      result = analyzeScamHeuristic(cleanText);
    }

    const elapsedMs = Math.max(1, Number(result?.elapsedMs || Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0)));
    result.elapsedMs = elapsedMs;

    this.emit({
      inferencesCount: this.state.inferencesCount + 1,
      lastLatencyMs: elapsedMs,
      scamsBlockedCount:
        this.state.scamsBlockedCount + (result.verdict === 'nguy_co_lua_dao' ? 1 : 0)
    });
    return result;
  }

  redactPii(text) {
    const result = redactPiiLocally(text);
    if (result.count > 0) {
      this.emit({
        piiRedactedCount: this.state.piiRedactedCount + result.count
      });
    }
    return result;
  }

  restorePii(text, redactions) {
    return restorePiiLocally(text, redactions);
  }
}

export const edgeAiEngine = new EdgeAiController();

export function useEdgeAi() {
  const [edgeState, setEdgeState] = useState(() => edgeAiEngine.getState());

  useEffect(() => {
    edgeAiEngine.scheduleWarmUp();
    return edgeAiEngine.subscribe(setEdgeState);
  }, []);

  return {
    ...edgeState,
    loadModel: () => edgeAiEngine.loadModel(),
    indexCollection: (c, items) => edgeAiEngine.indexCollection(c, items),
    semanticSearch: (q, c, k) => edgeAiEngine.semanticSearch(q, c, k),
    analyzeScamOnDevice: (text) => edgeAiEngine.analyzeScamOnDevice(text),
    redactPii: (text) => edgeAiEngine.redactPii(text),
    restorePii: (text, redactions) => edgeAiEngine.restorePii(text, redactions)
  };
}
