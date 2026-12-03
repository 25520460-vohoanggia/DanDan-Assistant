import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  ACHIEVEMENTS_CATALOG,
  BASE_SESSION_FP,
  BREAK_DURATION_SECONDS,
  COLLECTION_CATALOG,
  DAILY_GOAL_BONUS_FP,
  DAILY_GOAL_MINUTES,
  FISHING_LEVELS,
  FOCUS_DURATION_SECONDS,
  FP_PER_VALID_MINUTE,
  MAX_FOCUS_MINUTES,
  MIN_FOCUS_MINUTES,
  MINUTE_DROP_TABLE,
  SHOP_CATALOG,
  STREAK_4_BONUS_FP,
  buildCollectionSummary,
  computeFishingLevel,
  computeSessionElapsedSeconds,
  getMinuteDropRates,
  getStarterItemIds,
  getTodayVnDate,
  getYesterdayVnDate,
  mapFishingProfile,
  mapFishingSession,
  rollMinuteDrop,
  sanitizeEquippedItems
} from '../services/fishingService.js';
import { resolveVocabularyWord } from '../services/fishingVocabService.js';

async function getUserFishingContext(store, userCtx) {
  const [profileRow, inventoryRows] = await Promise.all([
    store.getOrCreateFishingProfile(userCtx),
    store.listFishingInventory(userCtx)
  ]);
  const ownedIds = inventoryRows.map((r) => r.item_id);
  const profile = mapFishingProfile(profileRow, ownedIds);
  return { profileRow, ownedIds, profile };
}

