import React, { useState, useMemo, useRef, useEffect, useLayoutEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { FaPlus, FaExclamationTriangle } from 'react-icons/fa';
import type { PerformerProfile } from '~/services/performer-service';
import type { PerformerStats } from '../utils/performer-stats';

export type PerformerTypeaheadSelection =
  | { type: 'existing'; performer: PerformerProfile }
  | { type: 'new'; stageName: string };

export interface PerformerTypeaheadProps {
  performers: PerformerProfile[];
  statsMap: Map<string, PerformerStats>;
  activePerformerIdsOnDate: Set<string>;
  initialValue?: string;
  placeholder?: string;
  autoFocus?: boolean;
  onSelect: (selection: PerformerTypeaheadSelection) => void;
  onCancel?: () => void;
  onMultiLinePaste?: (lines: string[]) => void;
  openOnFocus?: boolean;
}

type TypeaheadItem =
  | { kind: 'existing'; performer: PerformerProfile; disabled: boolean }
  | { kind: 'new'; stageName: string; disabled: false };

const MAX_SUGGESTIONS = 8;

function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString();
}

export function PerformerTypeahead({
  performers,
  statsMap,
  activePerformerIdsOnDate,
  initialValue = '',
  placeholder = 'Type performer name...',
  autoFocus = true,
  onSelect,
  onCancel,
  onMultiLinePaste,
  openOnFocus = false,
}: PerformerTypeaheadProps) {
  const [query, setQuery] = useState(initialValue);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const [isMenuOpen, setIsMenuOpen] = useState(!openOnFocus);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (autoFocus && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [autoFocus]);

  const normalizedQuery = query.trim().toLowerCase();

  const items: TypeaheadItem[] = useMemo(() => {
    const matched = performers
      .filter((p) => {
        const name = (p.stageName ?? '').trim().toLowerCase();
        if (!name) return false;
        if (!normalizedQuery) return true;
        return name.includes(normalizedQuery);
      })
      .sort((a, b) => {
        const nameA = (a.stageName ?? '').trim().toLowerCase();
        const nameB = (b.stageName ?? '').trim().toLowerCase();

        if (normalizedQuery) {
          const prefixA = nameA.startsWith(normalizedQuery) ? 0 : 1;
          const prefixB = nameB.startsWith(normalizedQuery) ? 0 : 1;
          if (prefixA !== prefixB) return prefixA - prefixB;
        }

        const bookedA = statsMap.get(a.id)?.bookedCount ?? 0;
        const bookedB = statsMap.get(b.id)?.bookedCount ?? 0;
        if (bookedA !== bookedB) return bookedB - bookedA;

        return nameA.localeCompare(nameB);
      });

    const hasExactMatch =
      normalizedQuery.length > 0 &&
      performers.some((p) => (p.stageName ?? '').trim().toLowerCase() === normalizedQuery);

    const visibleExisting: TypeaheadItem[] = matched.slice(0, MAX_SUGGESTIONS).map((performer) => ({
      kind: 'existing',
      performer,
      disabled: activePerformerIdsOnDate.has(performer.id),
    }));

    if (normalizedQuery.length > 0 && !hasExactMatch) {
      visibleExisting.push({
        kind: 'new',
        stageName: query.trim(),
        disabled: false,
      });
    }

    return visibleExisting;
  }, [performers, statsMap, activePerformerIdsOnDate, normalizedQuery, query]);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [normalizedQuery, items.length]);

  const showMenu = items.length > 0 && (!openOnFocus || isMenuOpen);

  useLayoutEffect(() => {
    if (!showMenu) {
      setMenuStyle(null);
      return;
    }

    const updatePosition = () => {
      const el = inputRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const estimatedMenuHeight = Math.min(items.length * 34 + 12, 290);
      const spaceBelow = window.innerHeight - rect.bottom;
      const openAbove = spaceBelow < estimatedMenuHeight && rect.top > spaceBelow;

      setMenuStyle({
        position: 'fixed',
        left: Math.max(8, Math.min(rect.left, window.innerWidth - 280)),
        width: Math.max(rect.width, 260),
        maxWidth: 340,
        zIndex: 1060,
        ...(openAbove
          ? { bottom: window.innerHeight - rect.top + 2 }
          : { top: rect.bottom + 2 }),
      });
    };

    updatePosition();
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [showMenu, items.length]);

  const commitItem = (item: TypeaheadItem | undefined) => {
    if (!item || item.disabled) return;
    if (item.kind === 'existing') {
      onSelect({ type: 'existing', performer: item.performer });
    } else {
      onSelect({ type: 'new', stageName: item.stageName });
    }
    if (openOnFocus) {
      setQuery('');
      setIsMenuOpen(false);
      inputRef.current?.blur();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    if (!onMultiLinePaste) return;
    const text = e.clipboardData.getData('text/plain');
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    if (lines.length > 1) {
      e.preventDefault();
      onMultiLinePaste(lines);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (items.length > 0) {
        setHighlightedIndex((prev) => (prev + 1) % items.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (items.length > 0) {
        setHighlightedIndex((prev) => (prev - 1 + items.length) % items.length);
      }
    } else if (e.key === 'Enter') {
      e.preventDefault();
      commitItem(items[highlightedIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (openOnFocus) {
        setIsMenuOpen(false);
        inputRef.current?.blur();
      }
      onCancel?.();
    }
  };

  return (
    <div className="performer-typeahead position-relative w-100">
      <input
        ref={inputRef}
        type="text"
        role="combobox"
        aria-controls={listboxId}
        aria-expanded={showMenu}
        aria-autocomplete="list"
        className="performer-typeahead-input form-control form-control-sm"
        value={query}
        placeholder={placeholder}
        onFocus={() => {
          if (openOnFocus) {
            setIsMenuOpen(true);
          }
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          if (openOnFocus) {
            setIsMenuOpen(true);
          }
        }}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        onBlur={() => {
          if (openOnFocus) {
            setIsMenuOpen(false);
          }
          onCancel?.();
        }}
      />
      {showMenu &&
        (() => {
          const menu = (
            <div
              id={listboxId}
              role="listbox"
              className="performer-typeahead-menu"
              style={menuStyle ?? undefined}
            >
              {items.map((item, idx) => {
                const isHighlighted = idx === highlightedIndex;
                if (item.kind === 'existing') {
                  const stats = statsMap.get(item.performer.id);
                  const bookedCount = stats?.bookedCount ?? 0;
                  const dropCount = stats?.dropCount ?? 0;
                  const lastDate = stats?.lastBookedDate ? formatShortDate(stats.lastBookedDate) : null;
                  const hasHistory = bookedCount > 0 || dropCount > 0;

                  return (
                    <div
                      key={item.performer.id}
                      role="option"
                      aria-selected={isHighlighted}
                      aria-disabled={item.disabled ? 'true' : undefined}
                      className={`performer-typeahead-option${isHighlighted ? ' is-highlighted' : ''}${
                        item.disabled ? ' is-disabled' : ''
                      }`}
                      onMouseEnter={() => setHighlightedIndex(idx)}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        commitItem(item);
                      }}
                    >
                      <span className="performer-typeahead-name">
                        {item.performer.stageName}
                      </span>
                      <span className="performer-typeahead-meta">
                        {item.disabled ? (
                          <span className="text-muted">Already on this date</span>
                        ) : hasHistory ? (
                          <>
                            <span>Booked {bookedCount}× · </span>
                            <span className={dropCount > 0 ? 'text-danger fw-semibold' : undefined}>
                              {dropCount > 0 && <FaExclamationTriangle className="me-1" aria-hidden="true" />}
                              {dropCount} drops
                            </span>
                            {lastDate && <span> · Last: {lastDate}</span>}
                          </>
                        ) : (
                          <span>No bookings yet</span>
                        )}
                      </span>
                    </div>
                  );
                }

                return (
                  <div
                    key={`new-${item.stageName}`}
                    role="option"
                    aria-selected={isHighlighted}
                    className={`performer-typeahead-option performer-typeahead-add${
                      isHighlighted ? ' is-highlighted' : ''
                    }`}
                    onMouseEnter={() => setHighlightedIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      commitItem(item);
                    }}
                  >
                    <span className="d-inline-flex align-items-center gap-1">
                      <FaPlus aria-hidden="true" />
                      <span>Add &quot;{item.stageName}&quot;</span>
                    </span>
                    <span className="performer-typeahead-meta">Enter</span>
                  </div>
                );
              })}
            </div>
          );

          return typeof document !== 'undefined' ? createPortal(menu, document.body) : menu;
        })()}
    </div>
  );
}
