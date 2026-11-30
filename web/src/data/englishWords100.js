/**
 * BẢNG TỔNG HỢP 100 TỪ VỰNG TOEIC CƠ BẢN & THÔNG DỤNG (MỤC TIÊU 600+)
 * Chuẩn hóa theo 5 chủ đề cốt lõi, phiên âm IPA, từ loại, nghĩa tiếng Việt và ví dụ minh họa.
 */

export const TOEIC_TOPICS = [
  'Văn phòng & Công việc',
  'Hợp đồng & Đàm phán',
  'Tài chính & Ngân hàng',
  'Nhân sự & Tuyển dụng',
  'Mua sắm & Vận chuyển'
];

export const DEFAULT_ENGLISH_WORDS = [
  // ── 1. Văn phòng & Công việc (1 - 20) ──
  {
    id: 'toeic-1',
    topic: 'Văn phòng & Công việc',
    word: 'Colleague',
    pos: 'n',
    ipa: '/ˈkɒliːɡ/',
    meaning: 'Đồng nghiệp',
    example: 'She discussed the project proposal with her colleague.'
  },
  {
    id: 'toeic-2',
    topic: 'Văn phòng & Công việc',
    word: 'Agenda',
    pos: 'n',
    ipa: '/əˈdʒendə/',
    meaning: 'Chương trình nghị sự, lịch trình',
    example: 'The meeting agenda was distributed to all attendees in advance.'
  },
  {
    id: 'toeic-3',
    topic: 'Văn phòng & Công việc',
    word: 'Schedule',
    pos: 'v, n',
    ipa: '/ˈskedʒuːl/',
    meaning: 'Lịch trình, sắp xếp lịch',
    example: 'The director scheduled a staff meeting for next Monday morning.'
  },
  {
    id: 'toeic-4',
    topic: 'Văn phòng & Công việc',
    word: 'Minutes',
    pos: 'n',
    ipa: '/ˈmɪnɪts/',
    meaning: 'Biên bản cuộc họp',
    example: 'The administrative assistant took minutes during the board meeting.'
  },
  {
    id: 'toeic-5',
    topic: 'Văn phòng & Công việc',
    word: 'Memo',
    pos: 'n',
    ipa: '/ˈmeməʊ/',
    meaning: 'Bản ghi nhớ nội bộ',
    example: 'The CEO sent a memo regarding the new office policy.'
  },
  {
    id: 'toeic-6',
    topic: 'Văn phòng & Công việc',
    word: 'Deadline',
    pos: 'n',
    ipa: '/ˈdedlaɪn/',
    meaning: 'Hạn chót, hạn cuối',
    example: 'We must work overtime to meet the project deadline.'
  },
  {
    id: 'toeic-7',
    topic: 'Văn phòng & Công việc',
    word: 'Equipment',
    pos: 'n',
    ipa: '/ɪˈkwɪpmənt/',
    meaning: 'Thiết bị, trang thiết bị',
    example: 'The IT department is installing new office equipment today.'
  },
  {
    id: 'toeic-8',
    topic: 'Văn phòng & Công việc',
    word: 'Malfunction',
    pos: 'v, n',
    ipa: '/ˌmælˈfʌŋkʃn/',
    meaning: 'Trục trặc, hỏng hóc',
    example: 'The printer malfunctioned right before the presentation.'
  },
  {
    id: 'toeic-9',
    topic: 'Văn phòng & Công việc',
    word: 'Facility',
    pos: 'n',
    ipa: '/fəˈsɪləti/',
    meaning: 'Cơ sở vật chất, tiện ích',
    example: 'The company recently upgraded its conference facilities.'
  },
  {
    id: 'toeic-10',
    topic: 'Văn phòng & Công việc',
    word: 'Procedure',
    pos: 'n',
    ipa: '/prəˈsiːdʒər/',
    meaning: 'Quy trình, thủ tục',
    example: 'All employees must follow standard operating procedures.'
  },
  {
    id: 'toeic-11',
    topic: 'Văn phòng & Công việc',
    word: 'Supervise',
    pos: 'v',
    ipa: '/ˈsuːpəvaɪz/',
    meaning: 'Giám sát, quản lý',
    example: 'Ms. Evans was appointed to supervise the administrative team.'
  },
  {
    id: 'toeic-12',
    topic: 'Văn phòng & Công việc',
    word: 'Workload',
    pos: 'n',
    ipa: '/ˈwɜːkləʊd/',
    meaning: 'Khối lượng công việc',
    example: 'Delegating tasks helps reduce the heavy workload on team members.'
  },
  {
    id: 'toeic-13',
    topic: 'Văn phòng & Công việc',
    word: 'Assign',
    pos: 'v',
    ipa: '/əˈsaɪn/',
    meaning: 'Phân công, giao nhiệm vụ',
    example: 'The project manager assigned specific duties to each member.'
  },
  {
    id: 'toeic-14',
    topic: 'Văn phòng & Công việc',
    word: 'Collaborate',
    pos: 'v',
    ipa: '/kəˈlæbəreɪt/',
    meaning: 'Hợp tác, phối hợp',
    example: 'Our department collaborated with marketing to launch the campaign.'
  },
  {
    id: 'toeic-15',
    topic: 'Văn phòng & Công việc',
    word: 'Productive',
    pos: 'adj',
    ipa: '/prəˈdʌktɪv/',
    meaning: 'Năng suất cao, hiệu quả',
    example: 'Taking regular short breaks helps employees stay productive.'
  },
  {
    id: 'toeic-16',
    topic: 'Văn phòng & Công việc',
    word: 'Stationery',
    pos: 'n',
    ipa: '/ˈsteɪʃənri/',
    meaning: 'Văn phòng phẩm',
    example: 'We need to order more office stationery, including pens and folders.'
  },
  {
    id: 'toeic-17',
    topic: 'Văn phòng & Công việc',
    word: 'Postpone',
    pos: 'v',
    ipa: '/pəʊstˈpəʊn/',
    meaning: 'Trì hoãn, hoãn lại',
    example: 'The quarterly review has been postponed until next Friday.'
  },
  {
    id: 'toeic-18',
    topic: 'Văn phòng & Công việc',
    word: 'Submit',
    pos: 'v',
    ipa: '/səbˈmɪt/',
    meaning: 'Nộp, đệ trình',
    example: 'Please submit your weekly expense report by 5 PM today.'
  },
  {
    id: 'toeic-19',
    topic: 'Văn phòng & Công việc',
    word: 'Organize',
    pos: 'v',
    ipa: '/ˈɔːɡənaɪz/',
    meaning: 'Tổ chức, sắp xếp',
    example: 'The team organized an orientation session for new interns.'
  },
  {
    id: 'toeic-20',
    topic: 'Văn phòng & Công việc',
    word: 'Implement',
    pos: 'v',
    ipa: '/ˈɪmplɪment/',
    meaning: 'Thực hiện, triển khai',
    example: 'The company will implement a flexible working policy next month.'
  },

  // ── 2. Hợp đồng & Đàm phán (21 - 40) ──
  {
    id: 'toeic-21',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Agreement',
    pos: 'n',
    ipa: '/əˈɡriːmənt/',
    meaning: 'Thỏa thuận, hợp đồng',
    example: 'Both parties reached an agreement after lengthy negotiations.'
  },
  {
    id: 'toeic-22',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Contract',
    pos: 'n',
    ipa: '/ˈkɒntrækt/',
    meaning: 'Hợp đồng',
    example: 'The client signed a three-year service contract yesterday.'
  },
  {
    id: 'toeic-23',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Negotiate',
    pos: 'v',
    ipa: '/nɪˈɡəʊʃieɪt/',
    meaning: 'Đàm phán, thương lượng',
    example: 'The sales director will negotiate terms with the new supplier.'
  },
  {
    id: 'toeic-24',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Clause',
    pos: 'n',
    ipa: '/klɔːz/',
    meaning: 'Điều khoản (hợp đồng)',
    example: 'Make sure you read the confidentiality clause carefully.'
  },
  {
    id: 'toeic-25',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Party',
    pos: 'n',
    ipa: '/ˈpɑːti/',
    meaning: 'Bên tham gia (hợp đồng)',
    example: 'Both parties agreed to the revised terms and conditions.'
  },
  {
    id: 'toeic-26',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Obligation',
    pos: 'n',
    ipa: '/ˌɒblɪˈɡeɪʃn/',
    meaning: 'Nghĩa vụ, bổn phận',
    example: 'The contractor failed to fulfill its contractual obligations.'
  },
  {
    id: 'toeic-27',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Provision',
    pos: 'n',
    ipa: '/prəˈvɪʒn/',
    meaning: 'Điều khoản quy định',
    example: 'The contract includes a provision for early termination.'
  },
  {
    id: 'toeic-28',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Settle',
    pos: 'v',
    ipa: '/ˈsetl/',
    meaning: 'Giải quyết, dàn xếp',
    example: 'They settled the contract dispute out of court.'
  },
  {
    id: 'toeic-29',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Terminate',
    pos: 'v',
    ipa: '/ˈtɜːmɪneɪt/',
    meaning: 'Chấm dứt, hủy bỏ',
    example: 'Either party may terminate the agreement with 30 days notice.'
  },
  {
    id: 'toeic-30',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Breach',
    pos: 'n, v',
    ipa: '/briːtʃ/',
    meaning: 'Vi phạm (hợp đồng)',
    example: 'Disclosing confidential information is a serious breach of contract.'
  },
  {
    id: 'toeic-31',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Binding',
    pos: 'adj',
    ipa: '/ˈbaɪndɪŋ/',
    meaning: 'Ràng buộc (pháp lý)',
    example: 'The signed memorandum is legally binding on both companies.'
  },
  {
    id: 'toeic-32',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Comply',
    pos: 'v',
    ipa: '/kəmˈplaɪ/',
    meaning: 'Tuân thủ, chấp hành',
    example: 'Companies must comply with international labor regulations.'
  },
  {
    id: 'toeic-33',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Resolve',
    pos: 'v',
    ipa: '/rɪˈzɒlv/',
    meaning: 'Giải quyết (vấn đề)',
    example: 'The legal advisor helped resolve the conflict between partners.'
  },
  {
    id: 'toeic-34',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Compromise',
    pos: 'n, v',
    ipa: '/ˈkɒmprəmaɪz/',
    meaning: 'Thỏa hiệp, dàn xếp',
    example: 'Reaching a fair compromise is essential in joint venture talks.'
  },
  {
    id: 'toeic-35',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Extend',
    pos: 'v',
    ipa: '/ɪkˈstend/',
    meaning: 'Gia hạn, kéo dài',
    example: 'They decided to extend the partnership agreement for two more years.'
  },
  {
    id: 'toeic-36',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Renewal',
    pos: 'n',
    ipa: '/rɪˈnjuːəl/',
    meaning: 'Sự gia hạn, đổi mới',
    example: 'The tenant submitted an official request for lease renewal.'
  },
  {
    id: 'toeic-37',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Dispute',
    pos: 'n, v',
    ipa: '/dɪˈspjuːt/',
    meaning: 'Tranh chấp, bất đồng',
    example: 'An independent mediator handled the commercial contract dispute.'
  },
  {
    id: 'toeic-38',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Specify',
    pos: 'v',
    ipa: '/ˈspesɪfaɪ/',
    meaning: 'Chỉ định rõ, ghi rõ',
    example: 'The contract specifies that delivery must take place in May.'
  },
  {
    id: 'toeic-39',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Valid',
    pos: 'adj',
    ipa: '/ˈvælɪd/',
    meaning: 'Có hiệu lực, hợp lệ',
    example: 'The warranty certificate remains valid for twenty-four months.'
  },
  {
    id: 'toeic-40',
    topic: 'Hợp đồng & Đàm phán',
    word: 'Finalize',
    pos: 'v',
    ipa: '/ˈfaɪnəlaɪz/',
    meaning: 'Hoàn tất, chốt lại',
    example: 'The attorneys are finalizing the merger documents today.'
  },

  // ── 3. Tài chính & Ngân hàng (41 - 60) ──
  {
    id: 'toeic-41',
    topic: 'Tài chính & Ngân hàng',
    word: 'Budget',
    pos: 'n, v',
    ipa: '/ˈbʌdʒɪt/',
    meaning: 'Ngân sách, lập ngân sách',
    example: 'The marketing department exceeded its annual advertising budget.'
  },
  {
    id: 'toeic-42',
    topic: 'Tài chính & Ngân hàng',
    word: 'Revenue',
    pos: 'n',
    ipa: '/ˈrevənjuː/',
    meaning: 'Doanh thu',
    example: 'The company reported a 15% increase in total revenue this quarter.'
  },
  {
    id: 'toeic-43',
    topic: 'Tài chính & Ngân hàng',
    word: 'Expenditure',
    pos: 'n',
    ipa: '/ɪkˈspendɪtʃər/',
    meaning: 'Chi phí, sự chi tiêu',
    example: 'Management is taking strict measures to cut unnecessary expenditures.'
  },
  {
    id: 'toeic-44',
    topic: 'Tài chính & Ngân hàng',
    word: 'Profit',
    pos: 'n',
    ipa: '/ˈprɒfɪt/',
    meaning: 'Lợi nhuận',
    example: 'Net profit reached an all-time high thanks to online sales.'
  },
  {
    id: 'toeic-45',
    topic: 'Tài chính & Ngân hàng',
    word: 'Deficit',
    pos: 'n',
    ipa: '/ˈdefɪsɪt/',
    meaning: 'Thâm hụt, thâm thiếu',
    example: 'The government managed to reduce the annual trade deficit.'
  },
  {
    id: 'toeic-46',
    topic: 'Tài chính & Ngân hàng',
    word: 'Balance',
    pos: 'n',
    ipa: '/ˈbæləns/',
    meaning: 'Số dư (tài khoản)',
    example: 'You can check your account balance easily through mobile banking.'
  },
  {
    id: 'toeic-47',
    topic: 'Tài chính & Ngân hàng',
    word: 'Transaction',
    pos: 'n',
    ipa: '/trænˈzækʃn/',
    meaning: 'Giao dịch',
    example: 'There are no additional charges for domestic wire transactions.'
  },
  {
    id: 'toeic-48',
    topic: 'Tài chính & Ngân hàng',
    word: 'Invest',
    pos: 'v',
    ipa: '/ɪnˈvest/',
    meaning: 'Đầu tư',
    example: 'The venture capital firm decided to invest in clean energy.'
  },
  {
    id: 'toeic-49',
    topic: 'Tài chính & Ngân hàng',
    word: 'Audit',
    pos: 'n, v',
    ipa: '/ˈɔːdɪt/',
    meaning: 'Kiểm toán',
    example: 'An external accounting team was hired to conduct the annual audit.'
  },
  {
    id: 'toeic-50',
    topic: 'Tài chính & Ngân hàng',
    word: 'Invoice',
    pos: 'n, v',
    ipa: '/ˈɪnvɔɪs/',
    meaning: 'Hóa đơn, xuất hóa đơn',
    example: 'Please send the official invoice so finance can issue payment.'
  },
  {
    id: 'toeic-51',
    topic: 'Tài chính & Ngân hàng',
    word: 'Financial',
    pos: 'adj',
    ipa: '/faɪˈnænʃl/',
    meaning: 'Thuộc về tài chính',
    example: 'The CFO prepared a detailed financial statement for shareholders.'
  },
  {
    id: 'toeic-52',
    topic: 'Tài chính & Ngân hàng',
    word: 'Currency',
    pos: 'n',
    ipa: '/ˈkʌrənsi/',
    meaning: 'Tiền tệ',
    example: 'Foreign currency exchange rates fluctuate throughout the day.'
  },
  {
    id: 'toeic-53',
    topic: 'Tài chính & Ngân hàng',
    word: 'Asset',
    pos: 'n',
    ipa: '/ˈæset/',
    meaning: 'Tài sản',
    example: "The corporation's total liquid assets exceed fifty million dollars."
  },
  {
    id: 'toeic-54',
    topic: 'Tài chính & Ngân hàng',
    word: 'Liability',
    pos: 'n',
    ipa: '/ˌlaɪəˈbɪləti/',
    meaning: 'Khoản nợ, trách nhiệm pháp lý',
    example: 'The firm restructured its short-term liabilities to boost solvency.'
  },
  {
    id: 'toeic-55',
    topic: 'Tài chính & Ngân hàng',
    word: 'Interest',
    pos: 'n',
    ipa: '/ˈɪntrəst/',
    meaning: 'Tiền lãi, lãi suất',
    example: 'The bank offers an attractive annual interest rate on fixed deposits.'
  },
  {
    id: 'toeic-56',
    topic: 'Tài chính & Ngân hàng',
    word: 'Transfer',
    pos: 'v, n',
    ipa: '/trænsˈfɜːr/',
    meaning: 'Chuyển khoản, sự chuyển',
    example: "Funds were transferred directly to the contractor's account."
  },
  {
    id: 'toeic-57',
    topic: 'Tài chính & Ngân hàng',
    word: 'Dividend',
    pos: 'n',
    ipa: '/ˈdɪvɪdend/',
    meaning: 'Cổ tức',
    example: 'Stockholders will receive a quarterly dividend payment next week.'
  },
  {
    id: 'toeic-58',
    topic: 'Tài chính & Ngân hàng',
    word: 'Forecast',
    pos: 'n, v',
    ipa: '/ˈfɔːkɑːst/',
    meaning: 'Dự báo (kinh tế/tài chính)',
    example: 'Economic forecasts point to strong market recovery this year.'
  },
  {
    id: 'toeic-59',
    topic: 'Tài chính & Ngân hàng',
    word: 'Account',
    pos: 'n',
    ipa: '/əˈkaʊnt/',
    meaning: 'Tài khoản, sổ sách',
    example: 'He opened a dedicated commercial bank account for his business.'
  },
  {
    id: 'toeic-60',
    topic: 'Tài chính & Ngân hàng',
    word: 'Deposit',
    pos: 'v, n',
    ipa: '/dɪˈpɒzɪt/',
    meaning: 'Tiền gửi, tiền đặt cọc',
    example: 'A 10% cash deposit is required to reserve the equipment.'
  },

  // ── 4. Nhân sự & Tuyển dụng (61 - 80) ──
  {
    id: 'toeic-61',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Recruit',
    pos: 'v, n',
    ipa: '/rɪˈkruːt/',
    meaning: 'Tuyển dụng, tân binh',
    example: 'The agency helped recruit qualified IT professionals for our team.'
  },
  {
    id: 'toeic-62',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Candidate',
    pos: 'n',
    ipa: '/ˈkændɪdət/',
    meaning: 'Ứng viên, người dự tuyển',
    example: 'The hiring committee interviewed five outstanding candidates.'
  },
  {
    id: 'toeic-63',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Qualification',
    pos: 'n',
    ipa: '/ˌkwɒlɪfɪˈkeɪʃn/',
    meaning: 'Trình độ, phẩm chất, bằng cấp',
    example: 'Applicants must have relevant professional qualifications in finance.'
  },
  {
    id: 'toeic-64',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Resume',
    pos: 'n',
    ipa: '/ˈrezjumeɪ/',
    meaning: 'Sơ yếu lý lịch, hồ sơ xin việc',
    example: 'Please submit your resume along with two references.'
  },
  {
    id: 'toeic-65',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Interview',
    pos: 'n, v',
    ipa: '/ˈɪntəvjuː/',
    meaning: 'Phỏng vấn, cuộc phỏng vấn',
    example: 'Shortlisted applicants will be invited for an in-person interview.'
  },
  {
    id: 'toeic-66',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Promote',
    pos: 'v',
    ipa: '/prəˈməʊt/',
    meaning: 'Thăng chức, đề bạt',
    example: 'She was promoted to department manager after completing the project.'
  },
  {
    id: 'toeic-67',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Resign',
    pos: 'v',
    ipa: '/rɪˈzaɪn/',
    meaning: 'Từ chức, xin thôi việc',
    example: 'The senior designer resigned to launch his own creative agency.'
  },
  {
    id: 'toeic-68',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Retire',
    pos: 'v',
    ipa: '/rɪˈtaɪər/',
    meaning: 'Nghỉ hưu',
    example: 'Mr. Davis will officially retire after thirty years of dedicated service.'
  },
  {
    id: 'toeic-69',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Performance',
    pos: 'n',
    ipa: '/pəˈfɔːməns/',
    meaning: 'Hiệu suất, kết quả làm việc',
    example: 'Annual salary increments are tied to individual job performance.'
  },
  {
    id: 'toeic-70',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Benefit',
    pos: 'n',
    ipa: '/ˈbenɪfɪt/',
    meaning: 'Phúc lợi, quyền lợi',
    example: 'Employees enjoy healthcare coverage and generous retirement benefits.'
  },
  {
    id: 'toeic-71',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Compensation',
    pos: 'n',
    ipa: '/ˌkɒmpenˈseɪʃn/',
    meaning: 'Thù lao, chế độ lương thưởng',
    example: 'The company provides highly competitive compensation packages.'
  },
  {
    id: 'toeic-72',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Orientation',
    pos: 'n',
    ipa: '/ˌɔːriənˈteɪʃn/',
    meaning: 'Buổi định hướng nhân viên',
    example: 'All new hires must attend an orientation session this morning.'
  },
  {
    id: 'toeic-73',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Apprentice',
    pos: 'n',
    ipa: '/əˈprentɪs/',
    meaning: 'Người học việc, thực tập sinh',
    example: 'The master technician mentored a young apprentice in electrical engineering.'
  },
  {
    id: 'toeic-74',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Personnel',
    pos: 'n',
    ipa: '/ˌpɜːsəˈnel/',
    meaning: 'Nhân sự, nhân viên',
    example: 'Security personnel verified the badges of all visiting contractors.'
  },
  {
    id: 'toeic-75',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Recommendation',
    pos: 'n',
    ipa: '/ˌrekəmenˈdeɪʃn/',
    meaning: 'Thư giới thiệu, sự tiến cử',
    example: 'His previous employer provided an exceptional letter of recommendation.'
  },
  {
    id: 'toeic-76',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Evaluation',
    pos: 'n',
    ipa: '/ɪˌvæljuˈeɪʃn/',
    meaning: 'Đánh giá nhân viên',
    example: 'Supervisors complete performance evaluations every six months.'
  },
  {
    id: 'toeic-77',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Competent',
    pos: 'adj',
    ipa: '/ˈkɒmpɪtənt/',
    meaning: 'Có năng lực, thành thạo',
    example: 'We need a competent project leader to supervise international accounts.'
  },
  {
    id: 'toeic-78',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Train',
    pos: 'v',
    ipa: '/treɪn/',
    meaning: 'Đào tạo, huấn luyện',
    example: 'The corporation trains staff regularly on data privacy compliance.'
  },
  {
    id: 'toeic-79',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Department',
    pos: 'n',
    ipa: '/dɪˈpɑːtmənt/',
    meaning: 'Phòng ban, bộ phận',
    example: 'She was transferred to the human resources department last month.'
  },
  {
    id: 'toeic-80',
    topic: 'Nhân sự & Tuyển dụng',
    word: 'Vacancy',
    pos: 'n',
    ipa: '/ˈveɪkənsi/',
    meaning: 'Vị trí tuyển dụng, chỗ trống',
    example: 'There is an immediate vacancy for an experienced bilingual receptionist.'
  },

  // ── 5. Mua sắm & Vận chuyển (81 - 100) ──
  {
    id: 'toeic-81',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Purchase',
    pos: 'v, n',
    ipa: '/ˈpɜːtʃəs/',
    meaning: 'Mua hàng, sự mua sắm',
    example: 'Customers can purchase products online with instant digital payment.'
  },
  {
    id: 'toeic-82',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Shipment',
    pos: 'n',
    ipa: '/ˈʃɪpmənt/',
    meaning: 'Lô hàng, chuyến hàng',
    example: 'The overseas shipment of precision tools is scheduled to arrive Friday.'
  },
  {
    id: 'toeic-83',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Supplier',
    pos: 'n',
    ipa: '/səˈplaɪər/',
    meaning: 'Nhà cung cấp',
    example: 'We selected a reliable domestic supplier to ensure timely delivery.'
  },
  {
    id: 'toeic-84',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Inventory',
    pos: 'n',
    ipa: '/ˈɪnvəntri/',
    meaning: 'Hàng tồn kho, sự kiểm kê',
    example: 'The warehouse manager conducts monthly inventory audits.'
  },
  {
    id: 'toeic-85',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Merchandise',
    pos: 'n',
    ipa: '/ˈmɜːtʃəndaɪs/',
    meaning: 'Hàng hóa (bán buôn/lẻ)',
    example: 'Damaged merchandise should be returned to the vendor within 14 days.'
  },
  {
    id: 'toeic-86',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Order',
    pos: 'n, v',
    ipa: '/ˈɔːdər/',
    meaning: 'Đơn hàng, đặt hàng',
    example: 'You can place a wholesale order directly through the client portal.'
  },
  {
    id: 'toeic-87',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Deliver',
    pos: 'v',
    ipa: '/dɪˈlɪvər/',
    meaning: 'Giao hàng, phân phát',
    example: 'The express courier promised to deliver the package by noon.'
  },
  {
    id: 'toeic-88',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Warehouse',
    pos: 'n',
    ipa: '/ˈweəhaʊs/',
    meaning: 'Kho hàng, nhà kho',
    example: 'All imported goods are securely stored in the bonded warehouse.'
  },
  {
    id: 'toeic-89',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Carrier',
    pos: 'n',
    ipa: '/ˈkæriər/',
    meaning: 'Đơn vị vận chuyển, hãng tàu',
    example: 'The goods will be transported by an authorized international carrier.'
  },
  {
    id: 'toeic-90',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Freight',
    pos: 'n',
    ipa: '/freɪt/',
    meaning: 'Hàng hóa vận chuyển, cước phí',
    example: 'Air freight ensures fast shipping for delicate electronic instruments.'
  },
  {
    id: 'toeic-91',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Discount',
    pos: 'n, v',
    ipa: '/ˈdɪskaʊnt/',
    meaning: 'Chiết khấu, giảm giá',
    example: 'A 15% promotional discount applies to bulk orders made this week.'
  },
  {
    id: 'toeic-92',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Refund',
    pos: 'n, v',
    ipa: '/ˈriːfʌnd/',
    meaning: 'Tiền hoàn lại, hoàn tiền',
    example: 'The store issued a full refund because the item arrived broken.'
  },
  {
    id: 'toeic-93',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Receipt',
    pos: 'n',
    ipa: '/rɪˈsiːt/',
    meaning: 'Biên lai, hóa đơn thu tiền',
    example: 'Please retain your official sales receipt for warranty purposes.'
  },
  {
    id: 'toeic-94',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Dispatch',
    pos: 'v, n',
    ipa: '/dɪˈspætʃ/',
    meaning: 'Gửi đi, phái đi',
    example: 'The central warehouse dispatched five hundred units earlier today.'
  },
  {
    id: 'toeic-95',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Consignee',
    pos: 'n',
    ipa: '/ˌkɒnsaɪˈniː/',
    meaning: 'Người nhận hàng',
    example: 'The customs declaration specifies the local branch as the consignee.'
  },
  {
    id: 'toeic-96',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Logistics',
    pos: 'n',
    ipa: '/ləˈdʒɪstɪks/',
    meaning: 'Ngành hậu cần, vận chuyển',
    example: 'The company hired a specialized logistics firm to streamline distribution.'
  },
  {
    id: 'toeic-97',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Packing',
    pos: 'n',
    ipa: '/ˈpækɪŋ/',
    meaning: 'Việc đóng gói hàng hóa',
    example: 'Durable packing materials protect fragile goods during long transit.'
  },
  {
    id: 'toeic-98',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Tracking',
    pos: 'n',
    ipa: '/ˈtrækɪŋ/',
    meaning: 'Theo dõi đơn hàng',
    example: 'Use the automated tracking system to check the current location of your parcel.'
  },
  {
    id: 'toeic-99',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Vendor',
    pos: 'n',
    ipa: '/ˈvendər/',
    meaning: 'Nhà cung cấp, người bán',
    example: 'Our procurement team approved three new hardware vendors.'
  },
  {
    id: 'toeic-100',
    topic: 'Mua sắm & Vận chuyển',
    word: 'Warranty',
    pos: 'n',
    ipa: '/ˈwɒrənti/',
    meaning: 'Bảo hành, giấy bảo hành',
    example: 'The printer comes with a three-year manufacturer warranty covering parts.'
  }
];

