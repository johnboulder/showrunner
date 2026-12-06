-- Show settings: default performer time & group chat message template
ALTER TABLE public.shows
  ADD COLUMN IF NOT EXISTS default_performer_time TEXT DEFAULT '10m',
  ADD COLUMN IF NOT EXISTS message_template TEXT;

-- Show archival (matches organizations table convention)
ALTER TABLE public.shows
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS archived_by UUID REFERENCES auth.users(id);

CREATE INDEX IF NOT EXISTS idx_shows_org_archived
  ON public.shows (org_id, is_archived);

-- Ticket link per show date
ALTER TABLE public.show_instances
  ADD COLUMN IF NOT EXISTS ticket_url TEXT;
