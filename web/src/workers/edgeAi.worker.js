import {
  SCAM_ARCHETYPES,
  analyzeScamHeuristic,
  localSemanticSearch
} from '../services/edgeAiHeuristics.js';

const MODEL_ID = 'Xenova/paraphrase-multilingual-MiniLM-L12-v2';
const collections = new Map();
const embeddingCache = new Map();
const scamVectorMap = new Map();

let extractor = null;
let loadPromise = null;
let activeBackend = 'Edge Cục bộ';
let currentStatus = 'idle';

function postStatus(status, progress, backend, error = '') {
  currentStatus = status;
  activeBackend = backend;
  self.postMessage({
    type: 'status',
    status,
    progress,
    backend,
    modelId: MODEL_ID,
    error
  });
}

function cosineNormalized(a, b) {
  if (!a || !b || a.length !== b.length) return 0;
  let dot = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
  }
  return Math.max(0, Math.min(1, dot));
}

async function embedText(text) {
  const key = String(text || '').trim();
  if (!key || !extractor) return null;
  if (embeddingCache.has(key)) return embeddingCache.get(key);
  const output = await extractor(key, { pooling: 'mean', normalize: true });
  const vec = output?.data ? new Float32Array(output.data) : null;
  if (vec) {
    if (embeddingCache.size > 600) {
      const firstKey = embeddingCache.keys().next().value;
      embeddingCache.delete(firstKey);
    }
    embeddingCache.set(key, vec);
  }
  return vec;
}

async function embedCollectionsAndScams() {
  if (!extractor) return;
  for (const arch of SCAM_ARCHETYPES) {
    const vec = await embedText(`${arch.title}. ${arch.description} ${arch.sampleText}`);
    if (vec) scamVectorMap.set(arch.id, vec);
  }
  for (const [, entry] of collections.entries()) {
    for (const item of entry.items) {
      if (!entry.vectors.has(item.id) && item.text) {
        const vec = await embedText(item.text);
        if (vec) entry.vectors.set(item.id, vec);
      }
    }
  }
}

async function loadPipeline() {
  if (extractor) return { status: 'ready', backend: activeBackend };
  if (loadPromise) return loadPromise;

  const WATCHDOG_MS = 14500;
  let aborted = false;

  loadPromise = (async () => {
    let watchdogTimer;
    try {
      postStatus('loading', 8, 'Đang khởi tạo ONNX...');
      const { pipeline, env } = await import('@huggingface/transformers');
      env.allowLocalModels = false;
      env.useBrowserCache = true;
      if (env?.backends?.onnx?.wasm) {
        env.backends.onnx.wasm.numThreads = self.crossOriginIsolated ? 2 : 1;
        env.backends.onnx.wasm.proxy = false;
      }

      let chosenDevice = 'wasm';
      try {
        if (typeof navigator !== 'undefined' && navigator.gpu) {
          const adapter = await navigator.gpu.requestAdapter();
          if (adapter) chosenDevice = 'webgpu';
        }
      } catch {
        chosenDevice = 'wasm';
      }

      const progressCallback = (info) => {
        if (aborted || extractor) return;
        if (info?.status === 'progress' && Number.isFinite(info.progress)) {
          postStatus('loading', Math.max(10, Math.min(96, Math.round(info.progress))), chosenDevice === 'webgpu' ? 'WebGPU' : 'WASM');
        }
      };

      const loadTask = (async () => {
        try {
          return await pipeline('feature-extraction', MODEL_ID, {
            dtype: 'q8',
            device: chosenDevice,
            progress_callback: progressCallback
          });
        } catch (deviceErr) {
          if (chosenDevice === 'webgpu') {
            chosenDevice = 'wasm';
            return await pipeline('feature-extraction', MODEL_ID, {
              dtype: 'q8',
              device: 'wasm',
              progress_callback: progressCallback
            });
          }
          throw deviceErr;
        }
      })();

      extractor = await Promise.race([
        loadTask,
        new Promise((_, reject) => {
          watchdogTimer = setTimeout(() => {
            aborted = true;
            reject(new Error('ONNX initialization timeout'));
          }, WATCHDOG_MS);
        })
      ]);

      const label = chosenDevice === 'webgpu' ? 'WebGPU' : 'WASM';
      postStatus('loading', 97, label);
      await embedCollectionsAndScams();
      postStatus('ready', 100, label);
      return { status: 'ready', backend: label };
    } catch (err) {
      aborted = true;
      extractor = null;
      postStatus('ready-lite', 100, 'On-Device Fast Engine', err?.message || 'Ready-lite active');
      return { status: 'ready-lite', backend: 'On-Device Fast Engine' };
    } finally {
      clearTimeout(watchdogTimer);
      loadPromise = null;
    }
  })();

  return loadPromise;
}