function parseTempCatches(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

function parseAchievements(raw) {
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function syncRunningSessionCatches(
  store,
  userCtx,
  sessionRow,
  userLevel = 1,
  equippedItems = null,
  { forceCompleteMinutes = false } = {}
) {
  if (!sessionRow) return { sessionRow, newCatches: [] };
  if (
    sessionRow.mode !== 'focus' ||
    Boolean(sessionRow.is_interrupted) ||
    !Boolean(sessionRow.reward_eligible)
  ) {
    return { sessionRow, newCatches: [] };
  }
  if (!forceCompleteMinutes && sessionRow.status !== 'running') {
    return { sessionRow, newCatches: [] };
  }

  const nowMs = Date.now();
  const elapsed = computeSessionElapsedSeconds(sessionRow, nowMs);
  const maxMinutes = Math.max(1, Math.floor((Number(sessionRow.duration_seconds) || FOCUS_DURATION_SECONDS) / 60));
  const currentMinute = forceCompleteMinutes
    ? maxMinutes
    : Math.min(maxMinutes, Math.floor(elapsed / 60));
  const lastMinute = Number(sessionRow.last_caught_minute) || 0;

  if (currentMinute <= lastMinute) {
    return { sessionRow, newCatches: [] };
  }

  const existingTemp = parseTempCatches(sessionRow.temp_catches);
  const newCatches = [];
  for (let m = lastMinute + 1; m <= currentMinute; m += 1) {
    const drop = rollMinuteDrop(Math.random, { minute: m, userLevel, equippedItems });
    newCatches.push({
      minute: m,
      itemKey: drop.key,
      itemName: drop.name,
      category: drop.category,
      rarity: drop.rarity,
      tier: drop.tier,
      caughtAt: new Date(nowMs).toISOString()
    });
  }

  const mergedTemp = [...existingTemp, ...newCatches];
  const updatedRow = await store.updateFishingSession(userCtx, sessionRow.id, {
    lastCaughtMinute: currentMinute,
    tempCatches: mergedTemp
  });

  return { sessionRow: updatedRow || sessionRow, newCatches };
}

function parseTimestampMs(raw) {
  if (!raw) return NaN;
  const str = String(raw).trim();
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(str)
    ? `${str.replace(' ', 'T')}Z`
    : str;
  return Date.parse(normalized);
}

export function createFishingRouter(store, requireAuth) {
  const router = express.Router();
  router.use(requireAuth);

  router.get(
    '/state',
    asyncHandler(async (req, res) => {
      const [rawProfileRow, inventoryRows, rawActive, sessionRows, catchRows, ledgerRows] = await Promise.all([
        store.getOrCreateFishingProfile(req.user),
        store.listFishingInventory(req.user),
        store.getActiveFishingSession(req.user),
        store.listFishingSessions(req.user, 30),
        store.listFishingCatches(req.user, 250),
        store.listFishingLedger(req.user, 30)
      ]);

      const nowMs = Date.now();
      const todayVn = getTodayVnDate(new Date(nowMs));
      let profileRow = rawProfileRow;
      if (rawProfileRow?.daily_goal_date && rawProfileRow.daily_goal_date !== todayVn) {
        profileRow = await store.updateFishingProfile(req.user, {
          dailyValidMinutes: 0,
          dailyGoalClaimed: false,
          dailyGoalDate: todayVn
        });
      }

      const ownedIds = inventoryRows.map((r) => r.item_id);
      const profile = mapFishingProfile(profileRow, ownedIds);
      const { sessionRow: syncedActive } = await syncRunningSessionCatches(
        store,
        req.user,
        rawActive,
        profile.level,
        profile.equippedItems
      );
      const collection = buildCollectionSummary(catchRows);

      const todaySessions = sessionRows.filter((s) => {
        if (s.status !== 'completed' && s.status !== 'cancelled') return false;
        const tsMs = parseTimestampMs(s.started_at || s.created_at);
        if (!Number.isFinite(tsMs)) return false;
        return getTodayVnDate(new Date(tsMs)) === todayVn;
      });

      return res.json({
        ok: true,
        todayDate: todayVn,
        profile,
        activeSession: mapFishingSession(syncedActive, nowMs, profile.level, profile.equippedItems),
        recentSessions: todaySessions
          .slice(0, 12)
          .map((s) => mapFishingSession(s, nowMs, profile.level, profile.equippedItems)),
        collection,
        ledger: ledgerRows.map((l) => ({
          id: l.id,
          delta: Number(l.delta),
          balanceAfter: Number(l.balance_after),
          reason: l.reason,
          description: l.description,
          createdAt: l.created_at
        })),
        catalog: {
          levels: FISHING_LEVELS,
          minuteDropTable: MINUTE_DROP_TABLE,
          baseDropRates: getMinuteDropRates(1, profile.level, profile.equippedItems),
          shop: SHOP_CATALOG,
          collection: COLLECTION_CATALOG,
          achievements: ACHIEVEMENTS_CATALOG,
          rules: {
            minFocusMinutes: MIN_FOCUS_MINUTES,
            maxFocusMinutes: MAX_FOCUS_MINUTES,
            fpPerValidMinute: FP_PER_VALID_MINUTE,
            focusMinutes: FOCUS_DURATION_SECONDS / 60,
            breakMinutes: BREAK_DURATION_SECONDS / 60,
            baseSessionFp: BASE_SESSION_FP,
            streak4BonusFp: STREAK_4_BONUS_FP,
            dailyGoalMinutes: DAILY_GOAL_MINUTES,
            dailyGoalBonusFp: DAILY_GOAL_BONUS_FP
          }
        }
      });
    })
  );

  router.patch(
    '/profile',
    asyncHandler(async (req, res) => {
      const [profileRow, inventoryRows] = await Promise.all([
        store.getOrCreateFishingProfile(req.user),
        store.listFishingInventory(req.user)
      ]);
      const ownedIds = inventoryRows.map((r) => r.item_id);
      const currentProfile = mapFishingProfile(profileRow, ownedIds);
      const ownedSet = new Set(currentProfile.ownedItemIds);

      const patch = {};
      if (req.body?.characterGender === 'male' || req.body?.characterGender === 'female') {
        patch.characterGender = req.body.characterGender;
      }
      if (req.body?.equippedItems && typeof req.body.equippedItems === 'object') {
        patch.equippedItems = sanitizeEquippedItems(
          { ...currentProfile.equippedItems, ...req.body.equippedItems },
          ownedSet
        );
      }

      const updated = await store.updateFishingProfile(req.user, patch);
      return res.json({ ok: true, profile: mapFishingProfile(updated, ownedIds) });
    })
  );

  router.post(
    '/sessions/start',
    asyncHandler(async (req, res) => {
      const mode = req.body?.mode === 'break' ? 'break' : 'focus';
      const existing = await store.getActiveFishingSession(req.user);
      if (existing) {
        return res.status(409).json({
          error: 'Đang có phiên tập trung chưa kết thúc. Hãy tiếp tục hoặc đặt lại phiên hiện tại.',
          activeSession: mapFishingSession(existing)
        });
      }

      let durationMinutes = 25;
      if (mode === 'break') {
        durationMinutes = 5;
      } else if (req.body?.durationMinutes !== undefined) {
        const parsed = Math.floor(Number(req.body.durationMinutes));
        if (!Number.isFinite(parsed) || parsed < MIN_FOCUS_MINUTES || parsed > MAX_FOCUS_MINUTES) {
          return res.status(400).json({
            error: `Thời gian tập trung phải từ ${MIN_FOCUS_MINUTES} phút đến ${MAX_FOCUS_MINUTES / 60} giờ.`
          });
        }
        durationMinutes = parsed;
      } else if (req.body?.hours !== undefined || req.body?.minutes !== undefined) {
        const h = Math.max(0, Math.floor(Number(req.body?.hours) || 0));
        const m = Math.max(0, Math.floor(Number(req.body?.minutes) || 0));
        const total = h * 60 + m;
        if (total < MIN_FOCUS_MINUTES || total > MAX_FOCUS_MINUTES) {
          return res.status(400).json({
            error: `Thời gian tập trung phải từ ${MIN_FOCUS_MINUTES} phút đến ${MAX_FOCUS_MINUTES / 60} giờ.`
          });
        }
        durationMinutes = total;
      }

      const durationSeconds = durationMinutes * 60;
      const defaultLabel = mode === 'break' ? 'Nghỉ giải lao' : `Phiên tập trung ${durationMinutes} phút`;
      const rawLabel = String(req.body?.label || '').trim();
      const label = rawLabel ? rawLabel.slice(0, 80) : defaultLabel;

      const { profile } = await getUserFishingContext(store, req.user);

      const created = await store.createFishingSession(req.user, {
        mode,
        label,
        durationSeconds,
        startedAt: new Date().toISOString()
      });

      return res.status(201).json({
        ok: true,
        session: mapFishingSession(created, Date.now(), profile.level, profile.equippedItems)
      });
    })
  );

  router.post(
    '/sessions/:id/pause',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const session = await store.getFishingSessionById(req.user, id);
      if (!session) {
        return res.status(404).json({ error: 'Không tìm thấy phiên tập trung.' });
      }
      if (session.status === 'completed' || session.status === 'cancelled') {
        return res.status(400).json({ error: 'Phiên đã kết thúc.' });
      }

      const reason = String(req.body?.reason || 'manual').trim();
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const elapsedSeconds = computeSessionElapsedSeconds(session, nowMs);

      const isTabHiddenInterrupt =
        session.mode === 'focus' && (reason === 'tab_hidden' || reason === 'page_hide');
      const alreadyInterrupted = Boolean(session.is_interrupted);

      const updated = await store.updateFishingSession(req.user, id, {
        status: 'paused',
        accumulatedSeconds: elapsedSeconds,
        pausedAt: nowIso,
        isInterrupted: alreadyInterrupted || isTabHiddenInterrupt,
        interruptReason: alreadyInterrupted
          ? session.interrupt_reason
          : isTabHiddenInterrupt
            ? reason
            : session.interrupt_reason,
        rewardEligible: alreadyInterrupted || isTabHiddenInterrupt ? false : Boolean(session.reward_eligible)
      });

      if (isTabHiddenInterrupt) {
        await store.updateFishingProfile(req.user, { currentStreak: 0 });
      }

      const { profile } = await getUserFishingContext(store, req.user);
      return res.json({
        ok: true,
        session: mapFishingSession(updated, nowMs, profile.level, profile.equippedItems)
      });
    })
  );

  router.post(
    '/sessions/:id/resume',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const [session, { profile }] = await Promise.all([
        store.getFishingSessionById(req.user, id),
        getUserFishingContext(store, req.user)
      ]);
      if (!session) {
        return res.status(404).json({ error: 'Không tìm thấy phiên tập trung.' });
      }
      if (session.status === 'completed' || session.status === 'cancelled') {
        return res.status(400).json({ error: 'Phiên đã kết thúc, không thể tiếp tục.' });
      }
      if (session.status === 'running') {
        return res.json({ ok: true, session: mapFishingSession(session, Date.now(), profile.level, profile.equippedItems) });
      }

      const nowIso = new Date().toISOString();
      const updated = await store.updateFishingSession(req.user, id, {
        status: 'running',
        lastResumedAt: nowIso
      });

      return res.json({
        ok: true,
        session: mapFishingSession(updated, Date.now(), profile.level, profile.equippedItems)
      });
    })
  );

  router.post(
    '/sessions/:id/reset',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const session = await store.getFishingSessionById(req.user, id);
      if (!session) {
        return res.status(404).json({ error: 'Không tìm thấy phiên tập trung.' });
      }
      if (session.status === 'completed') {
        return res.status(400).json({ error: 'Phiên đã hoàn thành, không thể đặt lại.' });
      }

      const updated = await store.updateFishingSession(req.user, id, {
        status: 'cancelled',
        rewardEligible: false,
        tempCatches: []
      });

      return res.json({
        ok: true,
        session: mapFishingSession(updated)
      });
    })
  );

  router.post(
    '/sessions/:id/tick',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const [session, { profile }] = await Promise.all([
        store.getFishingSessionById(req.user, id),
        getUserFishingContext(store, req.user)
      ]);
      if (!session) {
        return res.status(404).json({ error: 'Không tìm thấy phiên tập trung.' });
      }

      const { sessionRow, newCatches } = await syncRunningSessionCatches(
        store,
        req.user,
        session,
        profile.level,
        profile.equippedItems
      );
      return res.json({
        ok: true,
        newCatches,
        session: mapFishingSession(sessionRow, Date.now(), profile.level, profile.equippedItems)
      });
    })
  );

  router.post(
    '/sessions/:id/complete',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const session = await store.getFishingSessionById(req.user, id);
      if (!session) {
        return res.status(404).json({ error: 'Không tìm thấy phiên tập trung.' });
      }
      if (session.status === 'completed') {
        return res.status(409).json({ error: 'Phiên này đã được hoàn thành và ghi nhận trước đó.' });
      }
      if (session.status === 'cancelled') {
        return res.status(400).json({ error: 'Phiên đã bị hủy, không thể hoàn thành.' });
      }

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const elapsedSeconds = computeSessionElapsedSeconds(session, nowMs);
      const requiredSeconds = Number(session.duration_seconds) || FOCUS_DURATION_SECONDS;

      if (elapsedSeconds < requiredSeconds - 2) {
        return res.status(400).json({
          error: `Phiên chưa đủ thời gian quy định (${Math.floor(elapsedSeconds / 60)}/${Math.round(requiredSeconds / 60)} phút).`
        });
      }

      // Break completion never adds FP or fishing level
      if (session.mode === 'break') {
        const completedBreak = await store.updateFishingSession(req.user, id, {
          status: 'completed',
          accumulatedSeconds: requiredSeconds,
          completedAt: nowIso,
          fpAwarded: 0
        });
        const [profileRow, inventoryRows] = await Promise.all([
          store.getOrCreateFishingProfile(req.user),
          store.listFishingInventory(req.user)
        ]);
        return res.json({
          ok: true,
          session: mapFishingSession(completedBreak, nowMs),
          profile: mapFishingProfile(profileRow, inventoryRows.map((r) => r.item_id)),
          summary: {
            mode: 'break',
            valid: true,
            focusMinutesAdded: 0,
            fpAwarded: 0,
            fpBreakdown: [],
            catches: [],
            unlockedAchievements: []
          }
        });
      }

      // Interrupted focus session: completes cleanly with 0 FP and no level/collection rewards
      const isInterrupted = Boolean(session.is_interrupted) || !Boolean(session.reward_eligible);
      if (isInterrupted || Boolean(session.reward_claimed)) {
        const completedInterrupted = await store.updateFishingSession(req.user, id, {
          status: 'completed',
          accumulatedSeconds: requiredSeconds,
          completedAt: nowIso,
          rewardClaimed: false,
          fpAwarded: 0
        });
        const [profileRow, inventoryRows, catchRows] = await Promise.all([
          store.getOrCreateFishingProfile(req.user),
          store.listFishingInventory(req.user),
          store.listFishingCatches(req.user, 250)
        ]);
        const profile = mapFishingProfile(profileRow, inventoryRows.map((r) => r.item_id));
        return res.json({
          ok: true,
          session: mapFishingSession(completedInterrupted, nowMs),
          profile,
          collection: buildCollectionSummary(catchRows),
          summary: {
            mode: 'focus',
            valid: false,
            interrupted: true,
            focusMinutesAdded: 0,
            fpAwarded: 0,
            fpBreakdown: [],
            catches: [],
            oldLevel: profile.level,
            newLevel: profile.level,
            leveledUp: false,
            unlockedAchievements: []
          }
        });
      }

      // Valid Focus completion!
      const [profileRow, inventoryRows] = await Promise.all([
        store.getOrCreateFishingProfile(req.user),
        store.listFishingInventory(req.user)
      ]);
      const ownedIds = inventoryRows.map((r) => r.item_id);
      const profileBefore = mapFishingProfile(profileRow, ownedIds);
      const oldLevel = profileBefore.level;

      const { sessionRow: syncedSession } = await syncRunningSessionCatches(
        store,
        req.user,
        session,
        oldLevel,
        profileBefore.equippedItems,
        { forceCompleteMinutes: true }
      );
      const tempCatches = parseTempCatches(syncedSession.temp_catches);

      const focusMinutesAdded = Math.max(1, Math.round(requiredSeconds / 60));
      const newTotalValidMinutes = (Number(profileRow.total_valid_minutes) || 0) + focusMinutesAdded;
      const newLevel = computeFishingLevel(newTotalValidMinutes);
      const newCompletedSessions = (Number(profileRow.completed_sessions) || 0) + 1;
      const newStreak = (Number(profileRow.current_streak) || 0) + 1;

      const todayVn = getTodayVnDate(new Date(nowMs));
      const yesterdayVn = getYesterdayVnDate(new Date(nowMs));
      const prevLastDate = profileRow.last_focus_date || null;
      const prevDailyStreak = Math.max(0, Number(profileRow.daily_streak) || 0);
      const newDailyStreak =
        prevLastDate === todayVn
          ? Math.max(1, prevDailyStreak)
          : prevLastDate === yesterdayVn
            ? prevDailyStreak + 1
            : 1;

      const sameDay = profileRow.daily_goal_date === todayVn;
      const prevDailyMinutes = sameDay ? Number(profileRow.daily_valid_minutes) || 0 : 0;
      const newDailyMinutes = prevDailyMinutes + focusMinutesAdded;
      let dailyGoalClaimed = sameDay ? Boolean(profileRow.daily_goal_claimed) : false;

      let runningBalance = Math.max(0, Number(profileRow.fp_balance) || 0);
      let fpAwarded = 0;
      const fpBreakdown = [];

      // 1. Base FP proportional to valid minutes (2 FP / min -> 25m = 50 FP)
      const baseFpAmount = Math.max(2, Math.round(focusMinutesAdded * FP_PER_VALID_MINUTE));
      const baseRef = `session_${id}_base`;
      const baseLedger = await store.addFishingLedgerEntry(req.user, {
        delta: baseFpAmount,
        balanceAfter: runningBalance + baseFpAmount,
        reason: 'session_complete',
        referenceKey: baseRef,
        description: `Hoàn thành phiên tập trung ${focusMinutesAdded} phút`
      });
      if (baseLedger) {
        runningBalance += baseFpAmount;
        fpAwarded += baseFpAmount;
        fpBreakdown.push({
          reason: 'session_complete',
          label: `Hoàn thành phiên (${focusMinutesAdded} phút)`,
          amount: baseFpAmount
        });
      }

      // 2. 4-session streak bonus +30 FP
      if (newStreak > 0 && newStreak % 4 === 0) {
        const streakRef = `session_${id}_streak4`;
        const streakLedger = await store.addFishingLedgerEntry(req.user, {
          delta: STREAK_4_BONUS_FP,
          balanceAfter: runningBalance + STREAK_4_BONUS_FP,
          reason: 'streak_bonus_4',
          referenceKey: streakRef,
          description: `Thưởng chuỗi ${newStreak} phiên Focus liên tiếp`
        });
        if (streakLedger) {
          runningBalance += STREAK_4_BONUS_FP;
          fpAwarded += STREAK_4_BONUS_FP;
          fpBreakdown.push({ reason: 'streak_bonus_4', label: 'Thưởng chuỗi 4 phiên', amount: STREAK_4_BONUS_FP });
        }
      }

      // 3. Daily goal bonus +50 FP (once per day)
      if (!dailyGoalClaimed && newDailyMinutes >= DAILY_GOAL_MINUTES) {
        const dailyRef = `daily_goal_${todayVn}`;
        const dailyLedger = await store.addFishingLedgerEntry(req.user, {
          delta: DAILY_GOAL_BONUS_FP,
          balanceAfter: runningBalance + DAILY_GOAL_BONUS_FP,
          reason: 'daily_goal_bonus',
          referenceKey: dailyRef,
          description: `Hoàn thành mục tiêu ${DAILY_GOAL_MINUTES} phút ngày ${todayVn}`
        });
        if (dailyLedger) {
          runningBalance += DAILY_GOAL_BONUS_FP;
          fpAwarded += DAILY_GOAL_BONUS_FP;
          dailyGoalClaimed = true;
          fpBreakdown.push({ reason: 'daily_goal_bonus', label: 'Mục tiêu tập trung ngày', amount: DAILY_GOAL_BONUS_FP });
        }
      }

      // Persist strictly the 1-per-minute random catch(es) rolled during focus — never award extra fish alongside another item
      const allSessionCatches = tempCatches.map((c) => ({
        itemKey: c.itemKey,
        itemName: c.itemName,
        category: c.category,
        rarity: c.rarity,
        caughtAt: c.caughtAt || nowIso
      }));
      await store.addFishingCatchesBatch(req.user, id, allSessionCatches);

      // Update achievements
      const existingAch = parseAchievements(profileRow.achievements);
      const achIds = new Set(existingAch.map((a) => a.id));
      const unlockedAchievements = [];
      const tryUnlock = (achId) => {
        if (achIds.has(achId)) return;
        const meta = ACHIEVEMENTS_CATALOG.find((a) => a.id === achId);
        if (!meta) return;
        const entry = { id: achId, name: meta.name, unlockedAt: nowIso };
        existingAch.push(entry);
        achIds.add(achId);
        unlockedAchievements.push(entry);
      };

      if (newCompletedSessions >= 1) tryUnlock('first_focus');
      if (newStreak >= 4) tryUnlock('streak_4');
      if (dailyGoalClaimed) tryUnlock('daily_goal');
      if (newLevel >= 7) tryUnlock('sea_unlocked');
      if (allSessionCatches.some((c) => c.itemKey === 'gold_necklace')) tryUnlock('gold_finder');
      if (newLevel >= 12) tryUnlock('master_angler');

      const [updatedProfileRow, completedSessionRow, updatedCatches, updatedLedger] = await Promise.all([
        store.updateFishingProfile(req.user, {
          fpBalance: runningBalance,
          totalValidMinutes: newTotalValidMinutes,
          completedSessions: newCompletedSessions,
          currentStreak: newStreak,
          dailyStreak: newDailyStreak,
          lastFocusDate: todayVn,
          dailyValidMinutes: newDailyMinutes,
          dailyGoalDate: todayVn,
          dailyGoalClaimed,
          fishingLevel: newLevel,
          achievements: existingAch
        }),
        store.updateFishingSession(req.user, id, {
          status: 'completed',
          accumulatedSeconds: requiredSeconds,
          completedAt: nowIso,
          rewardClaimed: true,
          fpAwarded
        }),
        store.listFishingCatches(req.user, 250),
        store.listFishingLedger(req.user, 30)
      ]);

      return res.json({
        ok: true,
        session: mapFishingSession(completedSessionRow, nowMs, newLevel, profileBefore.equippedItems),
        profile: mapFishingProfile(updatedProfileRow, ownedIds),
        collection: buildCollectionSummary(updatedCatches),
        ledger: updatedLedger.map((l) => ({
          id: l.id,
          delta: Number(l.delta),
          balanceAfter: Number(l.balance_after),
          reason: l.reason,
          description: l.description,
          createdAt: l.created_at
        })),
        summary: {
          mode: 'focus',
          valid: true,
          interrupted: false,
          focusMinutesAdded,
          fpAwarded,
          fpBreakdown,
          catches: allSessionCatches,
          oldLevel,
          newLevel,
          leveledUp: newLevel > oldLevel,
          seaJustUnlocked: oldLevel < 7 && newLevel >= 7,
          unlockedAchievements
        }
      });
    })
  );

  router.post(
    '/shop/buy',
    asyncHandler(async (req, res) => {
      const itemId = String(req.body?.itemId || '').trim();
      const item = SHOP_CATALOG.find((entry) => entry.id === itemId);
      if (!item) {
        return res.status(404).json({ error: 'Vật phẩm không tồn tại trong cửa hàng.' });
      }

      const [profileRow, inventoryRows] = await Promise.all([
        store.getOrCreateFishingProfile(req.user),
        store.listFishingInventory(req.user)
      ]);
      const ownedIds = inventoryRows.map((r) => r.item_id);
      const profile = mapFishingProfile(profileRow, ownedIds);

      if (profile.ownedItemIds.includes(item.id)) {
        return res.status(409).json({ error: 'Bạn đã sở hữu vật phẩm này rồi.' });
      }
      if (item.minLevel && profile.level < item.minLevel) {
        return res.status(400).json({ error: `Cần đạt Cấp ${item.minLevel} để mở khóa mua vật phẩm này.` });
      }
      if (profile.fpBalance < item.price) {
        return res.status(400).json({
          error: `Không đủ Fishing Points (cần ${item.price} FP, hiện có ${profile.fpBalance} FP).`
        });
      }

      const newBalance = profile.fpBalance - item.price;
      const purchaseRef = `shop_buy_${item.id}_${Date.now()}`;
      await store.addFishingLedgerEntry(req.user, {
        delta: -item.price,
        balanceAfter: newBalance,
        reason: 'shop_purchase',
        referenceKey: purchaseRef,
        description: `Mua ${item.name}`
      });
      await store.addFishingInventoryItem(req.user, {
        itemId: item.id,
        category: item.category
      });

      const nextEquipped = {
        ...profile.equippedItems,
        [item.category]: item.id
      };
      const updatedProfileRow = await store.updateFishingProfile(req.user, {
        fpBalance: newBalance,
        equippedItems: nextEquipped
      });

      const [updatedInventory, updatedLedger] = await Promise.all([
        store.listFishingInventory(req.user),
        store.listFishingLedger(req.user, 30)
      ]);

      return res.json({
        ok: true,
        purchasedItem: item,
        profile: mapFishingProfile(updatedProfileRow, updatedInventory.map((r) => r.item_id)),
        ledger: updatedLedger.map((l) => ({
          id: l.id,
          delta: Number(l.delta),
          balanceAfter: Number(l.balance_after),
          reason: l.reason,
          description: l.description,
          createdAt: l.created_at
        }))
      });
    })
  );

  router.post(
    '/shop/equip',
    asyncHandler(async (req, res) => {
      const itemId = String(req.body?.itemId || '').trim();
      const item = SHOP_CATALOG.find((entry) => entry.id === itemId);
      if (!item) {
        return res.status(404).json({ error: 'Không tìm thấy vật phẩm.' });
      }

      const [profileRow, inventoryRows] = await Promise.all([
        store.getOrCreateFishingProfile(req.user),
        store.listFishingInventory(req.user)
      ]);
      const ownedIds = inventoryRows.map((r) => r.item_id);
      const profile = mapFishingProfile(profileRow, ownedIds);

      if (!profile.ownedItemIds.includes(item.id) && !getStarterItemIds().includes(item.id)) {
        return res.status(403).json({ error: 'Bạn chưa sở hữu vật phẩm này.' });
      }

      const nextEquipped = sanitizeEquippedItems(
        { ...profile.equippedItems, [item.category]: item.id },
        new Set(profile.ownedItemIds)
      );
      const updatedProfileRow = await store.updateFishingProfile(req.user, {
        equippedItems: nextEquipped
      });

      return res.json({
        ok: true,
        profile: mapFishingProfile(updatedProfileRow, ownedIds)
      });
    })
  );

  router.delete(
    '/history',
    asyncHandler(async (req, res) => {
      const deletedCount = await store.clearFishingHistory(req.user);
      return res.json({ ok: true, deletedCount });
    })
  );

  router.post(
    '/vocab/resolve',
    asyncHandler(async (req, res) => {
      const resolved = await resolveVocabularyWord(req.body || {});
      return res.json({
        ok: true,
        ...resolved
      });
    })
  );

  return router;
}
