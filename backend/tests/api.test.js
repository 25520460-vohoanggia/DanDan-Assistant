import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../src/app.js';
import { parsePostgresConfig } from '../src/db.js';

describe('Life OS Stage 1 Backend API', () => {
  let server;
  let dbInstance;
  let baseUrl;
  let tempDir;
  let dbPath;
  let authToken;

  before(async () => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'life-os-test-'));
    dbPath = path.join(tempDir, 'test.db');
    const { app, db } = await createApp({
      databaseUrl: '',
      supabaseUrl: '',
      supabaseKey: '',
      useLocalSqlite: true,
      dbPath,
      jwtSecret: 'test-secret-key'
    });
    dbInstance = db;
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  });

  after(async () => {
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
        category: 'health'
      })
    });

    const widgetRes = await fetch(`${baseUrl}/api/schedules/widget-summary`, {
      headers: { Authorization: `Bearer ${authToken}` }
    });
    assert.equal(widgetRes.status, 200);
    const widget = await widgetRes.json();
    assert.equal(widget.upcomingCount, 1);
    assert.equal(widget.upcoming[0].title, 'Đi bộ chiều');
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
});
