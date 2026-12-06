-- =====================================================
-- SHOW CALL TIME, ADDRESS & "TO BOOK" PERFORMERS
-- =====================================================

ALTER TABLE public.shows
  ADD COLUMN IF NOT EXISTS call_time_offset_minutes INTEGER NOT NULL DEFAULT 15
    CHECK (call_time_offset_minutes >= 0),
  ADD COLUMN IF NOT EXISTS address TEXT;

CREATE TABLE IF NOT EXISTS public.show_to_book_performers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  show_id UUID NOT NULL REFERENCES public.shows(id) ON DELETE CASCADE,
  performer_id UUID NOT NULL REFERENCES public.performer_profiles(id) ON DELETE CASCADE,
  position INTEGER NOT NULL DEFAULT 0,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (show_id, performer_id)
);

CREATE INDEX IF NOT EXISTS idx_show_to_book_show_id
  ON public.show_to_book_performers(show_id, position);

ALTER TABLE public.show_to_book_performers ENABLE ROW LEVEL SECURITY;
GRANT ALL ON public.show_to_book_performers TO authenticated;

DROP POLICY IF EXISTS "Show collaborators can view to-book performers" ON public.show_to_book_performers;
CREATE POLICY "Show collaborators can view to-book performers" ON public.show_to_book_performers
  FOR SELECT USING (
    public.get_user_show_role(auth.uid(), show_id) IS NOT NULL
  );

DROP POLICY IF EXISTS "Show editors can insert to-book performers" ON public.show_to_book_performers;
CREATE POLICY "Show editors can insert to-book performers" ON public.show_to_book_performers
  FOR INSERT WITH CHECK (
    public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin', 'editor')
  );

DROP POLICY IF EXISTS "Show editors can update to-book performers" ON public.show_to_book_performers;
CREATE POLICY "Show editors can update to-book performers" ON public.show_to_book_performers
  FOR UPDATE USING (
    public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin', 'editor')
  );

DROP POLICY IF EXISTS "Show editors can delete to-book performers" ON public.show_to_book_performers;
CREATE POLICY "Show editors can delete to-book performers" ON public.show_to_book_performers
  FOR DELETE USING (
    public.get_user_show_role(auth.uid(), show_id) IN ('owner', 'admin', 'editor')
  );
