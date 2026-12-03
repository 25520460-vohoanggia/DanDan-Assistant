import { edgeAiEngine } from '../services/edgeAiEngine';

function pad2(n) {
  return String(n).padStart(2, '0');
}

/**
 * Formats an ISO start/end timestamp pair into `HH:MM - HH:MM · DD/MM` (local browser time).
 */
export function formatProposalScheduleRange(startTime, endTime = null) {
  if (!startTime) return '';
  const start = new Date(startTime);
  if (Number.isNaN(start.getTime())) return '';
  const startClock = `${pad2(start.getHours())}:${pad2(start.getMinutes())}`;
  const datePart = `${pad2(start.getDate())}/${pad2(start.getMonth() + 1)}`;
  const end = endTime ? new Date(endTime) : null;
  const hasRange = end && !Number.isNaN(end.getTime()) && end.getTime() > start.getTime();
  const timePart = hasRange ? `${startClock} – ${pad2(end.getHours())}:${pad2(end.getMinutes())}` : startClock;
  return `${timePart} · ${datePart}`;
}

/**
 * Resolves a stored `_clientKey` or numeric ID against current workspace schedules so rapid follow-ups target the persisted ID.
 */
function resolveLiveId(ref, items = []) {
  if (!ref || ref.id === undefined || ref.id === null) return null;
  const match = items.find(
    (it) =>
      String(it.id) === String(ref.id) ||
      (ref.clientKey && it._clientKey === ref.clientKey) ||
      (ref.title && String(it.id).startsWith('tmp_') === false && it.title === ref.title)
  );
  return match?.id ?? ref.id;
}

/**
 * Builds compact, PII-redacted live workspace context and conversation turns for `/api/ai/command`.
 */
export function buildAiContextPayload({
  schedules = [],
  notes = [],
  history = [],
  lastReferenced = {}
}) {
  const redact = (txt) => edgeAiEngine.redactPii(String(txt || '')).redactedText || '';

  const compactSchedules = schedules.slice(0, 20).map((s) => ({
    id: s.id,
    title: redact(s.title),
    startTime: s.startTime,
    endTime: s.endTime || null,
    priority: s.priority || 'other',
    category: s.category || 'personal',
    notes: redact(s.description || s.notes || '')
  }));

  const compactNotes = notes.slice(0, 12).map((n) => ({
    id: n.id,
    title: redact(n.title),
    category: n.category || 'personal',
    dueAt: n.dueAt || null
  }));

  const compactHistory = (Array.isArray(history) ? history : []).slice(-6).map((h) => ({
    role: h.role || 'user',
    text: redact(h.text || h.summary || ''),
    entities: Array.isArray(h.entities)
      ? h.entities.map((ent) => ({
          entityType: ent.entityType,
          id: ent.entityType === 'schedule' ? resolveLiveId(ent, schedules) : resolveLiveId(ent, notes),
          title: redact(ent.title || '')
        }))
      : []
  }));

  const lastReferencedScheduleId = lastReferenced?.schedule
    ? resolveLiveId(lastReferenced.schedule, schedules)
    : undefined;
  const lastReferencedNoteId = lastReferenced?.note
    ? resolveLiveId(lastReferenced.note, notes)
    : undefined;

  return {
    context: {
      schedules: compactSchedules,
      notes: compactNotes,
      lastReferencedScheduleId,
      lastReferencedNoteId
    },
    history: compactHistory
  };
}

/**
 * Dispatches approved AI proposals through WorkspaceContext CRUD actions so UI updates optimistically (<16ms) and syncs cleanly.
 */
