import { describe, it, test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { initDatabase, parsePostgresConfig } from '../src/db.js';
import {
  computeNextMidnightIso,
  computeSavedExpiryIso,
  createSqlStore,
  mapEmailMessage,
  mapNewsItem
} from '../src/store.js';
import { createStage2Scheduler } from '../src/services/schedulerService.js';
import { decryptSecret, encryptSecret } from '../src/services/cryptoService.js';
import { validateCustomRssFeed } from '../src/services/newsDigestService.js';
import { htmlToPlainText } from '../src/services/emailTriageService.js';

describe('Life OS Stage 1, Stage 2 & Stage 3 Backend API', () => {
  let server;
  let dbInstance;
  let schedulerInstance;
  let baseUrl;
  let tempDir;
  let dbPath;
  let authToken;
  let prevOfflineEnv;

  before(async () => {
    prevOfflineEnv = process.env.NEWS_OFFLINE_FALLBACK;
    process.env.NEWS_OFFLINE_FALLBACK = 'true';
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'life-os-test-'));
    dbPath = path.join(tempDir, 'test.db');
    const { app, db, scheduler } = await createApp({
      databaseUrl: '',
      supabaseUrl: '',
      supabaseKey: '',
      useLocalSqlite: true,
      dbPath,
      jwtSecret: 'test-secret-key'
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
  });

  after(async () => {
    if (prevOfflineEnv === undefined) {
      delete process.env.NEWS_OFFLINE_FALLBACK;
    } else {
      process.env.NEWS_OFFLINE_FALLBACK = prevOfflineEnv;
    }
    schedulerInstance?.stop?.();
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (dbInstance) {
      await dbInstance.close();
    }
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it('registers a user and persists profile in DB', async () => {
    const res = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'user@example.com',
        password: 'password123',
        fullName: 'Nguyen Van A',
        city: 'Hanoi'
      })
    });
    assert.equal(res.status, 201);
    const body = await res.json();
    assert.ok(body.token);
    assert.equal(body.user.city, 'Hanoi');
    authToken = body.token;

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'user@example.com', password: 'password123' })
    });
    assert.equal(loginRes.status, 200);
    const loginBody = await loginRes.json();
    assert.equal(loginBody.user.fullName, 'Nguyen Van A');
  });

  it('creates, updates, lists schedules and provides widget summary', async () => {
    const futureIso = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    const createRes = await fetch(`${baseUrl}/api/schedules`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        title: 'Họp team dự án Life OS',
        description: 'Review Giai đoạn 1',
        startTime: futureIso,
        category: 'work',
        reminderMinutes: 15
      })
    });
    assert.equal(createRes.status, 201);
    const created = await createRes.json();
    const scheduleId = created.schedule.id;

    const patchRes = await fetch(`${baseUrl}/api/schedules/${scheduleId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ isCompleted: true })
    });
    assert.equal(patchRes.status, 200);
    const patched = await patchRes.json();
    assert.equal(patched.schedule.isCompleted, true);

    await fetch(`${baseUrl}/api/schedules`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        title: 'Đi bộ chiều',
        startTime: futureIso,
        category: 'health',
        priority: 'not_important_urgent'
      })
    });

    await fetch(`${baseUrl}/api/schedules`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        title: 'Nộp báo cáo gấp',
        startTime: futureIso,
        category: 'work',
        priority: 'important_urgent'
      })
    });

    const listRes = await fetch(`${baseUrl}/api/schedules`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const listBody = await listRes.json();
    const sameTimeActive = listBody.schedules.filter((s) => !s.isCompleted && s.startTime === futureIso);
    assert.equal(sameTimeActive[0].title, 'Nộp báo cáo gấp');
    assert.equal(sameTimeActive[0].priority, 'important_urgent');
    assert.equal(sameTimeActive[1].priority, 'not_important_urgent');

    const widgetRes = await fetch(`${baseUrl}/api/schedules/widget-summary`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(widgetRes.status, 200);
    const widget = await widgetRes.json();
    assert.equal(widget.upcomingCount, 2);
    assert.equal(widget.upcoming[0].title, 'Nộp báo cáo gấp');
    assert.equal(widget.upcoming[1].title, 'Đi bộ chiều');
    assert.ok(widget.weather.city);
  });

  it('creates and completes countdown timers', async () => {
    const res = await fetch(`${baseUrl}/api/timers`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ label: 'Pomodoro 25m', durationSeconds: 1500 })
    });
    assert.equal(res.status, 201);
    const { timer } = await res.json();
    assert.equal(timer.status, 'running');

    const doneRes = await fetch(`${baseUrl}/api/timers/${timer.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ status: 'completed' })
    });
    assert.equal(doneRes.status, 200);
    const doneBody = await doneRes.json();
    assert.equal(doneBody.timer.status, 'completed');
  });

  it('exports and imports iCalendar (.ics) events for Google Calendar sync', async () => {
    const exportRes = await fetch(`${baseUrl}/api/calendar/ics/export`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(exportRes.status, 200);
    const icsText = await exportRes.text();
    assert.match(icsText, /BEGIN:VCALENDAR/);
    assert.match(icsText, /SUMMARY:Đi bộ chiều/);

    const sampleIcs = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'BEGIN:VEVENT',
      'UID:gcal-sample-001',
      'DTSTART:20261201T080000Z',
      'DTEND:20261201T090000Z',
      'SUMMARY:Sự kiện Google Calendar mẫu',
      'DESCRIPTION:Imported via ICS',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const importRes = await fetch(`${baseUrl}/api/calendar/ics/import`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ icsContent: sampleIcs })
    });
    assert.equal(importRes.status, 200);
    const imported = await importRes.json();
    assert.equal(imported.importedCount, 1);
  });

  it('refreshes AI news digest, saves for 7 days, and runs 00:00 + 7-day cleanup', async () => {
    const refreshRes = await fetch(`${baseUrl}/api/news/refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(refreshRes.status, 200);
    const refreshed = await refreshRes.json();
    assert.ok(refreshed.addedCount >= 4);
    assert.ok(Array.isArray(refreshed.items[0].aiHighlights));
    assert.equal(refreshed.items[0].isSaved, false);

    // Deduplication on second refresh
    const refreshAgain = await fetch(`${baseUrl}/api/news/refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(refreshAgain.status, 200);
    const refreshed2 = await refreshAgain.json();
    assert.equal(refreshed2.addedCount, 0);

    const listRes = await fetch(`${baseUrl}/api/news`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.stats.total, refreshed.addedCount);
    assert.equal(listBody.stats.savedCount, 0);
    assert.ok(listBody.stats.nextDigestAt);
    assert.ok(listBody.stats.nextCleanupAt);

    // Save first item for 7 days, delete second item
    const savedTarget = listBody.items[0];
    const deleteTarget = listBody.items[1];

    const saveRes = await fetch(`${baseUrl}/api/news/${savedTarget.id}/save`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ isSaved: true })
    });
    assert.equal(saveRes.status, 200);
    const savedBody = await saveRes.json();
    assert.equal(savedBody.item.isSaved, true);
    assert.ok(Date.parse(savedBody.item.expiresAt) > Date.now() + 6 * 24 * 60 * 60 * 1000);

    const delRes = await fetch(`${baseUrl}/api/news/${deleteTarget.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(delRes.status, 200);

    // Simulate midnight Asia/Ho_Chi_Minh cleanup -> removes unsaved, keeps 7-day saved
    const pastMidnightIso = new Date(Date.parse(computeNextMidnightIso(new Date())) + 1000).toISOString();
    const cleanupMidnightRes = await fetch(`${baseUrl}/api/news/cleanup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ simulatePastIso: pastMidnightIso })
    });
    assert.equal(cleanupMidnightRes.status, 200);
    const cleanupMidnight = await cleanupMidnightRes.json();
    assert.ok(cleanupMidnight.deletedUnsaved >= 1);
    assert.equal(cleanupMidnight.deletedExpiredSaved, 0);
    assert.equal(cleanupMidnight.remainingCount, 1);

    // Simulate 8 days later -> removes expired 7-day saved item
    const past8DaysIso = new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString();
    const cleanup8dRes = await fetch(`${baseUrl}/api/news/cleanup`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ simulatePastIso: past8DaysIso })
    });
    assert.equal(cleanup8dRes.status, 200);
    const cleanup8d = await cleanup8dRes.json();
    assert.equal(cleanup8d.deletedExpiredSaved, 1);
    assert.equal(cleanup8d.remainingCount, 0);
  });

  it('syncs/ingests emails, classifies them, and confirms/dismisses extracted events into schedules', async () => {
    const syncRes = await fetch(`${baseUrl}/api/emails/sync`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(syncRes.status, 200);
    const synced = await syncRes.json();
    assert.equal(synced.addedCount, 4);
    assert.equal(synced.source, 'sample-inbox');

    // Second sync deduplicates cleanly
    const syncAgain = await fetch(`${baseUrl}/api/emails/sync`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(syncAgain.status, 200);
    assert.equal((await syncAgain.json()).addedCount, 0);

    // Ingest custom Vietnamese email with schedule info
    const ingestRes = await fetch(`${baseUrl}/api/emails/ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        sender: 'hr@techcorp.vn',
        subject: 'Lịch phỏng vấn kỹ thuật ngày mai lúc 9h30',
        body: 'Xin mời bạn tham gia phỏng vấn ngày mai lúc 9h30 qua Google Meet.'
      })
    });
    assert.equal(ingestRes.status, 201);
    const ingested = await ingestRes.json();
    assert.equal(ingested.addedCount, 1);
    const customEmail = ingested.emails[0];
    assert.equal(customEmail.proposalStatus, 'pending');
    assert.ok(customEmail.extractedEvent?.startTime);

    const listEmailsRes = await fetch(`${baseUrl}/api/emails?proposalStatus=pending`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(listEmailsRes.status, 200);
    const emailList = await listEmailsRes.json();
    assert.ok(emailList.pendingEventCount >= 3);
    assert.ok(emailList.countsByCategory);

    // Confirm event -> creates schedule & links it
    const confirmRes = await fetch(`${baseUrl}/api/emails/${customEmail.id}/confirm-event`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ title: 'Phỏng vấn TechCorp (đã xác nhận)' })
    });
    assert.equal(confirmRes.status, 200);
    const confirmed = await confirmRes.json();
    assert.equal(confirmed.email.proposalStatus, 'confirmed');
    assert.equal(confirmed.email.linkedScheduleId, confirmed.schedule.id);
    assert.equal(confirmed.schedule.title, 'Phỏng vấn TechCorp (đã xác nhận)');

    const schedulesRes = await fetch(`${baseUrl}/api/schedules`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const schedulesBody = await schedulesRes.json();
    assert.ok(schedulesBody.schedules.some((s) => s.id === confirmed.schedule.id));

    // Dismiss another pending email
    const otherPending = emailList.emails.find((e) => e.id !== customEmail.id && e.proposalStatus === 'pending');
    assert.ok(otherPending);
    const dismissRes = await fetch(`${baseUrl}/api/emails/${otherPending.id}/dismiss-event`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(dismissRes.status, 200);
    const dismissed = await dismissRes.json();
    assert.equal(dismissed.email.proposalStatus, 'dismissed');
  });

  it('parses Supabase PostgreSQL URIs even with special characters in password', () => {
    const parsed = parsePostgresConfig(
      'postgresql://postgres.kozcrlzkipndwdxffqpn:Pa@ss#123?%!@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres'
    );
    assert.equal(parsed.user, 'postgres.kozcrlzkipndwdxffqpn');
    assert.equal(parsed.password, 'Pa@ss#123?%!');
    assert.equal(parsed.host, 'aws-1-ap-southeast-1.pooler.supabase.com');
    assert.equal(parsed.port, 5432);
    assert.equal(parsed.database, 'postgres');
  });

  it('manages news topic preferences, custom RSS feeds, search, and email archive/delete/IMAP settings', async () => {
    // 1. News preferences & SSRF guard
    const prefRes = await fetch(`${baseUrl}/api/news/preferences`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(prefRes.status, 200);
    const prefBody = await prefRes.json();
    assert.ok(Array.isArray(prefBody.availableTopics) && prefBody.availableTopics.length >= 4);

    const invalidRssRes = await fetch(`${baseUrl}/api/news/preferences`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        topics: ['tech', 'science'],
        customFeeds: [{ url: 'http://127.0.0.1:8080/secret.rss' }]
      })
    });
    assert.equal(invalidRssRes.status, 400);

    const updatePrefRes = await fetch(`${baseUrl}/api/news/preferences`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        topics: ['tech', 'science'],
        customFeeds: [{ url: 'https://vnexpress.net/rss/giao-duc.rss', source: 'Giáo dục', category: 'science' }]
      })
    });
    assert.equal(updatePrefRes.status, 200);
    const savedPrefs = await updatePrefRes.json();
    assert.deepEqual(savedPrefs.topics, ['tech', 'science']);
    assert.equal(savedPrefs.customFeeds.length, 1);

    // Search news (?q=)
    await fetch(`${baseUrl}/api/news/refresh`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const searchNewsRes = await fetch(`${baseUrl}/api/news?q=${encodeURIComponent('Trợ lý AI')}`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(searchNewsRes.status, 200);
    const searchNewsBody = await searchNewsRes.json();
    assert.ok(searchNewsBody.items.some((item) => item.title.includes('Trợ lý AI')));

    // 2. Email settings (offline validation & encrypted storage without returning password)
    const saveImapRes = await fetch(`${baseUrl}/api/emails/settings`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        provider: 'gmail',
        email: 'myinbox@gmail.com',
        appPassword: 'abcd efgh ijkl mnop',
        testConnection: false
      })
    });
    assert.equal(saveImapRes.status, 200);
    const savedImap = await saveImapRes.json();
    assert.equal(savedImap.configured, true);
    assert.equal(savedImap.hasPassword, true);
    assert.equal(savedImap.host, 'imap.gmail.com');
    assert.equal('appPassword' in savedImap, false);
    assert.equal('imapPassEnc' in savedImap, false);

    const delImapRes = await fetch(`${baseUrl}/api/emails/settings`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(delImapRes.status, 200);
    assert.equal((await delImapRes.json()).configured, false);

    // 3. Email priority search, archive, and delete
    const highListRes = await fetch(`${baseUrl}/api/emails?priority=high`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(highListRes.status, 200);
    const highList = await highListRes.json();
    assert.ok(highList.emails.length >= 1);
    const targetId = highList.emails[0].id;

    const archiveRes = await fetch(`${baseUrl}/api/emails/${targetId}/archive`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ isArchived: true })
    });
    assert.equal(archiveRes.status, 200);
    assert.equal((await archiveRes.json()).email.isArchived, true);

    const archivedListRes = await fetch(`${baseUrl}/api/emails?archived=only`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    const archivedList = await archivedListRes.json();
    assert.ok(archivedList.emails.some((e) => e.id === targetId));

    const deleteEmailRes = await fetch(`${baseUrl}/api/emails/${targetId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(deleteEmailRes.status, 200);
    assert.equal((await deleteEmailRes.json()).deleted, true);

    // 4. Auth password-recovery input validation
    const badForgotRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email' })
    });
    assert.equal(badForgotRes.status, 400);

    const badResetRes = await fetch(`${baseUrl}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessToken: 'tok', newPassword: '123' })
    });
    assert.equal(badResetRes.status, 400);
  });

  test('tracks multi-platform finance transactions and parses Vietnamese banking notifications (Stage 3)', async () => {
    // 1. Parse MoMo notification with autoSave=true
    const momoNotif = 'MoMo: Bạn đã thanh toán thành công 45.000đ cho The Coffee House. Mã GD: 123456';
    const parseRes = await fetch(`${baseUrl}/api/finance/parse-notification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ text: momoNotif, autoSave: true })
    });
    assert.equal(parseRes.status, 200);
    const parseData = await parseRes.json();
    assert.equal(parseData.parsed.platform, 'momo');
    assert.equal(parseData.parsed.type, 'expense');
    assert.equal(parseData.parsed.amount, 45000);
    assert.equal(parseData.parsed.category, 'Ăn uống');
    assert.ok(parseData.savedItem);

    // 2. Parse Vietcombank income notification
    const vcbNotif = 'SD TK 0123... +5,000,000 VND luc 29-11-2026 09:15. So du: 15,420,000 VND. ND: Luong thang 11';
    const vcbRes = await fetch(`${baseUrl}/api/finance/parse-notification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({ text: vcbNotif, autoSave: true })
    });
    assert.equal(vcbRes.status, 200);
    const vcbData = await vcbRes.json();
    assert.equal(vcbData.parsed.platform, 'vcb');
    assert.equal(vcbData.parsed.type, 'income');
    assert.equal(vcbData.parsed.amount, 5000000);
    assert.equal(vcbData.parsed.category, 'Lương/Thu nhập');

    // 3. Create manual transaction
    const createTxRes = await fetch(`${baseUrl}/api/finance/transactions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        platform: 'shopeepay',
        type: 'expense',
        amount: 150000,
        category: 'Mua sắm',
        description: 'Tai nghe Bluetooth'
      })
    });
    assert.equal(createTxRes.status, 201);
    const createdTx = (await createTxRes.json()).item;
    assert.equal(createdTx.amount, 150000);

    // 4. Get finance summary
    const summaryRes = await fetch(`${baseUrl}/api/finance/summary`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(summaryRes.status, 200);
    const summaryData = await summaryRes.json();
    assert.ok(summaryData.summary.totalIncome >= 5000000);
    assert.ok(summaryData.summary.totalExpense >= 195000);
    assert.ok(summaryData.recent.length >= 3);

    // 5. Delete transaction
    const delTxRes = await fetch(`${baseUrl}/api/finance/transactions/${createdTx.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(delTxRes.status, 200);
    assert.equal((await delTxRes.json()).ok, true);
  });

  test('records daily health metrics and provides smart lifestyle advice combining sleep and weather (Stage 3)', async () => {
    // 1. Post daily health log
    const todayStr = new Date().toISOString().slice(0, 10);
    const logRes = await fetch(`${baseUrl}/api/health-lifestyle/log`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`
      },
      body: JSON.stringify({
        logDate: todayStr,
        sleepHours: 7.5,
        sleepQuality: 'good',
        steps: 6800,
        energyScore: 88,
        waterMl: 2200,
        notes: 'Ngủ sâu, thức dậy sảng khoái'
      })
    });
    assert.equal(logRes.status, 200);
    const logData = await logRes.json();
    assert.equal(logData.log.sleepHours, 7.5);
    assert.equal(logData.log.steps, 6800);
    assert.ok(logData.lifestyleAdvice);
    assert.ok(logData.lifestyleAdvice.lifestyleScore >= 50);

    // 2. Get daily health and advice
    const dailyRes = await fetch(`${baseUrl}/api/health-lifestyle/daily`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(dailyRes.status, 200);
    const dailyData = await dailyRes.json();
    assert.equal(dailyData.log.sleepHours, 7.5);
    assert.ok(Array.isArray(dailyData.lifestyleAdvice.suggestions));

    // 3. Get recent health history
    const recentRes = await fetch(`${baseUrl}/api/health-lifestyle/recent?days=7`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(recentRes.status, 200);
    const recentData = await recentRes.json();
    assert.ok(recentData.logs.length >= 1);
  });
});

