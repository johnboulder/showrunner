-- =====================================================
-- ADD POSITION COLUMN TO SHOW INSTANCE PERFORMERS
-- =====================================================
-- This migration adds explicit ordering support for performers in lineups
-- Created: 2026-02-22
-- Dependencies: 20251226000000_show_instance_performers.sql
--
-- Enables drag-and-drop reordering of performers in show instances

-- =====================================================
-- STEP 1: Add position column
-- =====================================================

ALTER TABLE public.show_instance_performers
ADD COLUMN IF NOT EXISTS position INTEGER;

-- =====================================================
-- STEP 2: Backfill position based on created_at order
-- =====================================================

-- For each show instance, assign position values based on creation order
WITH numbered AS (
  SELECT
    id,
    ROW_NUMBER() OVER (PARTITION BY show_instance_id ORDER BY created_at ASC) - 1 AS pos
  FROM public.show_instance_performers
)
UPDATE public.show_instance_performers
SET position = numbered.pos
FROM numbered
WHERE public.show_instance_performers.id = numbered.id;

-- =====================================================
-- STEP 3: Make position NOT NULL and add default
-- =====================================================

-- Set default for new records (will be overridden by application logic)
ALTER TABLE public.show_instance_performers
ALTER COLUMN position SET DEFAULT 0;

-- Make position required after backfill
ALTER TABLE public.show_instance_performers
ALTER COLUMN position SET NOT NULL;

-- =====================================================
-- STEP 4: Add index for ordering queries
-- =====================================================

CREATE INDEX IF NOT EXISTS idx_show_instance_performers_position
ON public.show_instance_performers(show_instance_id, position);

-- =====================================================
-- STEP 5: Add function to auto-compact positions
-- =====================================================

-- When a performer is deleted, this function compacts the remaining positions
-- so there are no gaps (0, 1, 2, 3... without missing numbers)
CREATE OR REPLACE FUNCTION public.compact_performer_positions()
RETURNS TRIGGER AS $$
BEGIN
  -- After delete, renumber all positions for this show instance
  WITH numbered AS (
    SELECT
      id,
      ROW_NUMBER() OVER (ORDER BY position ASC) - 1 AS new_position
    FROM public.show_instance_performers
    WHERE show_instance_id = OLD.show_instance_id
  )
  UPDATE public.show_instance_performers
  SET position = numbered.new_position
  FROM numbered
  WHERE public.show_instance_performers.id = numbered.id;

  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- STEP 6: Add trigger for position compaction
-- =====================================================

DROP TRIGGER IF EXISTS compact_positions_after_delete
ON public.show_instance_performers;

CREATE TRIGGER compact_positions_after_delete
AFTER DELETE ON public.show_instance_performers
FOR EACH ROW
EXECUTE FUNCTION public.compact_performer_positions();

-- =====================================================
-- NOTES
-- =====================================================

-- Usage in application:
-- 1. When loading performers: ORDER BY position ASC
-- 2. When reordering: Update position values for affected performers
-- 3. When adding new performer: Set position to max(position) + 1 or specific index
-- 4. Deletion is automatic via trigger (positions will be compacted)

-- Example reorder query:
-- UPDATE show_instance_performers SET position = 0 WHERE id = 'performer-id-1';
-- UPDATE show_instance_performers SET position = 1 WHERE id = 'performer-id-2';
-- UPDATE show_instance_performers SET position = 2 WHERE id = 'performer-id-3';