export async function executeProposalsViaWorkspace(proposals = [], workspace) {
  const results = [];
  const entityRefs = [];

  for (const prop of proposals) {
    if (!prop) continue;

    if (prop.kind === 'create_schedule') {
      const startTime = prop.startTime;
      const endTime =
        prop.endTime ||
        (startTime && !Number.isNaN(Date.parse(startTime))
          ? new Date(Date.parse(startTime) + 60 * 60 * 1000).toISOString()
          : null);
      const descParts = [prop.location ? `Địa điểm: ${prop.location}` : '', prop.notes || ''].filter(Boolean);
      const item = workspace.createSchedule({
        title: prop.title,
        description: descParts.join(' · '),
        startTime,
        endTime,
        category: prop.category || 'work',
        priority: prop.priority || 'important_urgent',
        reminderMinutes: 15
      });
      if (item) {
        results.push({ kind: prop.kind, operation: 'create', entityType: 'schedule', id: item.id, item });
        entityRefs.push({ entityType: 'schedule', id: item.id, clientKey: item._clientKey, title: item.title });
      }
    } else if (prop.kind === 'update_schedule') {
      const targetId = prop.targetId;
      const patch = {
        ...(prop.patch || {}),
        ...(prop.title !== undefined ? { title: prop.title } : {}),
        ...(prop.startTime !== undefined ? { startTime: prop.startTime } : {}),
        ...(prop.endTime !== undefined ? { endTime: prop.endTime } : {})
      };
      const updated = await workspace.updateSchedule(targetId, patch);
      if (updated) {
        results.push({ kind: prop.kind, operation: 'update', entityType: 'schedule', id: updated.id, item: updated });
        entityRefs.push({ entityType: 'schedule', id: updated.id, clientKey: updated._clientKey, title: updated.title });
      }
    } else if (prop.kind === 'delete_schedule') {
      const ok = await workspace.deleteSchedule(prop.targetId);
      if (ok) {
        results.push({ kind: prop.kind, operation: 'delete', entityType: 'schedule', id: prop.targetId });
      }
    } else if (prop.kind === 'create_note') {
      const item = workspace.createNote({
        title: prop.title,
        content: prop.content || prop.title,
        category: prop.category || 'personal',
        dueAt: prop.dueAt || null,
        isPinned: Boolean(prop.isPinned)
      });
      if (item) {
        results.push({ kind: prop.kind, operation: 'create', entityType: 'note', id: item.id, item });
        entityRefs.push({ entityType: 'note', id: item.id, clientKey: item._clientKey, title: item.title });
      }
    } else if (prop.kind === 'update_note') {
      const patch = {
        ...(prop.patch || {}),
        ...(prop.title !== undefined ? { title: prop.title } : {}),
        ...(prop.content !== undefined ? { content: prop.content } : {})
      };
      const updated = await workspace.updateNote(prop.targetId, patch);
      if (updated) {
        results.push({ kind: prop.kind, operation: 'update', entityType: 'note', id: updated.id, item: updated });
        entityRefs.push({ entityType: 'note', id: updated.id, clientKey: updated._clientKey, title: updated.title });
      }
    } else if (prop.kind === 'delete_note') {
      const ok = await workspace.deleteNote(prop.targetId);
      if (ok) {
        results.push({ kind: prop.kind, operation: 'delete', entityType: 'note', id: prop.targetId });
      }
    } else if (prop.kind === 'log_finance') {
      const item = workspace.createTransaction({
        platform: prop.platform || 'momo',
        type: prop.type || 'expense',
        amount: prop.amount,
        category: prop.category || 'Khác',
        description: prop.description,
        transactionTime: prop.occurredAt || new Date().toISOString(),
        source: 'ai_command',
        isFlagged: Boolean(prop.isFlagged),
        note: prop.anomalyWarning || ''
      });
      if (item) {
        results.push({ kind: prop.kind, operation: 'create', entityType: 'transaction', id: item.id, item });
        entityRefs.push({ entityType: 'transaction', id: item.id, clientKey: item._clientKey, title: item.description });
      }
    } else if (prop.kind === 'delete_transaction') {
      const ok = await workspace.deleteTransaction(prop.targetId);
      if (ok) {
        results.push({ kind: prop.kind, operation: 'delete', entityType: 'transaction', id: prop.targetId });
      }
    } else if (prop.kind === 'start_focus') {
      const durationSeconds = Math.max(60, Number(prop.durationMinutes || 25) * 60);
      const item = await workspace.createTimerSession({
        label: prop.taskTitle || 'Phiên tập trung sâu',
        durationSeconds
      });
      if (item) {
        results.push({ kind: prop.kind, operation: 'create', entityType: 'focus', id: item.id, item });
      }
    }
  }

  return {
    ok: results.length > 0 || proposals.length === 0,
    executedCount: results.length,
    results,
    entityRefs
  };
}
