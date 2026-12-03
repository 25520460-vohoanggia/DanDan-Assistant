import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { calculateFinanceSummary } from '../services/financeService.js';
import { VIETNAM_CITIES } from '../services/weatherService.js';
import { mapEmailMessage, mapSchedule, mapTimer, sanitizeUser } from '../store.js';

function toEmailDto(row) {
  if (!row) return null;
  if ('proposalStatus' in row && !('proposal_status' in row)) {
    return row;
  }
  return mapEmailMessage(row);
}

/**
 * Single-shot parallel workspace bootstrap endpoint.
 * Fetches user, schedules, timers, notes, finance transactions + summary, and emails
 * concurrently in 1 HTTP roundtrip (decoupled from slow AI briefing synthesis).
 */
export function createWorkspaceRouter(store, requireAuth) {
  const router = express.Router();
  router.use(requireAuth);

  router.get(
    '/bootstrap',
    asyncHandler(async (req, res) => {
      const [userRow, scheduleRows, timerRows, notes, transactions, emailRows, prefs] = await Promise.all([
        store.getUserById(req.user),
        store.listSchedules(req.user),
        store.listTimers(req.user),
        store.listNotes(req.user),
        store.getAllFinanceTransactionsForSummary(req.user),
        store.listEmailMessages(req.user, { archived: 'all' }),
        typeof store.getUserPreferences === 'function' ? store.getUserPreferences(req.user) : Promise.resolve(null)
      ]);

      const schedules = (scheduleRows || []).map(mapSchedule);
      const timers = (timerRows || []).map(mapTimer);
      const txList = Array.isArray(transactions) ? transactions : [];
      const financeSummary = calculateFinanceSummary(txList, { weeklyBudgetVnd: prefs?.weeklyBudgetVnd });
      const emails = (emailRows || []).map(toEmailDto);
      const pendingEmailCount = emails.filter((e) => !e.isArchived && e.proposalStatus === 'pending').length;

      return res.json({
        ok: true,
        user: sanitizeUser(userRow),
        cities: VIETNAM_CITIES,
        schedules,
        timers,
        notes: Array.isArray(notes) ? notes : [],
        financeSummary,
        transactions: txList,
        emails,
        pendingEmailCount,
        syncedAt: new Date().toISOString()
      });
    })
  );

  return router;
}
