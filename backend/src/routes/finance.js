import express from 'express';
import { asyncHandler } from '../middleware/asyncHandler.js';
import {
  calculateFinanceSummary,
  FINANCE_CATEGORIES,
  FINANCE_PLATFORMS,
  parseFinanceInputWithGemini
} from '../services/financeService.js';

export function createFinanceRouter(store, requireAuth) {
  const router = express.Router();
  router.use(requireAuth);

  /**
   * GET /api/finance/metadata
   * Lấy danh sách nền tảng (MoMo, ZaloPay, Vietcombank...) và danh mục chi tiêu
   */
  router.get('/metadata', (_req, res) => {
    res.json({
      platforms: FINANCE_PLATFORMS,
      categories: FINANCE_CATEGORIES
    });
  });

  /**
   * GET /api/finance/summary
   * Tổng quan thu, chi, số dư ròng, phân bổ theo danh mục & nền tảng
   */
  router.get(
    '/summary',
    asyncHandler(async (req, res) => {
      const [allTx, prefs] = await Promise.all([
        store.getAllFinanceTransactionsForSummary(req.user),
        typeof store.getUserPreferences === 'function' ? store.getUserPreferences(req.user) : Promise.resolve(null)
      ]);
      const summary = calculateFinanceSummary(allTx, { weeklyBudgetVnd: prefs?.weeklyBudgetVnd });
      const recent = allTx.slice(0, 10);
      res.json({
        summary,
        recent
      });
    })
  );

  /**
   * PUT /api/finance/budget
   * Cập nhật ngân sách chi tiêu hàng tuần của người dùng
   */
  router.put(
    '/budget',
    asyncHandler(async (req, res) => {
      const rawBudget = Number(req.body?.weeklyBudgetVnd);
      if (!Number.isFinite(rawBudget) || rawBudget < 10_000 || rawBudget > 10_000_000_000) {
        return res.status(400).json({ error: 'Ngân sách tuần phải từ 10.000 đ đến 10.000.000.000 đ.' });
      }
      const weeklyBudgetVnd = Math.round(rawBudget);
      if (typeof store.upsertUserPreferences === 'function') {
        await store.upsertUserPreferences(req.user, { weeklyBudgetVnd });
      }
      const allTx = await store.getAllFinanceTransactionsForSummary(req.user);
      const summary = calculateFinanceSummary(allTx, { weeklyBudgetVnd });
      return res.json({
        ok: true,
        weeklyBudgetVnd,
        summary
      });
    })
  );

  /**
   * GET /api/finance/transactions
   * Danh sách giao dịch có lọc theo platform, type, category, tìm kiếm q
   */
  router.get(
    '/transactions',
    asyncHandler(async (req, res) => {
      const limit = Math.max(1, Math.min(100, parseInt(req.query.limit, 10) || 50));
      const offset = Math.max(0, parseInt(req.query.offset, 10) || 0);
      const platform = req.query.platform ? String(req.query.platform).trim() : null;
      const type = req.query.type ? String(req.query.type).trim() : null;
      const category = req.query.category ? String(req.query.category).trim() : null;
      const q = req.query.q ? String(req.query.q).trim() : '';

      const items = await store.listFinanceTransactions(req.user, {
        limit,
        offset,
        platform,
        type,
        category,
        q
      });

      res.json({ items, limit, offset });
    })
  );

  /**
   * POST /api/finance/transactions
   * Thêm giao dịch thu chi thủ công hoặc từ ứng dụng
   */
  router.post(
    '/transactions',
    asyncHandler(async (req, res) => {
      const { platform, type, amount, currency, category, description, transactionTime, source } = req.body || {};
      const numAmount = Number(amount);
      if (Number.isNaN(numAmount) || numAmount <= 0) {
        return res.status(400).json({ error: 'Số tiền phải là số dương hợp lệ.' });
      }

      const tx = await store.createFinanceTransaction(req.user, {
        platform: platform || 'other',
        type: type === 'income' ? 'income' : 'expense',
        amount: numAmount,
        currency: currency || 'VND',
        category: category || 'Khác',
        description: description || (type === 'income' ? 'Thu tiền' : 'Chi tiêu'),
        transactionTime: transactionTime || new Date().toISOString(),
        source: source || 'manual'
      });

      res.status(201).json({ item: tx });
    })
  );

  /**
   * POST /api/finance/parse-notification
   * Phân tích thông báo đẩy biến động số dư Android NotificationListenerService hoặc SMS
   */
  router.post(
    '/parse-notification',
    asyncHandler(async (req, res) => {
      const { text, imageBase64, imageMimeType, packageName, autoSave } = req.body || {};
      const cleanText = typeof text === 'string' ? text.trim() : '';
      const cleanImage = typeof imageBase64 === 'string' ? imageBase64.trim() : '';
      if (!cleanText && !cleanImage) {
        return res.status(400).json({ error: 'Vui lòng dán nội dung thông báo hoặc tải ảnh biên lai.' });
      }

      const result = await parseFinanceInputWithGemini({
        text: cleanText,
        imageBase64: cleanImage,
        imageMimeType,
        packageName
      });
      if (result.error || !result.parsed) {
        return res.status(422).json({ error: result.error || 'Không thể phân tích nội dung thông báo hoặc biên lai.' });
      }

      let savedItem = null;
      if (autoSave && result.parsed.amount > 0) {
        savedItem = await store.createFinanceTransaction(req.user, result.parsed);
      }

      return res.json({
        parsed: result.parsed,
        savedItem
      });
    })
  );

  /**
   * DELETE /api/finance/transactions/:id
   * Xóa một giao dịch
   */
  router.delete(
    '/transactions/:id',
    asyncHandler(async (req, res) => {
      const id = req.params.id;
      const ok = await store.deleteFinanceTransaction(req.user, id);
      if (!ok) {
        return res.status(404).json({ error: 'Giao dịch không tồn tại hoặc đã bị xóa.' });
      }
      res.json({ ok: true, id });
    })
  );

  return router;
}
