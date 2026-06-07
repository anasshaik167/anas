-- Leads
CREATE TABLE leads (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  business_name text NOT NULL,
  industry text,
  owner_name text,
  email text,
  phone text,
  website text,
  linkedin text,
  country text DEFAULT 'US',
  revenue_estimate numeric,
  employee_count integer,
  status text DEFAULT 'Lead',
  deal_size numeric DEFAULT 10000,
  notes text,
  audit jsonb,
  outreach_sent jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Campaigns
CREATE TABLE campaigns (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  subject text,
  niche text,
  total_leads integer DEFAULT 0,
  sent integer DEFAULT 0,
  opens integer DEFAULT 0,
  replies integer DEFAULT 0,
  meetings_booked integer DEFAULT 0,
  status text DEFAULT 'Draft',
  ab_test_version text,
  created_at timestamptz DEFAULT now()
);

-- Appointments
CREATE TABLE appointments (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id uuid REFERENCES leads(id),
  lead_name text,
  business_name text,
  date_time timestamptz,
  status text DEFAULT 'Scheduled',
  summary text,
  google_calendar_synced boolean DEFAULT false,
  cal_com_synced boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Transactions
CREATE TABLE transactions (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id uuid REFERENCES leads(id),
  business_name text,
  amount numeric NOT NULL,
  description text,
  method text,
  status text DEFAULT 'Pending',
  date date DEFAULT CURRENT_DATE,
  is_upfront_payment boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);

-- Tasks
CREATE TABLE tasks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  title text NOT NULL,
  phase text,
  completed boolean DEFAULT false,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- RLS policies (dev mode: public access)
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public access" ON leads FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public access" ON campaigns FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public access" ON appointments FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public access" ON transactions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Public access" ON tasks FOR ALL USING (true) WITH CHECK (true);
