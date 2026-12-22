-- ============================================================================
-- QA Pulse — Active Philosophy (Thailand) Co., Ltd.
-- Supabase Cloud Database Setup Script (Run once in Supabase SQL Editor)
-- ============================================================================

-- 1. Users Table (password_hash is protected; accessed only via RPC functions)
CREATE TABLE IF NOT EXISTS public.qa_users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'User',
  department TEXT DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT true,
  last_login TIMESTAMPTZ
);

-- 2. QA Drill / Cutting Tool Test Records Table
CREATE TABLE IF NOT EXISTS public.qa_records (
  id TEXT PRIMARY KEY,
  customer TEXT NOT NULL DEFAULT '',
  product_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Pending',
  tested_at TEXT NOT NULL DEFAULT '',
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Customer Visit & Calendar Database Table
CREATE TABLE IF NOT EXISTS public.qa_visits (
  id TEXT PRIMARY KEY,
  visit_date TEXT NOT NULL DEFAULT '',
  customer_company TEXT NOT NULL DEFAULT '',
  contact_name TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Scheduled',
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Audit Log Table
CREATE TABLE IF NOT EXISTS public.qa_audit_logs (
  id TEXT PRIMARY KEY,
  timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  actor_name TEXT NOT NULL DEFAULT '',
  actor_role TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL DEFAULT '',
  target_id TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  data JSONB NOT NULL
);

-- Enable Row Level Security (RLS) & Grant Table Access
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.qa_records TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.qa_visits TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.qa_audit_logs TO anon, authenticated;

ALTER TABLE public.qa_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qa_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qa_visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.qa_audit_logs ENABLE ROW LEVEL SECURITY;

-- Policies for records, visits, and audit logs
DROP POLICY IF EXISTS "qa_records_all" ON public.qa_records;
CREATE POLICY "qa_records_all" ON public.qa_records
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "qa_visits_all" ON public.qa_visits;
CREATE POLICY "qa_visits_all" ON public.qa_visits
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "qa_audit_logs_all" ON public.qa_audit_logs;
CREATE POLICY "qa_audit_logs_all" ON public.qa_audit_logs
  FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Seed default accounts (admin/admin123, staff/staff123, staff2/staff123, viewer/viewer123)
INSERT INTO public.qa_users (id, username, password_hash, name, role, department, active, last_login)
VALUES
  ('USR-01', 'admin', '240be518fabd2724ddb6f04eeb1da5967448d7e831c08c8fa822809f74c720a9', 'กัญญาภัค ลีโอประเสริฐกุล', 'Admin', 'QA & Tooling Lead', true, now()),
  ('USR-02', 'staff', '10176e7b7b24d317acfcf8d2064cfd2f24e154f7b5a96603077d5ef813d6a6b6', 'ธนกร วัฒนชัย', 'User', 'Cutting Tool Test Engineer', true, now()),
  ('USR-03', 'staff2', '10176e7b7b24d317acfcf8d2064cfd2f24e154f7b5a96603077d5ef813d6a6b6', 'พิมพ์ชนก ศรีสุวรรณ', 'User', 'Metallurgy & Wear Lab', true, now()),
  ('USR-04', 'viewer', '65375049b9e4d7cad6c9ba286fdeb9394b28135a3e84136404cfccfdcc438894', 'วิชัย ฝ่ายขาย / ลูกค้า', 'Viewer', 'Sales & Customer Portal', true, now())
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- Secure RPC Functions for User Login & Admin User Management
-- ============================================================================

CREATE OR REPLACE FUNCTION public.qa_login(p_username TEXT, p_password_hash TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user public.qa_users%ROWTYPE;
BEGIN
  SELECT * INTO v_user
  FROM public.qa_users
  WHERE lower(username) = lower(trim(p_username))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  END IF;

  IF NOT v_user.active THEN
    RETURN jsonb_build_object('ok', false, 'error', 'บัญชีนี้ถูกระงับการใช้งาน กรุณาติดต่อ Admin');
  END IF;

  IF v_user.password_hash <> p_password_hash THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
  END IF;

  UPDATE public.qa_users SET last_login = now() WHERE id = v_user.id;

  RETURN jsonb_build_object(
    'ok', true,
    'user', jsonb_build_object(
      'id', v_user.id,
      'username', v_user.username,
      'name', v_user.name,
      'role', v_user.role,
      'department', v_user.department,
      'active', v_user.active,
      'lastLogin', now()
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.qa_list_users(p_actor_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor public.qa_users%ROWTYPE;
  v_list JSONB;
BEGIN
  SELECT * INTO v_actor FROM public.qa_users WHERE id = p_actor_id AND active = true;
  IF NOT FOUND OR v_actor.role <> 'Admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'สิทธิ์ไม่เพียงพอ: เฉพาะ Admin เท่านั้น');
  END IF;

  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', u.id,
      'username', u.username,
      'name', u.name,
      'role', u.role,
      'department', u.department,
      'active', u.active,
      'lastLogin', u.last_login
    ) ORDER BY u.id
  ), '[]'::jsonb) INTO v_list
  FROM public.qa_users u;

  RETURN jsonb_build_object('ok', true, 'users', v_list);
END;
$$;

CREATE OR REPLACE FUNCTION public.qa_create_user(p_actor_id TEXT, p_user JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor public.qa_users%ROWTYPE;
  v_username TEXT;
  v_role TEXT;
BEGIN
  SELECT * INTO v_actor FROM public.qa_users WHERE id = p_actor_id AND active = true;
  IF NOT FOUND OR v_actor.role <> 'Admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'สิทธิ์ไม่เพียงพอ: เฉพาะ Admin เท่านั้น');
  END IF;

  v_username := lower(trim(COALESCE(p_user->>'username', '')));
  IF v_username = '' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'กรุณาระบุ Username');
  END IF;

  IF EXISTS (SELECT 1 FROM public.qa_users WHERE lower(username) = v_username) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ชื่อผู้ใช้นี้มีอยู่ในระบบแล้ว');
  END IF;

  v_role := COALESCE(p_user->>'role', 'User');
  IF v_role NOT IN ('Admin', 'User', 'Viewer') THEN
    v_role := 'User';
  END IF;

  INSERT INTO public.qa_users (id, username, password_hash, name, role, department, active, last_login)
  VALUES (
    p_user->>'id',
    v_username,
    p_user->>'passwordHash',
    trim(COALESCE(p_user->>'name', v_username)),
    v_role,
    trim(COALESCE(p_user->>'department', 'QA Team')),
    true,
    NULL
  );

  RETURN jsonb_build_object(
    'ok', true,
    'user', jsonb_build_object(
      'id', p_user->>'id',
      'username', v_username,
      'name', trim(COALESCE(p_user->>'name', v_username)),
      'role', v_role,
      'department', trim(COALESCE(p_user->>'department', 'QA Team')),
      'active', true,
      'lastLogin', NULL
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.qa_update_user(p_actor_id TEXT, p_user_id TEXT, p_patch JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor public.qa_users%ROWTYPE;
  v_target public.qa_users%ROWTYPE;
  v_role TEXT;
  v_name TEXT;
  v_username TEXT;
  v_dept TEXT;
BEGIN
  SELECT * INTO v_actor FROM public.qa_users WHERE id = p_actor_id AND active = true;
  IF NOT FOUND OR v_actor.role <> 'Admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'สิทธิ์ไม่เพียงพอ: เฉพาะ Admin เท่านั้น');
  END IF;

  SELECT * INTO v_target FROM public.qa_users WHERE id = p_user_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ไม่พบผู้ใช้งาน');
  END IF;

  IF v_target.id = v_actor.id THEN
    IF (p_patch ? 'active') AND (p_patch->>'active')::boolean = false THEN
      RETURN jsonb_build_object('ok', false, 'error', 'ไม่สามารถระงับบัญชีตัวเองได้');
    END IF;
    IF (p_patch ? 'role') AND (p_patch->>'role') <> 'Admin' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'ไม่สามารถลดสิทธิ์ตัวเองจาก Admin ได้');
    END IF;
  END IF;

  v_name := COALESCE(NULLIF(trim(COALESCE(p_patch->>'name', '')), ''), v_target.name);
  v_username := COALESCE(NULLIF(lower(trim(COALESCE(p_patch->>'username', ''))), ''), v_target.username);
  v_dept := CASE WHEN (p_patch ? 'department') THEN trim(COALESCE(p_patch->>'department', '')) ELSE v_target.department END;

  IF EXISTS (SELECT 1 FROM public.qa_users WHERE lower(username) = v_username AND id <> p_user_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Username นี้มีผู้ใช้งานอื่นใช้แล้ว');
  END IF;

  v_role := COALESCE(p_patch->>'role', v_target.role);
  IF v_role NOT IN ('Admin', 'User', 'Viewer') THEN
    v_role := v_target.role;
  END IF;

  UPDATE public.qa_users
  SET
    name = v_name,
    username = v_username,
    department = v_dept,
    role = v_role,
    active = CASE WHEN (p_patch ? 'active') THEN (p_patch->>'active')::boolean ELSE active END,
    password_hash = CASE WHEN COALESCE(p_patch->>'passwordHash', '') <> '' THEN p_patch->>'passwordHash' ELSE password_hash END
  WHERE id = p_user_id;

  SELECT * INTO v_target FROM public.qa_users WHERE id = p_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'user', jsonb_build_object(
      'id', v_target.id,
      'username', v_target.username,
      'name', v_target.name,
      'role', v_target.role,
      'department', v_target.department,
      'active', v_target.active,
      'lastLogin', v_target.last_login
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.qa_delete_user(p_actor_id TEXT, p_user_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor public.qa_users%ROWTYPE;
BEGIN
  SELECT * INTO v_actor FROM public.qa_users WHERE id = p_actor_id AND active = true;
  IF NOT FOUND OR v_actor.role <> 'Admin' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'สิทธิ์ไม่เพียงพอ: เฉพาะ Admin เท่านั้น');
  END IF;

  IF p_user_id = v_actor.id THEN
    RETURN jsonb_build_object('ok', false, 'error', 'ไม่สามารถลบบัญชีตัวเองได้');
  END IF;

  DELETE FROM public.qa_users WHERE id = p_user_id;
  RETURN jsonb_build_object('ok', true);
END;
$$;

GRANT EXECUTE ON FUNCTION public.qa_login(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.qa_list_users(TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.qa_create_user(TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.qa_update_user(TEXT, TEXT, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.qa_delete_user(TEXT, TEXT) TO anon, authenticated;
