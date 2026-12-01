const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Returns an ISO timestamp anchored to an Asia/Ho_Chi_Minh local calendar day offset & HH:MM.
 */
function vnDateTimeIso(dayOffset, hour, minute = 0) {
  const vnNow = new Date(Date.now() + VN_OFFSET_MS);
  const year = vnNow.getUTCFullYear();
  const month = vnNow.getUTCMonth();
  const day = vnNow.getUTCDate() + dayOffset;
  const utcMs = Date.UTC(year, month, day, hour, minute, 0, 0) - VN_OFFSET_MS;
  return new Date(utcMs).toISOString();
}

function daysUntilNextFriday() {
  const vnNow = new Date(Date.now() + VN_OFFSET_MS);
  const day = vnNow.getUTCDay(); // 0=Sun..5=Fri
  const diff = (5 - day + 7) % 7;
  return diff === 0 ? 7 : diff;
}

/**
 * Populates a clean, strictly synthetic Vietnamese Personal AI Workspace dataset
 * with dynamic today/tomorrow dates (including tomorrow 14:00 to demo AI conflict detection).
 */
export async function seedDemoWorkspace(store, userCtx, { resetFirst = false } = {}) {
  if (resetFirst) {
    await store.clearUserWorkspaceData(userCtx);
  }

  const [existingSchedules, existingTx, existingNotes] = await Promise.all([
    store.listSchedules(userCtx),
    store.getAllFinanceTransactionsForSummary(userCtx),
    store.listNotes(userCtx)
  ]);

  if (!resetFirst && (existingSchedules.length > 0 || existingTx.length > 0 || existingNotes.length > 0)) {
    return {
      skipped: true,
      seededCounts: {
        schedules: existingSchedules.length,
        financeTransactions: existingTx.length,
        notes: existingNotes.length
      }
    };
  }

  const scheduleSpecs = [
    {
      title: 'Họp tiến độ đồ án tốt nghiệp',
      description: 'Đồng bộ phần backend API với nhóm (Phòng C302)',
      startTime: vnDateTimeIso(0, 9, 30),
      endTime: vnDateTimeIso(0, 10, 30),
      category: 'work',
      priority: 'important_urgent',
      isCompleted: true,
      reminderMinutes: 15
    },
    {
      title: 'Review slide thuyết trình MoMo Tech Contest',
      description: 'Chốt kịch bản demo 3 phút và kiểm tra checklist triển khai online',
      startTime: vnDateTimeIso(0, 15, 0),
      endTime: vnDateTimeIso(0, 16, 0),
      category: 'work',
      priority: 'important_urgent',
      isCompleted: false,
      reminderMinutes: 15
    },
    {
      title: 'Họp cố vấn hướng dẫn đồ án (Phòng B204)',
      description: 'Báo cáo thử nghiệm hệ thống Agentic AI và lịch trình triển khai',
      startTime: vnDateTimeIso(1, 14, 0),
      endTime: vnDateTimeIso(1, 15, 30),
      category: 'work',
      priority: 'important_urgent',
      isCompleted: false,
      reminderMinutes: 30
    },
    {
      title: 'Chạy bộ công viên Gia Định',
      description: 'Mục tiêu 5km thư giãn cuối ngày',
      startTime: vnDateTimeIso(1, 19, 0),
      endTime: vnDateTimeIso(1, 20, 0),
      category: 'health',
      priority: 'other',
      isCompleted: false,
      reminderMinutes: 15
    }
  ];

  const txSpecs = [
    {
      platform: 'vcb',
      type: 'income',
      amount: 8500000,
      category: 'Lương/Thu nhập',
      description: 'Trợ cấp thực tập tháng 11',
      transactionTime: vnDateTimeIso(-3, 9, 15),
      source: 'demo_seed'
    },
    {
      platform: 'zalopay',
      type: 'expense',
      amount: 420000,
      category: 'Hóa đơn',
      description: 'Thanh toán tiền điện phòng trọ tháng 11',
      transactionTime: vnDateTimeIso(-2, 19, 40),
      source: 'demo_seed'
    },
    {
      platform: 'vcb',
      type: 'expense',
      amount: 280000,
      category: 'Mua sắm',
      description: 'Mua sách giáo trình & tài liệu tham khảo',
      transactionTime: vnDateTimeIso(-1, 16, 20),
      source: 'demo_seed'
    },
    {
      platform: 'mb',
      type: 'expense',
      amount: 120000,
      category: 'Di chuyển',
      description: 'Đổ xăng xe máy + vé gửi xe tháng',
      transactionTime: vnDateTimeIso(-1, 8, 10),
      source: 'demo_seed'
    },
    {
      platform: 'momo',
      type: 'expense',
      amount: 45000,
      category: 'Ăn uống',
      description: 'Cà phê sữa đá Highlands (làm việc nhóm)',
      transactionTime: vnDateTimeIso(0, 8, 30),
      source: 'demo_seed'
    },
    {
      platform: 'momo',
      type: 'expense',
      amount: 65000,
      category: 'Ăn uống',
      description: 'Cơm trưa văn phòng gần trường',
      transactionTime: vnDateTimeIso(0, 12, 10),
      source: 'demo_seed'
    }
  ];

  const fridayOffset = daysUntilNextFriday();
  const noteSpecs = [
    {
      title: 'Hạn đóng tiền điện phòng trọ (480.000đ)',
      content: 'Chuyển khoản MoMo cho anh chủ trọ trước 18:00 thứ Sáu hàng tháng. Nội dung: P302 tien dien.',
      category: 'deadline',
      dueAt: vnDateTimeIso(fridayOffset, 18, 0),
      isPinned: true,
      isDone: false,
      tags: ['hóa đơn', 'ưu tiên']
    },
    {
      title: 'Checklist nộp bài MoMo Tech Contest 2026',
      content: 'Kiểm tra link Vercel chạy 100% online, README khai báo thư viện mã nguồn mở & AI, quay video demo 3 phút.',
      category: 'work',
      dueAt: vnDateTimeIso(2, 20, 0),
      isPinned: true,
      isDone: false,
      tags: ['momo', 'contest']
    },
    {
      title: 'Ghi chú phỏng vấn thực tập Backend',
      content: 'Ôn lại Node.js Event Loop, PostgreSQL Index/RLS, REST API Design và mô hình Human-in-the-Loop cho AI Agent.',
      category: 'personal',
      dueAt: null,
      isPinned: false,
      isDone: false,
      tags: ['phỏng vấn', 'nghề nghiệp']
    },
    {
      title: 'Thông tin nhà trọ & Wi-Fi',
      content: 'Phòng 302 · Wi-Fi tang 3: LifeOS_T3 · Ngày chốt chỉ số điện nước: 28 hàng tháng.',
      category: 'personal',
      dueAt: null,
      isPinned: false,
      isDone: false,
      tags: ['thông tin cá nhân']
    }
  ];

  const emailSpecs = [
    {
      externalId: `demo-urgent-${Date.now()}-1`,
      sender: 'team-lead@workspace.demo.local',
      subject: '[Khẩn] Mời họp đồng bộ thiết kế UI lúc 16:00 ngày mai',
      snippet: 'Nhờ bạn có mặt lúc 16:00 ngày mai tại Phòng họp B1 để chốt luồng demo DanDan.',
      body: 'Chào bạn, nhóm cần họp chốt giao diện và kiểm thử tải lúc 16:00 ngày mai tại Phòng họp B1. Vui lòng xác nhận lịch.',
      category: 'Quan trọng',
      priority: 'high',
      extractedEvent: {
        title: 'Họp đồng bộ thiết kế UI (Phòng họp B1)',
        startTime: vnDateTimeIso(1, 16, 0),
        endTime: vnDateTimeIso(1, 17, 0),
        category: 'work',
        priority: 'important_urgent',
        reason: 'Trích xuất thời gian 16:00 ngày mai từ thư mời họp'
      },
      proposalStatus: 'pending',
      receivedAt: new Date(Date.now() - 45 * 60 * 1000).toISOString()
    },
    {
      externalId: `demo-bill-${Date.now()}-2`,
      sender: 'billing@isp-demo.local',
      subject: 'Thông báo cước Internet tháng 11 — 245.000đ',
      snippet: 'Hóa đơn Internet tháng 11 đến hạn thanh toán vào ngày 05/12. Thanh toán qua ví điện tử hoặc ngân hàng.',
      body: 'Tổng số tiền cần thanh toán: 245.000 VND. Hạn chót: 05/12/2026.',
      category: 'Hóa đơn',
      priority: 'normal',
      extractedEvent: null,
      proposalStatus: 'none',
      receivedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
    },
    {
      externalId: `demo-news-${Date.now()}-3`,
      sender: 'digest@techcommunity.demo.local',
      subject: 'Bản tin kiến trúc AI Workspace & Trợ lý cá nhân 2026',
      snippet: 'Tổng hợp xu hướng Human-in-the-Loop và Agentic UI cho năng suất cá nhân.',
      body: 'Các nhóm phát triển ưu tiên trợ lý AI có rào chắn miền và xác nhận hành động rõ ràng.',
      category: 'Khuyến mãi',
      priority: 'low',
      extractedEvent: null,
      proposalStatus: 'none',
      receivedAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString()
    }
  ];

  await Promise.all([
    ...scheduleSpecs.map((s) => store.createSchedule(userCtx, s)),
    ...txSpecs.map((t) => store.createFinanceTransaction(userCtx, t)),
    ...noteSpecs.map((n) => store.createNote(userCtx, n)),
    store.createEmailMessages(userCtx, emailSpecs),
    store.upsertHealthLog(userCtx, {
      logDate: new Date(Date.now() + VN_OFFSET_MS).toISOString().slice(0, 10),
      sleepHours: 7.0,
      sleepQuality: 'good',
      steps: 5200,
      energyScore: 84,
      waterMl: 1800,
      notes: 'Tập trung hoàn thiện không gian làm việc AI'
    })
  ]);

  return {
    skipped: false,
    seededCounts: {
      schedules: scheduleSpecs.length,
      financeTransactions: txSpecs.length,
      notes: noteSpecs.length,
      emails: emailSpecs.length
    }
  };
}
