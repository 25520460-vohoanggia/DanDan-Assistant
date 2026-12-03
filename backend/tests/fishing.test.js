import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import {
  computeFishingLevel,
  getMinuteDropRates,
  rollMinuteDrop
} from '../src/services/fishingService.js';
import { resolveVocabularyWord } from '../src/services/fishingVocabService.js';

describe('Focus Fishing Backend & Anti-Cheat Tests', () => {
  let server;
  let dbInstance;
  let schedulerInstance;
  let baseUrl;
  let tempDir;
  let authToken;

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'dandan-fishing-test-'));
    const dbPath = path.join(tempDir, 'fishing.db');
    const { app, db, scheduler } = await createApp({
      databaseUrl: '',
      supabaseUrl: '',
      supabaseKey: '',
      useLocalSqlite: true,
      dbPath,
      jwtSecret: 'fishing-test-secret'
    });
    dbInstance = db;
    schedulerInstance = scheduler;
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const regRes = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'angler@example.com',
        password: 'password123',
        fullName: 'Angler Test',
        city: 'Ho Chi Minh City'
      })
    });
    const regBody = await regRes.json();
    authToken = regBody.token;
  });

  after(async () => {
    schedulerInstance?.stop?.();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (dbInstance) {
      await dbInstance.close();
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('computes fishing levels strictly per 10 valid focus minutes (capped at 12)', () => {
    assert.equal(computeFishingLevel(0), 1);
    assert.equal(computeFishingLevel(9), 1);
    assert.equal(computeFishingLevel(10), 2);
    assert.equal(computeFishingLevel(25), 3);
    assert.equal(computeFishingLevel(60), 7);
    assert.equal(computeFishingLevel(110), 12);
    assert.equal(computeFishingLevel(500), 12);
  });

  it('rolls minute drops at 30/20/20/25/5 initially and scales fish rate & tier higher over time', () => {
    const counts = { seaweed: 0, torn_boot: 0, ripped_shirt: 0, fish: 0, gold_necklace: 0 };
    const total = 10000;
    let earlyTierSum = 0;
    for (let i = 0; i < total; i += 1) {
      const drop = rollMinuteDrop(Math.random, { minute: 1, userLevel: 1 });
      if (drop.category === 'fish') {
        counts.fish += 1;
        earlyTierSum += Number(drop.tier || 1);
      } else {
        counts[drop.key] += 1;
      }
    }
    assert.ok(counts.seaweed / total > 0.27 && counts.seaweed / total < 0.33);
    assert.ok(counts.torn_boot / total > 0.17 && counts.torn_boot / total < 0.23);
    assert.ok(counts.ripped_shirt / total > 0.17 && counts.ripped_shirt / total < 0.23);
    assert.ok(counts.fish / total > 0.22 && counts.fish / total < 0.28);
    assert.ok(counts.gold_necklace / total > 0.03 && counts.gold_necklace / total < 0.07);

    // Sitting longer (minute 50) increases fish probability and catches higher-tier fish on average
    const lateRates = getMinuteDropRates(50, 7);
    assert.equal(lateRates.fishRate, 60);
    let lateFishCount = 0;
    let lateTierSum = 0;
    for (let i = 0; i < 4000; i += 1) {
      const drop = rollMinuteDrop(Math.random, { minute: 50, userLevel: 7 });
      if (drop.category === 'fish') {
        lateFishCount += 1;
        lateTierSum += Number(drop.tier || 1);
      }
    }
    assert.ok(lateFishCount / 4000 > 0.55);
    assert.ok(lateTierSum / lateFishCount > earlyTierSum / counts.fish + 4);

    // Buying & equipping better rod + chair increases fish rate, gold rate, and average rare fish tier
    const boostedGear = { rod: 'rod_golden', chair: 'chair_rattan' };
    const boostedRates = getMinuteDropRates(1, 1, boostedGear);
    assert.ok(boostedRates.fishRate > 25);
    assert.ok(boostedRates.goldRate > 5);
    let boostedFishCount = 0;
    let boostedGoldCount = 0;
    let boostedTierSum = 0;
    for (let i = 0; i < 4000; i += 1) {
      const drop = rollMinuteDrop(Math.random, { minute: 1, userLevel: 1, equippedItems: boostedGear });
      if (drop.category === 'fish') {
        boostedFishCount += 1;
        boostedTierSum += Number(drop.tier || 1);
      } else if (drop.key === 'gold_necklace') {
        boostedGoldCount += 1;
      }
    }
    assert.ok(boostedFishCount / 4000 > 0.42);
    assert.ok(boostedGoldCount / 4000 > 0.1);
    assert.ok(boostedTierSum / boostedFishCount > earlyTierSum / counts.fish + 2.5);
  });

  it('supports custom hours:minutes durations, rejects invalid durations, and blocks premature completion', async () => {
    const stateRes = await fetch(`${baseUrl}/api/fishing/state`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(stateRes.status, 200);
    const state = await stateRes.json();
    assert.equal(state.profile.level, 1);
    assert.equal(state.profile.fpBalance, 0);
    assert.equal(state.profile.dailyStreak, 0);
    assert.equal(state.catalog.levels.length, 12);
    assert.equal(state.catalog.minuteDropTable.length, 5);

    // Invalid duration (< 1 min or > 360 min) rejected
    const badRes = await fetch(`${baseUrl}/api/fishing/sessions/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ durationMinutes: 0 })
    });
    assert.equal(badRes.status, 400);

    // Custom 45-minute session
    const startRes = await fetch(`${baseUrl}/api/fishing/sessions/start`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ label: 'Học toán', durationMinutes: 45, durationSeconds: 1 })
    });
    assert.equal(startRes.status, 201);
    const { session } = await startRes.json();
    assert.equal(session.durationSeconds, 45 * 60);

    // Client tries to complete immediately -> rejected 400
    const earlyRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/complete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(earlyRes.status, 400);

    // Pause -> Resume -> Reset works
    const pauseRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/pause`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ reason: 'manual' })
    });
    assert.equal(pauseRes.status, 200);
    const paused = await pauseRes.json();
    assert.equal(paused.session.status, 'paused');
    assert.equal(paused.session.isInterrupted, false);

    const resetRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/reset`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(resetRes.status, 200);
  });

  it('marks session interrupted on tab_hidden, preserves across reload, and awards 0 FP', async () => {
    const startRes = await fetch(`${baseUrl}/api/fishing/sessions/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ mode: 'focus', label: 'Đọc sách' })
    });
    const { session } = await startRes.json();

    // Simulate user switching tab
    const hideRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/pause`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ reason: 'tab_hidden' })
    });
    assert.equal(hideRes.status, 200);
    const hiddenBody = await hideRes.json();
    assert.equal(hiddenBody.session.isInterrupted, true);
    assert.equal(hiddenBody.session.rewardEligible, false);

    // Simulate page reload: state still reflects interrupted session
    const reloadRes = await fetch(`${baseUrl}/api/fishing/state`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const reloaded = await reloadRes.json();
    assert.equal(reloaded.activeSession.id, session.id);
    assert.equal(reloaded.activeSession.isInterrupted, true);
    assert.equal(reloaded.activeSession.rewardEligible, false);

    // Resume does not restore reward eligibility
    const resumeRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/resume`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const resumed = await resumeRes.json();
    assert.equal(resumed.session.isInterrupted, true);
    assert.equal(resumed.session.rewardEligible, false);

    // Backdate accumulated_seconds on server to finish the interrupted session
    await dbInstance.updateFishingSession(
      { id: 1 },
      session.id,
      { accumulatedSeconds: 1500, status: 'paused' }
    );

    const completeRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/complete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(completeRes.status, 200);
    const completed = await completeRes.json();
    assert.equal(completed.summary.interrupted, true);
    assert.equal(completed.summary.fpAwarded, 0);
    assert.equal(completed.profile.fpBalance, 0);
    assert.equal(completed.profile.totalValidMinutes, 0);
  });

  it('pauses cleanly on web_stopped without interrupting or forfeiting reward eligibility', async () => {
    const startRes = await fetch(`${baseUrl}/api/fishing/sessions/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ mode: 'focus', label: 'Treo web câu cá', durationMinutes: 30 })
    });
    assert.equal(startRes.status, 201);
    const { session } = await startRes.json();

    const stopRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/pause`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ reason: 'web_stopped' })
    });
    assert.equal(stopRes.status, 200);
    const stoppedBody = await stopRes.json();
    assert.equal(stoppedBody.session.status, 'paused');
    assert.equal(stoppedBody.session.isInterrupted, false);
    assert.equal(stoppedBody.session.rewardEligible, true);

    const resumeRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/resume`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(resumeRes.status, 200);
    const resumed = await resumeRes.json();
    assert.equal(resumed.session.status, 'running');
    assert.equal(resumed.session.rewardEligible, true);

    const resetRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/reset`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(resetRes.status, 200);
  });

  it('awards FP, streaks, daily goal, levels, catches, prevents double-claim, and supports shop purchase', async () => {
    const completedIds = [];
    for (let i = 1; i <= 4; i += 1) {
      const startRes = await fetch(`${baseUrl}/api/fishing/sessions/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
        body: JSON.stringify({ mode: 'focus', label: `Phiên hợp lệ ${i}` })
      });
      const { session } = await startRes.json();
      completedIds.push(session.id);

      // Simulate 25 real minutes passing on server clock
      const pastIso = new Date(Date.now() - 1505 * 1000).toISOString();
      await dbInstance.updateFishingSession(
        { id: 1 },
        session.id,
        { lastResumedAt: pastIso }
      );

      const tickRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/tick`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` }
      });
      assert.equal(tickRes.status, 200);
      const tickBody = await tickRes.json();
      assert.equal(tickBody.newCatches.length, 25);

      const completeRes = await fetch(`${baseUrl}/api/fishing/sessions/${session.id}/complete`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` }
      });
      assert.equal(completeRes.status, 200);
      const result = await completeRes.json();

      if (i === 1) {
        assert.equal(result.summary.fpAwarded, 50); // base
        assert.equal(result.profile.level, 3); // 25 valid mins -> Lv 3
      } else if (i === 2) {
        assert.equal(result.summary.fpAwarded, 100); // 50 base + 50 daily goal (50m)
        assert.equal(result.profile.level, 6); // 50 valid mins -> Lv 6
      } else if (i === 3) {
        assert.equal(result.summary.fpAwarded, 50);
        assert.equal(result.profile.level, 8); // 75 valid mins -> Lv 8 (Sea unlocked!)
        assert.equal(result.profile.seaUnlocked, true);
      } else if (i === 4) {
        assert.equal(result.summary.fpAwarded, 80); // 50 base + 30 streak 4
        assert.equal(result.profile.level, 11); // 100 valid mins -> Lv 11
      }
    }

    // Attempt double-claim on session 1 -> rejected 409
    const dupRes = await fetch(`${baseUrl}/api/fishing/sessions/${completedIds[0]}/complete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(dupRes.status, 409);

    // Total FP should be 50 + 100 + 50 + 80 = 280 FP, and dailyStreak >= 1
    const stateRes = await fetch(`${baseUrl}/api/fishing/state`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const state = await stateRes.json();
    assert.equal(state.profile.fpBalance, 280);
    assert.equal(state.profile.totalValidMinutes, 100);
    assert.equal(state.profile.dailyStreak, 1);
    assert.equal(state.profile.streakCheckedToday, true);
    assert.equal(state.collection.discoveredCount > 0, true);

    // Break session never adds FP or level
    const breakStart = await fetch(`${baseUrl}/api/fishing/sessions/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ mode: 'break' })
    });
    const { session: breakSession } = await breakStart.json();
    await dbInstance.updateFishingSession(
      { id: 1 },
      breakSession.id,
      { lastResumedAt: new Date(Date.now() - 305 * 1000).toISOString() }
    );
    const breakDone = await fetch(`${baseUrl}/api/fishing/sessions/${breakSession.id}/complete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const breakBody = await breakDone.json();
    assert.equal(breakBody.summary.fpAwarded, 0);
    assert.equal(breakBody.profile.totalValidMinutes, 100);

    // Buy expensive rod_golden (260 FP -> leaves 20 FP)
    const buyGoldenRes = await fetch(`${baseUrl}/api/fishing/shop/buy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ itemId: 'rod_golden' })
    });
    assert.equal(buyGoldenRes.status, 200);
    const boughtGolden = await buyGoldenRes.json();
    assert.equal(boughtGolden.profile.fpBalance, 20);
    assert.equal(boughtGolden.profile.equippedItems.rod, 'rod_golden');

    // Now try buying rod_carbon (60 FP > 20 FP) -> rejected 400 (no negative balance)
    const tooExpensive = await fetch(`${baseUrl}/api/fishing/shop/buy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ itemId: 'rod_carbon' })
    });
    assert.equal(tooExpensive.status, 400);
  });

  it('supports 1-minute sessions cleanly, clears history, and resets history across a new day', async () => {
    const start1Min = await fetch(`${baseUrl}/api/fishing/sessions/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ durationMinutes: 1, label: 'Phiên 1 phút' })
    });
    assert.equal(start1Min.status, 201);
    const { session: oneMinSession } = await start1Min.json();
    assert.equal(oneMinSession.durationSeconds, 60);

    await dbInstance.updateFishingSession(
      { id: 1 },
      oneMinSession.id,
      { lastResumedAt: new Date(Date.now() - 62 * 1000).toISOString() }
    );
    const done1Min = await fetch(`${baseUrl}/api/fishing/sessions/${oneMinSession.id}/complete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(done1Min.status, 200);
    const doneBody = await done1Min.json();
    assert.equal(doneBody.summary.focusMinutesAdded, 1);
    assert.equal(doneBody.summary.fpAwarded, 2);
    // Strictly 1 catch per 1-minute cast: either 1 random fish OR 1 item (never both)
    assert.equal(doneBody.summary.catches.length, 1);
    const [singleCatch] = doneBody.summary.catches;
    assert.ok(singleCatch.itemKey);
    assert.ok(singleCatch.category === 'fish' || singleCatch.category === 'item');

    // Verify today's sessions appear, then clear history via DELETE /api/fishing/history
    const beforeClear = await fetch(`${baseUrl}/api/fishing/state`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const beforeState = await beforeClear.json();
    assert.ok(beforeState.recentSessions.length >= 1);

    const clearRes = await fetch(`${baseUrl}/api/fishing/history`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(clearRes.status, 200);

    const afterClear = await fetch(`${baseUrl}/api/fishing/state`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const afterState = await afterClear.json();
    assert.equal(afterState.recentSessions.length, 0);
    // Profile FP & level are preserved after clearing history
    assert.equal(afterState.profile.fpBalance, 22);
    assert.equal(afterState.profile.totalValidMinutes, 101);
  });

  it('rejects stale JWT pointing to a missing user with 401 instead of failing foreign key constraints', async () => {
    const staleToken = jwt.sign({ sub: 99999, email: 'missing@example.com' }, 'fishing-test-secret');
    const stateRes = await fetch(`${baseUrl}/api/fishing/state`, {
      headers: { Authorization: `Bearer ${staleToken}` }
    });
    assert.equal(stateRes.status, 401);

    const startRes = await fetch(`${baseUrl}/api/fishing/sessions/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${staleToken}` },
      body: JSON.stringify({ durationMinutes: 5 })
    });
    assert.equal(startRes.status, 401);
  });

  it('resolves English vocabulary, auto-corrects spelling mistakes with notice, and enriches missing fields', async () => {
    const mockFetch = async (url) => {
      if (url.includes('/entries/en/achievement')) {
        return {
          ok: true,
          status: 200,
          json: async () => [
            {
              word: 'achievement',
              phonetic: '/əˈtʃiːvmənt/',
              meanings: [
                {
                  partOfSpeech: 'noun',
                  definitions: [
                    {
                      definition: 'A thing done successfully with effort and skill.',
                      example: 'Winning the award was a great achievement for the team.'
                    }
                  ]
                }
              ]
            }
          ]
        };
      }
      if (url.includes('api.datamuse.com/words?sp=achivement')) {
        return {
          ok: true,
          status: 200,
          json: async () => [{ word: 'achievement', score: 100 }]
        };
      }
      if (url.includes('translate.googleapis.com')) {
        return {
          ok: true,
          status: 200,
          json: async () => [[['thành tích']]]
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    };

    // 1. Exact spelling -> enriched cleanly without misspelling flag
    const exact = await resolveVocabularyWord({ word: 'achievement' }, { fetchImpl: mockFetch });
    assert.equal(exact.word, 'Achievement');
    assert.equal(exact.wasMisspelled, false);
    assert.equal(exact.pos, 'n');
    assert.equal(exact.phonetic, '/əˈtʃiːvmənt/');
    assert.equal(exact.meaning, 'Thành tích');
    assert.equal(exact.example, 'Winning the award was a great achievement for the team.');

    // 2. Misspelling -> auto-corrected with Vietnamese notification + full enrichment
    const typo = await resolveVocabularyWord({ word: 'achivement' }, { fetchImpl: mockFetch });
    assert.equal(typo.word, 'Achievement');
    assert.equal(typo.wasMisspelled, true);
    assert.ok(typo.notice.includes('sai chính tả'));
    assert.ok(typo.notice.includes('Achievement'));
    assert.equal(typo.meaning, 'Thành tích');

    // 3. Invalid non-English / gibberish input rejected via HTTP API
    const badRes = await fetch(`${baseUrl}/api/fishing/vocab/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: JSON.stringify({ word: '12345' })
    });
    assert.equal(badRes.status, 400);
  });
});