function countTotalVectors() {
  let total = Math.max(SCAM_ARCHETYPES.length, scamVectorMap.size);
  for (const entry of collections.values()) {
    total += entry.items.length;
  }
  return total;
}

self.onmessage = async (event) => {
  const { reqId, action, payload } = event.data || {};
  const t0 = performance.now();

  try {
    if (action === 'loadModel') {
      const res = await loadPipeline();
      self.postMessage({ reqId, ok: true, result: res });
      return;
    }

    if (action === 'indexCollection') {
      const name = String(payload?.collection || 'default');
      const rawItems = Array.isArray(payload?.items) ? payload.items : [];
      const items = rawItems
        .map((it) => ({
          id: it.id,
          text: String(it.text || '').trim(),
          meta: it.meta || {}
        }))
        .filter((it) => it.text);

      const vectors = new Map();
      if (extractor) {
        for (const item of items) {
          const vec = await embedText(item.text);
          if (vec) vectors.set(item.id, vec);
        }
      }
      collections.set(name, { items, vectors });
      self.postMessage({
        reqId,
        ok: true,
        result: {
          collection: name,
          count: items.length,
          totalVectors: countTotalVectors(),
          elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
          engine: extractor ? 'edge-onnx' : 'edge-local'
        }
      });
      return;
    }

    if (action === 'semanticSearch') {
      const query = String(payload?.query || '').trim();
      const name = String(payload?.collection || 'notes');
      const topK = Math.max(1, Number(payload?.topK || 4));
      const entry = collections.get(name);
      if (!entry || entry.items.length === 0 || !query) {
        self.postMessage({
          reqId,
          ok: true,
          result: { matches: [], elapsedMs: 1, engine: extractor ? 'edge-onnx' : 'edge-local' }
        });
        return;
      }

      if (extractor && entry.vectors.size > 0) {
        const qVec = await embedText(query);
        if (qVec) {
          const matches = entry.items
            .map((item) => {
              const iVec = entry.vectors.get(item.id);
              const score = iVec ? cosineNormalized(qVec, iVec) : 0;
              return { id: item.id, score: Number(score.toFixed(4)), meta: item.meta };
            })
            .sort((a, b) => b.score - a.score)
            .slice(0, topK);

          self.postMessage({
            reqId,
            ok: true,
            result: {
              matches,
              elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
              engine: 'edge-onnx'
            }
          });
          return;
        }
      }

      const localRes = localSemanticSearch(query, entry.items, topK);
      self.postMessage({ reqId, ok: true, result: localRes });
      return;
    }

    if (action === 'analyzeScam') {
      const text = String(payload?.text || '');
      let semanticMatches = [];
      let usedOnnx = false;

      if (extractor && scamVectorMap.size > 0 && text.trim()) {
        const qVec = await embedText(text);
        if (qVec) {
          usedOnnx = true;
          semanticMatches = SCAM_ARCHETYPES.map((arch) => ({
            id: arch.id,
            score: Number(cosineNormalized(qVec, scamVectorMap.get(arch.id)).toFixed(4)),
            meta: arch
          }))
            .sort((a, b) => b.score - a.score)
            .slice(0, 3);
        }
      }

      const analysis = analyzeScamHeuristic(text, semanticMatches);
      analysis.engine = usedOnnx ? 'edge-onnx' : 'edge-heuristic';
      analysis.elapsedMs = Math.max(1, Math.round(performance.now() - t0));
      self.postMessage({ reqId, ok: true, result: analysis });
      return;
    }

    self.postMessage({ reqId, ok: false, error: `Unknown Edge AI action: ${action}` });
  } catch (err) {
    self.postMessage({
      reqId,
      ok: false,
      error: err?.message || 'Edge AI worker error'
    });
  }
};