describe('Life OS Stage 2 Store & Scheduler Unit Tests', () => {
  it('computes Asia/Ho_Chi_Minh 00:00 and +7d retention boundaries accurately', () => {
    const sample = new Date('2026-11-28T14:13:12.000Z'); // 21:13:12 +07:00
    assert.equal(computeNextMidnightIso(sample), '2026-11-28T17:00:00.000Z');
    assert.equal(computeSavedExpiryIso(sample), '2026-12-05T14:13:12.000Z');
  });

  it('persists news & emails in SQLite store with deduplication and retention cleanup', async () => {
    const db = await initDatabase({ databaseUrl: '', dbPath: ':memory:' });
    const store = createSqlStore(db);

    try {
      const user = await store.createLocalUser({
        email: 'unit@example.com',
        passwordHash: 'hash',
        fullName: 'Unit Tester',
        cityObj: { name: 'Ho Chi Minh City', latitude: 10.8231, longitude: 106.6297 }
      });

      const identities = await store.listAllUserIdentities();
      assert.equal(identities.length, 1);
      assert.equal(identities[0].email, 'unit@example.com');

      const inserted = await store.createNewsBatch(user, [
        {
          title: 'Tin tức 1',
          source: 'VnExpress',
          url: 'https://example.com/1',
          category: 'tech',
          summary: 'Tóm tắt 1',
          aiHighlights: ['Điểm 1', 'Điểm 2'],
          fetchedAt: '2026-11-28T10:00:00.000Z'
        },
        {
          title: 'Tin tức 1', // duplicate title
          source: 'VnExpress',
          url: 'https://example.com/other',
          category: 'tech'
        },
        {
          title: 'Tin tức 2',
          source: 'Tuổi Trẻ',
          url: 'https://example.com/2',
          category: 'vietnam',
          aiHighlights: ['Điểm A'],
          fetchedAt: '2026-11-28T10:00:00.000Z'
        }
      ]);
      assert.equal(inserted.length, 2);

      const savedRow = await store.setNewsSaved(user, inserted[0].id, true);
      const mappedSaved = mapNewsItem(savedRow);
      assert.equal(mappedSaved.isSaved, true);
      assert.deepEqual(mappedSaved.aiHighlights, ['Điểm 1', 'Điểm 2']);

      // Cleanup right after midnight removes Tin tức 2 (unsaved), keeps Tin tức 1 (saved 7d)
      const midnightCutoff = new Date(Date.parse(computeNextMidnightIso('2026-11-28T10:00:00.000Z')) + 1000).toISOString();
      const midnightRes = await store.cleanupNewsRetention(null, midnightCutoff);
      assert.equal(midnightRes.deletedUnsaved, 1);
      assert.equal(midnightRes.deletedExpiredSaved, 0);

      // Email storage & proposal status transition
      const createdEmails = await store.createEmailMessages(user, [
        {
          externalId: 'msg-1',
          sender: 'billing@evn.vn',
          subject: 'Hóa đơn tiền điện',
          body: 'Hạn thanh toán ngày 30/11',
          category: 'Hóa đơn',
          priority: 'high',
          extractedEvent: { title: 'Thanh toán điện', startTime: '2026-11-30T02:00:00.000Z', category: 'reminder' }
        }
      ]);
      assert.equal(createdEmails.length, 1);
      const mappedEmail = mapEmailMessage(createdEmails[0]);
      assert.equal(mappedEmail.proposalStatus, 'pending');
      assert.equal(mappedEmail.extractedEvent.title, 'Thanh toán điện');

      const sched = await store.createSchedule(user, {
        title: 'Thanh toán điện',
        description: '',
        startTime: '2026-11-30T02:00:00.000Z',
        endTime: null,
        category: 'reminder',
        reminderMinutes: 15
      });
      const confirmedEmail = await store.updateEmailProposalStatus(user, mappedEmail.id, 'confirmed', sched.id);
      assert.equal(mapEmailMessage(confirmedEmail).linkedScheduleId, sched.id);

      // Scheduler respects DISABLE_BACKGROUND_JOBS=true
      const prevDisable = process.env.DISABLE_BACKGROUND_JOBS;
      process.env.DISABLE_BACKGROUND_JOBS = 'true';
      const scheduler = createStage2Scheduler({ store });
      const status = scheduler.start();
      assert.equal(status.running, false);
      scheduler.stop();
      if (prevDisable === undefined) delete process.env.DISABLE_BACKGROUND_JOBS;
      else process.env.DISABLE_BACKGROUND_JOBS = prevDisable;

      // Crypto roundtrip, RSS validator, and HTML stripping helpers
      const encrypted = encryptSecret('secret-app-pw-123', 'unit-key');
      assert.ok(encrypted.startsWith('v1:'));
      assert.equal(decryptSecret(encrypted, 'unit-key'), 'secret-app-pw-123');
      assert.equal(decryptSecret(encrypted, 'wrong-key'), '');
      assert.equal(validateCustomRssFeed({ url: 'http://localhost:3000/rss' }), null);
      assert.ok(validateCustomRssFeed({ url: 'https://vnexpress.net/rss/so-hoa.rss', category: 'tech' }));
      assert.equal(htmlToPlainText('<style>.a{color:red}</style><p>Xin &amp; chào<br>bạn</p>'), 'Xin & chào\nbạn');
    } finally {
      await db.close();
    }
  });
});
