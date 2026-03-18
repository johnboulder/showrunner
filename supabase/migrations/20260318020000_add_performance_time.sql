-- Add performance_time column to show_instance_performers
-- Stores performer time as a string (e.g., '8m', '1h') matching display format
-- Feature: 005-performer-timing-cleanup

ALTER TABLE public.show_instance_performers
  ADD COLUMN IF NOT EXISTS performance_time TEXT DEFAULT '8m';
