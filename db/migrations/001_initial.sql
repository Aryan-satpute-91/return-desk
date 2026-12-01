CREATE TABLE IF NOT EXISTS return_requests (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  reference TEXT NOT NULL UNIQUE DEFAULT '',
  customer_name TEXT NOT NULL CHECK (length(btrim(customer_name)) BETWEEN 1 AND 120),
  customer_email TEXT NOT NULL CHECK (length(customer_email) <= 254),
  customer_phone TEXT CHECK (customer_phone IS NULL OR length(customer_phone) <= 40),
  order_number TEXT NOT NULL CHECK (length(btrim(order_number)) BETWEEN 1 AND 80),
  item_name TEXT NOT NULL CHECK (length(btrim(item_name)) BETWEEN 1 AND 160),
  quantity INTEGER NOT NULL CHECK (quantity > 0 AND quantity <= 10000),
  reason TEXT NOT NULL CHECK (reason IN ('Damaged', 'Wrong Item', 'Size Issue', 'Not As Described', 'Changed Mind')),
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Review', 'Approved', 'Rejected', 'Completed')),
  resolution TEXT CHECK (resolution IS NULL OR resolution IN ('Refund', 'Replacement', 'Store Credit')),
  refund_amount NUMERIC(10, 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  removed_at TIMESTAMPTZ,
  CONSTRAINT return_requests_resolution_rule CHECK (
    (status IN ('Approved', 'Completed') AND resolution IS NOT NULL AND (
      (resolution = 'Refund' AND refund_amount > 0) OR
      (resolution IN ('Replacement', 'Store Credit') AND refund_amount IS NULL)
    )) OR
    (status NOT IN ('Approved', 'Completed') AND resolution IS NULL AND refund_amount IS NULL)
  )
);

CREATE OR REPLACE FUNCTION return_requests_set_reference()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.reference = '' THEN
    NEW.reference := 'RD-' || to_char(CURRENT_TIMESTAMP AT TIME ZONE 'UTC', 'YYYY') || '-' || lpad(NEW.id::text, 6, '0');
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS return_requests_reference_before_insert ON return_requests;
CREATE TRIGGER return_requests_reference_before_insert
BEFORE INSERT ON return_requests
FOR EACH ROW EXECUTE FUNCTION return_requests_set_reference();

CREATE OR REPLACE FUNCTION return_requests_touch_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS return_requests_updated_at_before_update ON return_requests;
CREATE TRIGGER return_requests_updated_at_before_update
BEFORE UPDATE ON return_requests
FOR EACH ROW EXECUTE FUNCTION return_requests_touch_updated_at();

CREATE UNIQUE INDEX IF NOT EXISTS return_requests_one_live_order_item_idx
  ON return_requests (lower(order_number), lower(item_name))
  WHERE status NOT IN ('Rejected', 'Completed');
CREATE INDEX IF NOT EXISTS return_requests_status_created_idx ON return_requests (status, created_at DESC);
CREATE INDEX IF NOT EXISTS return_requests_reason_idx ON return_requests (reason);
CREATE INDEX IF NOT EXISTS return_requests_reference_idx ON return_requests (reference);
CREATE INDEX IF NOT EXISTS return_requests_order_idx ON return_requests (order_number);
CREATE INDEX IF NOT EXISTS return_requests_customer_email_idx ON return_requests (lower(customer_email));

CREATE TABLE IF NOT EXISTS request_notes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  request_id BIGINT NOT NULL REFERENCES return_requests(id) ON DELETE RESTRICT,
  author TEXT NOT NULL DEFAULT 'Support team',
  body TEXT NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS request_notes_request_created_idx ON request_notes (request_id, created_at, id);

CREATE OR REPLACE FUNCTION request_notes_are_append_only()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Request notes cannot be edited or deleted' USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS request_notes_append_only ON request_notes;
CREATE TRIGGER request_notes_append_only
BEFORE UPDATE OR DELETE ON request_notes
FOR EACH ROW EXECUTE FUNCTION request_notes_are_append_only();
