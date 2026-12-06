import React, { useMemo, useState } from 'react';
import { Offcanvas, Form, ButtonGroup, Button, Table, Badge } from 'react-bootstrap';
import { FaSort, FaSortUp, FaSortDown, FaExclamationTriangle, FaEdit, FaTrash } from 'react-icons/fa';
import type { PerformerProfile } from '~/services/performer-service';
import {
  type StatsBookingRow,
  computePerformerStatsMap,
} from '../utils/performer-stats';

export interface PerformerStatsDrawerProps {
  show: boolean;
  onHide: () => void;
  performers: PerformerProfile[];
  bookingHistory: StatsBookingRow[];
  currentShowId: string;
  currentShowTitle: string;
  canEditPerformers?: boolean;
  onEditPerformer?: (performer: PerformerProfile) => void;
  onDeletePerformer?: (performer: PerformerProfile) => void;
}

type SortKey = 'stageName' | 'bookedCount' | 'confirmedCount' | 'dropCount' | 'lastBookedDate';
type SortDir = 'asc' | 'desc';

export function PerformerStatsDrawer({
  show,
  onHide,
  performers,
  bookingHistory,
  currentShowId,
  currentShowTitle,
  canEditPerformers = false,
  onEditPerformer,
  onDeletePerformer,
}: PerformerStatsDrawerProps) {
  const [scope, setScope] = useState<'all' | 'show'>('all');
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('bookedCount');
  const [sortDir, setSortDir] = useState<SortDir>('desc');

  const statsMap = useMemo(
    () => computePerformerStatsMap(bookingHistory, scope === 'show' ? currentShowId : undefined),
    [bookingHistory, scope, currentShowId]
  );

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();

    return performers
      .map((p) => {
        const stats = statsMap.get(p.id);
        return {
          id: p.id,
          performer: p,
          stageName: p.stageName || 'Unnamed Performer',
          bookedCount: stats?.bookedCount ?? 0,
          confirmedCount: stats?.confirmedCount ?? 0,
          dropCount: stats?.dropCount ?? 0,
          lastBookedDate: stats?.lastBookedDate ?? null,
        };
      })
      .filter((row) => !query || row.stageName.toLowerCase().includes(query))
      .sort((a, b) => {
        let cmp = 0;
        if (sortKey === 'stageName') {
          cmp = a.stageName.localeCompare(b.stageName);
        } else if (sortKey === 'lastBookedDate') {
          const tA = a.lastBookedDate ? new Date(a.lastBookedDate).getTime() : 0;
          const tB = b.lastBookedDate ? new Date(b.lastBookedDate).getTime() : 0;
          cmp = tA - tB;
        } else {
          cmp = a[sortKey] - b[sortKey];
        }
        if (cmp === 0) {
          cmp = a.stageName.localeCompare(b.stageName);
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [performers, statsMap, search, sortKey, sortDir]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'stageName' ? 'asc' : 'desc');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) return <FaSort className="ms-1 text-muted" aria-hidden="true" />;
    return sortDir === 'asc' ? (
      <FaSortUp className="ms-1" aria-hidden="true" />
    ) : (
      <FaSortDown className="ms-1" aria-hidden="true" />
    );
  };

  return (
    <Offcanvas show={show} onHide={onHide} placement="end" style={{ width: '540px', maxWidth: '95vw' }}>
      <Offcanvas.Header closeButton>
        <Offcanvas.Title>Roster &amp; Stats</Offcanvas.Title>
      </Offcanvas.Header>
      <Offcanvas.Body className="d-flex flex-column gap-3">
        <div className="d-flex justify-content-between align-items-center gap-2 flex-wrap">
          <ButtonGroup size="sm" aria-label="Stats scope">
            <Button
              variant={scope === 'all' ? 'primary' : 'outline-secondary'}
              onClick={() => setScope('all')}
            >
              All Org Shows
            </Button>
            <Button
              variant={scope === 'show' ? 'primary' : 'outline-secondary'}
              onClick={() => setScope('show')}
              title={`Filter stats to ${currentShowTitle}`}
            >
              This Show
            </Button>
          </ButtonGroup>

          <Form.Control
            type="search"
            size="sm"
            placeholder="Search performers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ maxWidth: '220px' }}
          />
        </div>

        <div className="table-responsive flex-grow-1">
          <Table size="sm" hover className="align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>
                  <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-dark fw-semibold" onClick={() => handleSort('stageName')}>
                    Stage Name
                    {renderSortIcon('stageName')}
                  </button>
                </th>
                <th className="text-end">
                  <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-dark fw-semibold" onClick={() => handleSort('bookedCount')}>
                    Booked
                    {renderSortIcon('bookedCount')}
                  </button>
                </th>
                <th className="text-end">
                  <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-dark fw-semibold" onClick={() => handleSort('confirmedCount')}>
                    Confirmed
                    {renderSortIcon('confirmedCount')}
                  </button>
                </th>
                <th className="text-end">
                  <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-dark fw-semibold" onClick={() => handleSort('dropCount')}>
                    Dropped
                    {renderSortIcon('dropCount')}
                  </button>
                </th>
                <th className="text-end">
                  <button type="button" className="btn btn-link btn-sm p-0 text-decoration-none text-dark fw-semibold" onClick={() => handleSort('lastBookedDate')}>
                    Last Booked
                    {renderSortIcon('lastBookedDate')}
                  </button>
                </th>
                {canEditPerformers && <th className="text-end">Actions</th>}
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={canEditPerformers ? 6 : 5} className="text-center text-muted py-4">
                    No matching performers found.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td className="fw-medium">{row.stageName}</td>
                    <td className="text-end">{row.bookedCount}</td>
                    <td className="text-end">{row.confirmedCount}</td>
                    <td className="text-end">
                      {row.dropCount > 0 ? (
                        <Badge bg="danger" className="d-inline-flex align-items-center gap-1">
                          <FaExclamationTriangle aria-hidden="true" />
                          {row.dropCount}
                        </Badge>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                    <td className="text-end text-muted small">
                      {row.lastBookedDate ? new Date(row.lastBookedDate).toLocaleDateString() : '—'}
                    </td>
                    {canEditPerformers && (
                      <td className="text-end text-nowrap">
                        {row.performer.userId === null && (
                          <div className="d-inline-flex gap-1">
                            {onEditPerformer && (
                              <Button
                                size="sm"
                                variant="outline-secondary"
                                aria-label={`Edit ${row.stageName}`}
                                title={`Edit ${row.stageName}`}
                                onClick={() => onEditPerformer(row.performer)}
                              >
                                <FaEdit aria-hidden="true" />
                              </Button>
                            )}
                            {onDeletePerformer && (
                              <Button
                                size="sm"
                                variant="outline-danger"
                                aria-label={`Delete ${row.stageName}`}
                                title={`Delete ${row.stageName}`}
                                onClick={() => onDeletePerformer(row.performer)}
                              >
                                <FaTrash aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                        )}
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </div>
      </Offcanvas.Body>
    </Offcanvas>
  );
}
