-- Kiểm tra nhanh cấu trúc bảng, cột bổ sung và Row Level Security (RLS) trên Supabase
-- Chạy toàn bộ file này trong Supabase SQL Editor sau khi chạy migration hoặc schema.

-- 1. Kiểm tra đủ 10 bảng trong schema public và trạng thái bật RLS (rowsecurity = true)
SELECT
  tablename AS table_name,
  rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename IN (
    'users',
    'schedules',
    'timers',
    'sync_logs',
    'news_items',
    'email_messages',
    'user_preferences',
    'finance_transactions',
    'health_logs',
    'personal_notes'
  )
ORDER BY tablename;

-- 2. Kiểm tra các policy RLS đã được tạo trên từng bảng
SELECT
  tablename AS table_name,
  COUNT(*) AS policy_count,
  STRING_AGG(policyname, ', ' ORDER BY policyname) AS policies
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'users',
    'schedules',
    'timers',
    'sync_logs',
    'news_items',
    'email_messages',
    'user_preferences',
    'finance_transactions',
    'health_logs',
    'personal_notes'
  )
GROUP BY tablename
ORDER BY tablename;

-- 3. Kiểm tra 2 cột cảnh báo bất thường trên finance_transactions (is_flagged, note)
SELECT
  column_name,
  data_type,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'finance_transactions'
  AND column_name IN ('is_flagged', 'note')
ORDER BY column_name;

-- 4. Kiểm tra ràng buộc danh mục personal_notes (phải có 'reference')
SELECT
  conname AS constraint_name,
  pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'public.personal_notes'::regclass
  AND contype = 'c';
