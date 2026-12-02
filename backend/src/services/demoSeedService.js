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
      externalId: `demo-contest-${Date.now()}-1`,
      sender: 'btc@momo-techday.demo.local',
      subject: 'Lịch phản biện vòng Chung kết MoMo TechDay 2026',
      snippet: 'Mời đội NoPainNoGain phản biện lúc 14:30 ngày mai tại Hội trường Innovation Lab.',
      body: 'Chào đội NoPainNoGain, Ban tổ chức trân trọng mời đội tham gia phản biện vòng Chung kết MoMo TechDay 2026 vào 14:30 - 16:00 ngày mai tại Hội trường Innovation Lab. Vui lòng chuẩn bị demo live.',
      category: 'Quan trọng',
      priority: 'high',
      extractedEvent: {
        title: 'Phản biện vòng Chung kết MoMo TechDay 2026',
        startTime: vnDateTimeIso(1, 14, 30),
        endTime: vnDateTimeIso(1, 16, 0),
        category: 'work',
        priority: 'important_urgent',
        reason: 'Trích xuất lịch phản biện 14:30 ngày mai (có thể trùng lịch họp cố vấn)'
      },
      proposalStatus: 'pending',
      receivedAt: new Date(Date.now() - 25 * 60 * 1000).toISOString()
    },
    {
      externalId: `demo-interview-${Date.now()}-2`,
      sender: 'hr-talent@fintech-ai.demo.local',
      subject: 'Xác nhận lịch phỏng vấn Thực tập sinh AI Engineer — 10:00 ngày 04/12',
      snippet: 'Lịch phỏng vấn vòng kỹ thuật AI & System Design diễn ra lúc 10:00 ngày 04/12 trực tuyến.',
      body: 'Chào bạn, phòng Nhân sự xác nhận buổi phỏng vấn Thực tập sinh AI Engineer vào lúc 10:00 ngày 04/12. Vui lòng chuẩn bị giới thiệu dự án DanDan.',
      category: 'Công việc',
      priority: 'high',
      extractedEvent: {
        title: 'Phỏng vấn Thực tập sinh AI Engineer',
        startTime: vnDateTimeIso(2, 10, 0),
        endTime: vnDateTimeIso(2, 11, 0),
        category: 'work',
        priority: 'important_urgent',
        reason: 'Trích xuất lịch phỏng vấn 10:00 ngày 04/12'
      },
      proposalStatus: 'pending',
      receivedAt: new Date(Date.now() - 75 * 60 * 1000).toISOString()
    },
    {
      externalId: `demo-bill-${Date.now()}-3`,
      sender: 'cskh@fpt-billing.demo.local',
      subject: 'Thông báo cước Internet FPT tháng 12 — 235.000đ (Hạn 05/12)',
      snippet: 'Hóa đơn Internet FPT tháng 12 số tiền 235.000đ đến hạn thanh toán vào ngày 05/12.',
      body: 'Kính gửi Quý khách, tổng số tiền cước Internet FPT tháng 12 cần thanh toán là 235.000đ. Hạn chót thanh toán: 05/12.',
      category: 'Hóa đơn',
      priority: 'normal',
      extractedEvent: {
        title: 'Đóng cước Internet FPT tháng 12 (235.000đ)',
        startTime: vnDateTimeIso(3, 18, 0),
        endTime: vnDateTimeIso(3, 18, 30),
        category: 'reminder',
        priority: 'not_important_urgent',
        amount: 235000,
        kind: 'bill',
        reason: 'Trích xuất hạn đóng cước Internet FPT 235.000đ'
      },
      proposalStatus: 'pending',
      receivedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
    },
    {
      externalId: `demo-phish-${Date.now()}-4`,
      sender: 'security-alert@vcb-xacthuc-247.xyz',
      subject: '[KHẨN] Cảnh báo khóa tài khoản ngân hàng sau 2 giờ — Xác thực sinh trắc học tại vcb-xacthuc-247.xyz',
      snippet: 'Tài khoản của bạn sẽ bị khóa sau 2 giờ nếu chưa xác thực sinh trắc học & OTP tại vcb-xacthuc-247.xyz.',
      body: '[KHẨN CẤP] Hệ thống phát hiện lỗi sinh trắc học. Truy cập ngay https://vcb-xacthuc-247.xyz để xác thực CCCD và mã OTP trong vòng 2 giờ để tránh bị khóa tài khoản vĩnh viễn.',
      category: 'Quan trọng',
      priority: 'high',
      extractedEvent: null,
      proposalStatus: 'none',
      receivedAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString()
    },
    {
      externalId: `demo-news-${Date.now()}-5`,
      sender: 'digest@webgpu-weekly.demo.local',
      subject: 'Tổng hợp công nghệ tuần: Mô hình AI chạy trực tiếp trên trình duyệt WebGPU',
      snippet: 'Xu hướng ONNX Runtime & Transformers.js v3 giúp nhúng AI trực tiếp không độ trễ trên Web Worker.',
      body: 'Tổng hợp kiến trúc Hybrid Edge + Cloud AI bảo vệ dữ liệu riêng tư bằng ẩn danh PII cục bộ và tìm kiếm vector ngay trên trình duyệt.',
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