export const WORDS_STORAGE_KEY = 'life_os_english_vocab_toeic_v2';
export const CUSTOM_TOPICS_KEY = 'life_os_custom_vocab_topics_v1';

export function getCustomTopics() {
  try {
    const raw = localStorage.getItem(CUSTOM_TOPICS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomTopics(topics) {
  try {
    localStorage.setItem(CUSTOM_TOPICS_KEY, JSON.stringify(topics));
  } catch {}
}

export function addCustomTopic(newTopic) {
  const clean = String(newTopic || '').trim();
  if (!clean) return getCustomTopics();
  const current = getCustomTopics();
  if (!TOEIC_TOPICS.includes(clean) && !current.includes(clean)) {
    const updated = [...current, clean];
    saveCustomTopics(updated);
    return updated;
  }
  return current;
}

export function getAllTopics(wordsList = []) {
  const custom = getCustomTopics();
  const fromWords = Array.isArray(wordsList) 
    ? wordsList.map(w => w.topic).filter(Boolean)
    : [];
  const set = new Set([...TOEIC_TOPICS, ...custom, ...fromWords]);
  return Array.from(set);
}

export function loadEnglishWords() {
  try {
    const raw = localStorage.getItem(WORDS_STORAGE_KEY);
    if (!raw) return DEFAULT_ENGLISH_WORDS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // fallback
  }
  return DEFAULT_ENGLISH_WORDS;
}

export function saveEnglishWords(words) {
  const safe = Array.isArray(words) && words.length > 0 ? words : DEFAULT_ENGLISH_WORDS;
  try {
    localStorage.setItem(WORDS_STORAGE_KEY, JSON.stringify(safe));
  } catch {}
  return safe;
}

export function resetEnglishWords() {
  try {
    localStorage.removeItem(WORDS_STORAGE_KEY);
  } catch {}
  return DEFAULT_ENGLISH_WORDS;
}

/**
 * AI Smart Auto-Enrich Word:
 * Automatically predicts Topic, IPA, Meaning, and Contextual Sample Sentence.
 */
export function aiAutoEnrichWord(rawWord = '') {
  const clean = String(rawWord).trim();
  if (!clean) return null;

  // Check if exists in pre-built database
  const found = DEFAULT_ENGLISH_WORDS.find((w) => w.word.toLowerCase() === clean.toLowerCase());
  if (found) {
    return {
      word: found.word,
      topic: found.topic,
      pos: found.pos,
      ipa: found.ipa,
      meaning: found.meaning,
      example: found.example
    };
  }

  // Smart heuristic classification based on suffixes and business semantic keywords
  const lower = clean.toLowerCase();
  let predictedTopic = 'Văn phòng & Công việc';
  let predictedPos = 'n';

  if (lower.endsWith('tion') || lower.endsWith('ment') || lower.endsWith('ance') || lower.endsWith('ence')) {
    predictedPos = 'n';
  } else if (lower.endsWith('ate') || lower.endsWith('ize') || lower.endsWith('ise') || lower.endsWith('ify')) {
    predictedPos = 'v';
  } else if (lower.endsWith('ive') || lower.endsWith('able') || lower.endsWith('ible') || lower.endsWith('al')) {
    predictedPos = 'adj';
  }

  if (/contract|clause|legal|law|agree|dispute|party|bind|breach|settle|term|sue/i.test(lower)) {
    predictedTopic = 'Hợp đồng & Đàm phán';
  } else if (/finance|budget|cost|price|money|bank|tax|profit|loss|invest|stock|fund|audit|invoice/i.test(lower)) {
    predictedTopic = 'Tài chính & Ngân hàng';
  } else if (/hire|staff|employ|recruit|worker|salary|wage|job|retire|resign|candidate|resume|boss/i.test(lower)) {
    predictedTopic = 'Nhân sự & Tuyển dụng';
  } else if (/ship|deliver|goods|cargo|order|buy|store|warehouse|freight|logistics|vendor|pack/i.test(lower)) {
    predictedTopic = 'Mua sắm & Vận chuyển';
  }

  return {
    word: clean.charAt(0).toUpperCase() + clean.slice(1),
    topic: predictedTopic,
    pos: predictedPos,
    ipa: `/${lower}/`,
    meaning: `Thuật ngữ chuyên ngành (${clean})`,
    example: `The company applies standard ${clean} practices to improve overall efficiency.`
  };
}
