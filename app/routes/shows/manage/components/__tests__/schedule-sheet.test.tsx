import React from 'react';
import { render, screen, fireEvent, within, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ScheduleSheet, type ScheduleSheetProps } from '../schedule-sheet';
import { getShowPermissions } from '~/services/shows-service';
import type { Show, ShowInstance, ShowInstancePerformer } from '~/services/shows-service';
import type { PerformerProfile } from '~/services/performer-service';

const show1: Show = {
  id: 'show-1',
  created_by: 'u1',
  org_id: 'org-1',
  title: '2026 Show Schedule',
  description: 'Monthly showcase',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const show2: Show = {
  id: 'show-2',
  created_by: 'u1',
  org_id: 'org-1',
  title: 'Late Night Open Mic',
  created_at: '2026-01-02T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
};

const instJan: ShowInstance = {
  id: 'inst-jan',
  show_id: 'show-1',
  created_by: 'u1',
  show_date: '2026-01-06T20:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const instFeb: ShowInstance = {
  id: 'inst-feb',
  show_id: 'show-1',
  created_by: 'u1',
  show_date: '2026-02-03T20:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const makeEntry = (
  id: string,
  instanceId: string,
  performerId: string,
  stageName: string,
  position: number,
  overrides: Partial<ShowInstancePerformer> = {}
): ShowInstancePerformer => ({
  id,
  show_instance_id: instanceId,
  performer_id: performerId,
  position,
  performance_role: null,
  booking_status: 'confirmed',
  payment_currency: 'USD',
  payment_status: 'unpaid',
  performance_time: '10m',
  invited_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  performer_profile: {
    id: performerId,
    user_id: '',
    stage_name: stageName,
    specialties: [],
  },
  ...overrides,
});

const makeCatalog = (names: Array<[string, string]>): PerformerProfile[] =>
  names.map(([id, stageName]) => ({
    id,
    userId: null,
    stageName,
    specialties: [],
    experienceLevel: 'beginner',
    currency: 'USD',
    availabilityStatus: 'available',
    location: {},
    socialLinks: {},
    createdAt: new Date('2026-01-01T00:00:00Z'),
    updatedAt: new Date('2026-01-01T00:00:00Z'),
  }));

const buildProps = (overrides: Partial<ScheduleSheetProps> = {}): ScheduleSheetProps => ({
  currentShow: show1,
  allShows: [show1, show2],
  instances: [instJan, instFeb],
  instancePerformers: {
    'inst-jan': [
      makeEntry('s1', 'inst-jan', 'p1', 'Claire Sundbye', 0, { booking_status: 'confirmed', performance_time: '10m' }),
      makeEntry('s2', 'inst-jan', 'p2', 'John McCombs', 1, { booking_status: 'confirmed', performance_time: '15m' }),
      makeEntry('s3', 'inst-jan', 'p3', 'Dane Arden', 2, { booking_status: 'pending', performance_time: '10m' }),
      makeEntry('s4', 'inst-jan', 'p4', 'Jarrell Scott Barnes', 3, { booking_status: 'dropped', performance_time: '15m' }),
      makeEntry('b1', 'inst-jan', 'p5', 'Luis Arrevalo', 4, { performance_role: 'backup', booking_status: 'pending', performance_time: '10m' }),
    ],
    'inst-feb': [
      makeEntry('s5', 'inst-feb', 'p1', 'Claire Sundbye', 0, { booking_status: 'confirmed', performance_time: '10m' }),
    ],
  },
  performersCatalog: makeCatalog([
    ['p1', 'Claire Sundbye'],
    ['p2', 'John McCombs'],
    ['p3', 'Dane Arden'],
    ['p4', 'Jarrell Scott Barnes'],
    ['p5', 'Luis Arrevalo'],
  ]),
  statsMap: new Map(),
  contactSummaries: {},
  saveState: 'saved',
  onSwitchShow: jest.fn(),
  onOpenCreateShow: jest.fn(),
  onOpenCreateInstance: jest.fn(),
  onDeleteInstance: jest.fn(),
  onOpenStatsDrawer: jest.fn(),
  onSelectSlotPerformer: jest.fn(),
  onSlotStatusChange: jest.fn(),
  onSlotTimeChange: jest.fn(),
  onRemoveSlot: jest.fn(),
  onReorderSlots: jest.fn(),
  onAddBackup: jest.fn(),
  onPromoteBackup: jest.fn(),
  onLogConfirmationContact: jest.fn(),
  ...overrides,
});

describe('ScheduleSheet', () => {
  it('aligns unequal-length show columns to maxVisibleSlots + 1 trailing row and excludes dropped/backups from active runtime totals (Review Focus #3)', () => {
    render(<ScheduleSheet {...buildProps()} />);

    // Jan has 4 non-backup rows (3 active + 1 dropped); Feb has 1 -> 5 slot rows (#1..#5) rendered
    const slotRows = screen.getAllByTestId(/^schedule-slot-row-/);
    expect(slotRows).toHaveLength(5);

    const summaryRow = screen.getByTestId('schedule-summary-row');
    const summaryCells = within(summaryRow).getAllByRole('cell');
    // index cell + Jan + Feb
    expect(summaryCells[1]).toHaveTextContent('3 active (1 drop) · 35m');
    expect(summaryCells[2]).toHaveTextContent('1 active · 10m');
  });

  it('toggles Show Dropped Inline off to hide dropped rows while preserving drop count in summary', async () => {
    const user = userEvent.setup();
    render(<ScheduleSheet {...buildProps()} />);

    expect(screen.getByText('Jarrell Scott Barnes')).toBeInTheDocument();

    await user.click(screen.getByLabelText(/Show Dropped Inline/i));

    expect(screen.queryByText('Jarrell Scott Barnes')).not.toBeInTheDocument();
    // Now maxVisibleSlots is 3 + 1 trailing row = 4 slot rows
    expect(screen.getAllByTestId(/^schedule-slot-row-/)).toHaveLength(4);
    const summaryRow = screen.getByTestId('schedule-summary-row');
    expect(within(summaryRow).getAllByRole('cell')[1]).toHaveTextContent('3 active (1 drop) · 35m');
  });

  it('reorders slots via drag-and-drop within the same show column and moves across columns', () => {
    const onReorderSlots = jest.fn();
    const onMoveSlotBetweenInstances = jest.fn();
    render(<ScheduleSheet {...buildProps({ onReorderSlots, onMoveSlotBetweenInstances })} />);

    const janRow0 = within(screen.getByTestId('schedule-slot-row-0')).getAllByTestId('lineup-slot-cell-0')[0];
    const janRow2 = within(screen.getByTestId('schedule-slot-row-2')).getAllByTestId('lineup-slot-cell-2')[0];
    const janEmptyRow4 = within(screen.getByTestId('schedule-slot-row-4')).getAllByTestId('lineup-slot-cell-4')[0];
    const febRow0 = within(screen.getByTestId('schedule-slot-row-0')).getAllByTestId('lineup-slot-cell-0')[1];

    const dataTransfer = {
      effectAllowed: 'move',
      dropEffect: 'move',
      setData: jest.fn(),
      getData: jest.fn(),
    };

    // Drag across columns (Jan row 0 -> Feb row 0)
    fireEvent.dragStart(janRow0, { dataTransfer });
    fireEvent.dragOver(febRow0, { dataTransfer });
    fireEvent.drop(febRow0, { dataTransfer });
    expect(onMoveSlotBetweenInstances).toHaveBeenCalledWith('inst-jan', 's1', 'inst-feb', 0);
    expect(onReorderSlots).not.toHaveBeenCalled();

    // Drag within Jan (index 0 -> index 2)
    fireEvent.dragStart(janRow0, { dataTransfer });
    fireEvent.dragOver(janRow2, { dataTransfer });
    fireEvent.drop(janRow2, { dataTransfer });
    expect(onReorderSlots).toHaveBeenCalledWith('inst-jan', ['s2', 's3', 's1', 's4']);

    // Drag within Jan (index 0 -> empty trailing row 4) moves to end
    onReorderSlots.mockClear();
    fireEvent.dragStart(janRow0, { dataTransfer });
    fireEvent.dragOver(janEmptyRow4, { dataTransfer });
    fireEvent.drop(janEmptyRow4, { dataTransfer });
    expect(onReorderSlots).toHaveBeenCalledWith('inst-jan', ['s2', 's3', 's4', 's1']);
  });

  it('renders collapsible Backups section with promote and remove actions', async () => {
    const user = userEvent.setup();
    const onPromoteBackup = jest.fn();
    const onRemoveSlot = jest.fn();

    render(<ScheduleSheet {...buildProps({ onPromoteBackup, onRemoveSlot })} />);

    expect(screen.getByText('Luis Arrevalo')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Promote Luis Arrevalo to lineup/i }));
    expect(onPromoteBackup).toHaveBeenCalledWith('inst-jan', 'b1');

    await user.click(screen.getByRole('button', { name: /Remove backup Luis Arrevalo/i }));
    expect(onRemoveSlot).toHaveBeenCalledWith('inst-jan', 'b1');
  });

  it('triggers toolbar actions for Show Switcher, + New Show, + Add Show Date, and Roster & Stats', async () => {
    const user = userEvent.setup();
    const onSwitchShow = jest.fn();
    const onOpenCreateShow = jest.fn();
    const onOpenCreateInstance = jest.fn();
    const onOpenStatsDrawer = jest.fn();

    render(
      <ScheduleSheet
        {...buildProps({
          onSwitchShow,
          onOpenCreateShow,
          onOpenCreateInstance,
          onOpenStatsDrawer,
        })}
      />
    );

    await user.selectOptions(screen.getByLabelText(/Select show/i), 'show-2');
    expect(onSwitchShow).toHaveBeenCalledWith('show-2');

    await user.click(screen.getByRole('button', { name: /New Show/i }));
    expect(onOpenCreateShow).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Add Show Date/i }));
    expect(onOpenCreateInstance).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Roster & Stats/i }));
    expect(onOpenStatsDrawer).toHaveBeenCalledTimes(1);
  });

  it('renders empty state when there are no show dates and toggles backups collapse and save state badges', async () => {
    const user = userEvent.setup();
    const onOpenCreateInstance = jest.fn();

    const { rerender } = render(
      <ScheduleSheet {...buildProps({ instances: [], saveState: 'saving', onOpenCreateInstance })} />
    );

    expect(screen.getByText(/No show dates scheduled yet/i)).toBeInTheDocument();
    expect(screen.getByText(/Saving/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add First Show Date/i }));
    expect(onOpenCreateInstance).toHaveBeenCalledTimes(1);

    rerender(<ScheduleSheet {...buildProps({ saveState: 'error' })} />);
    expect(screen.getByText(/Save failed/i)).toBeInTheDocument();

    // Collapse backups section
    await user.click(screen.getByRole('button', { name: /Collapse backups/i }));
    expect(screen.queryByTestId('schedule-backups-row')).not.toBeInTheDocument();
  });

  it('renders Archive Show and Settings buttons in toolbar and does not render Delete Show', async () => {
    const user = userEvent.setup();
    const onArchiveShow = jest.fn();
    const onOpenSettings = jest.fn();

    render(<ScheduleSheet {...buildProps({ onArchiveShow, onOpenSettings })} />);

    expect(screen.queryByRole('button', { name: /^Delete show$/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Archive show/i }));
    expect(onArchiveShow).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Show settings/i }));
    expect(onOpenSettings).toHaveBeenCalledTimes(1);
  });

  it('copies rendered group chat message and ticket links, and surfaces clipboard errors', async () => {
    const user = userEvent.setup();
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const onEditTicketLink = jest.fn();
    const onCopyError = jest.fn();
    const props = buildProps({ onEditTicketLink, onCopyError });
    props.currentShow = {
      ...props.currentShow,
      message_template: 'Hey! [Show] on [Date] - [TicketLink]',
    };
    props.instances = [
      { ...props.instances[0], ticket_url: 'https://tickets.example.com/jan' },
      { ...props.instances[1], ticket_url: null },
    ];

    render(<ScheduleSheet {...props} />);

    // Copy group chat message for first date
    const copyMsgButtons = screen.getAllByRole('button', { name: /Copy group chat message for/i });
    await user.click(copyMsgButtons[0]);
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('Hey! 2026 Show Schedule on')
    );
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('https://tickets.example.com/jan')
    );

    // Copy ticket link for first date
    await user.click(screen.getByRole('button', { name: /Copy ticket link for/i }));
    expect(writeText).toHaveBeenCalledWith('https://tickets.example.com/jan');

    // Edit ticket link for first date
    await user.click(screen.getByRole('button', { name: /Edit ticket link for/i }));
    expect(onEditTicketLink).toHaveBeenCalledWith(props.instances[0]);

    // Add ticket link for second date (no ticket_url)
    await user.click(screen.getByRole('button', { name: /Add ticket link for/i }));
    expect(onEditTicketLink).toHaveBeenCalledWith(props.instances[1]);

    // Clipboard error handling
    writeText.mockRejectedValueOnce(new Error('Clipboard denied'));
    await user.click(copyMsgButtons[1]);
    expect(onCopyError).toHaveBeenCalledWith('Failed to copy to clipboard.');
  });

  it('forwards multi-line paste from LineupSlotCell to onMultiLinePaste', async () => {
    const user = userEvent.setup();
    const onMultiLinePaste = jest.fn();
    render(<ScheduleSheet {...buildProps({ onMultiLinePaste })} />);

    const janRow0 = within(screen.getByTestId('schedule-slot-row-0')).getAllByTestId('lineup-slot-cell-0')[0];
    await user.click(within(janRow0).getByRole('button', { name: 'Claire Sundbye' }));
    fireEvent.paste(within(janRow0).getByRole('combobox'), {
      clipboardData: { getData: () => 'Alice\nBob' },
    });

    expect(onMultiLinePaste).toHaveBeenCalledWith('inst-jan', expect.objectContaining({ id: 's1' }), 0, ['Alice', 'Bob']);
  });

  it('enforces viewer permissions and hides restricted actions', () => {
    render(
      <ScheduleSheet
        {...buildProps({
          permissions: getShowPermissions('viewer'),
          onArchiveShow: jest.fn(),
          onOpenSettings: jest.fn(),
          onOpenShareModal: jest.fn(),
          onDuplicateInstance: jest.fn(),
          onCreateInlineInstance: jest.fn(),
        })}
      />
    );

    expect(screen.queryByRole('button', { name: /Archive show/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Show settings/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Share show/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add Show Date/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Duplicate show date/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('New show date')).not.toBeInTheDocument();
  });

  it('supports Share button, inline New Date typing and multi-line paste, Duplicate date, inline date edit, and copy booking message', async () => {
    const user = userEvent.setup();
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const onOpenShareModal = jest.fn();
    const onCreateInlineInstance = jest.fn().mockResolvedValue(undefined);
    const onDuplicateInstance = jest.fn();
    const onUpdateInstanceDate = jest.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <ScheduleSheet
        {...buildProps({
          onOpenShareModal,
          onCreateInlineInstance,
          onDuplicateInstance,
          onUpdateInstanceDate,
        })}
      />
    );

    await user.click(screen.getByRole('button', { name: /Share show/i }));
    expect(onOpenShareModal).toHaveBeenCalledTimes(1);

    // Invalid inline date shows error
    const newDateInput = screen.getByLabelText('New show date');
    await user.type(newDateInput, 'not-a-date{Enter}');
    expect(screen.getByText(/Invalid date/i)).toBeInTheDocument();
    expect(onCreateInlineInstance).not.toHaveBeenCalled();

    // Multi-line paste in New Date column
    fireEvent.paste(newDateInput, {
      clipboardData: { getData: () => '12/20/2026\nAlice\nBob' },
    });
    expect(onCreateInlineInstance).toHaveBeenCalledWith(expect.any(String), ['Alice', 'Bob']);

    // Duplicate date button
    const dupButtons = screen.getAllByRole('button', { name: /Duplicate show date/i });
    await user.click(dupButtons[0]);
    expect(onDuplicateInstance).toHaveBeenCalledWith('inst-jan');

    // Copy booking message from column header
    const copyBookingButtons = screen.getAllByRole('button', { name: /Copy booking message for/i });
    await user.click(copyBookingButtons[0]);
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('Hey! Are you interested in doing 2026 Show Schedule on')
    );

    // Inline date edit
    rerender(
      <ScheduleSheet
        {...buildProps({
          editingDateInstanceId: 'inst-jan',
          onUpdateInstanceDate,
          onCancelEditDate: jest.fn(),
        })}
      />
    );
    const editDateInput = screen.getByLabelText('Edit show date');
    await user.clear(editDateInput);
    await user.type(editDateInput, '12/25/2026{Enter}');
    expect(onUpdateInstanceDate).toHaveBeenCalledWith('inst-jan', expect.any(String));
  });

  it('copies group chat message with address & call time, allows viewer to copy booking message, and supports To Book drawer DnD', async () => {
    const user = userEvent.setup();
    const writeText = jest.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const onDropToBookPerformer = jest.fn();
    const toBookItem = {
      id: 'tb-1',
      show_id: 'show-1',
      performer_id: 'p3',
      position: 0,
      created_at: '2026-01-01T00:00:00Z',
      performer_profile: {
        id: 'p3',
        stage_name: 'Dane Arden',
        specialties: [],
      },
    };

    const { rerender } = render(
      <ScheduleSheet
        {...buildProps({
          currentShow: {
            ...show1,
            address: '123 Comedy Club',
            call_time_offset_minutes: 30,
          },
          toBookPerformers: [toBookItem],
          onDropToBookPerformer,
        })}
      />
    );

    // Group chat message includes address and call time
    const groupButtons = screen.getAllByRole('button', { name: /Copy group chat message for/i });
    await user.click(groupButtons[0]);
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Where: 123 Comedy Club'));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Call time is'));

    // Open To Book drawer and drag onto Feb column
    await user.click(screen.getByRole('button', { name: /To Book \(1\)/i }));
    const drawerCard = screen.getByTestId('to-book-card-tb-1');
    const febEmptyRow1 = within(screen.getByTestId('schedule-slot-row-1')).getAllByTestId('lineup-slot-cell-1')[1];

    const dataTransfer = {
      effectAllowed: 'move',
      dropEffect: 'move',
      setData: jest.fn(),
      getData: jest.fn(),
    };

    fireEvent.dragStart(drawerCard, { dataTransfer });
    fireEvent.dragOver(febEmptyRow1, { dataTransfer });
    fireEvent.drop(febEmptyRow1, { dataTransfer });
    expect(onDropToBookPerformer).toHaveBeenCalledWith(toBookItem, 'inst-feb', 1);

    // Viewer can still click per-date booking message copy button
    rerender(
      <ScheduleSheet
        {...buildProps({
          permissions: getShowPermissions('viewer'),
        })}
      />
    );
    writeText.mockClear();
    const viewerBookingButtons = screen.getAllByRole('button', { name: /Copy booking message for/i });
    expect(viewerBookingButtons[0]).toBeEnabled();
    await user.click(viewerBookingButtons[0]);
    expect(writeText).toHaveBeenCalledWith(
      expect.stringContaining('Hey! Are you interested in doing 2026 Show Schedule on')
    );
  });

  it('forwards onReorderToBookPerformers to ToBookDrawer while keeping date-drop intact', async () => {
    const user = userEvent.setup();
    const onReorderToBookPerformers = jest.fn();
    const onDropToBookPerformer = jest.fn();
    const tb1 = {
      id: 'tb-1',
      show_id: 'show-1',
      performer_id: 'p-1',
      position: 0,
      created_at: '2026-01-01T00:00:00Z',
      performer_profile: { id: 'p-1', stage_name: 'Alice', specialties: [] },
    };
    const tb2 = {
      id: 'tb-2',
      show_id: 'show-1',
      performer_id: 'p-2',
      position: 1,
      created_at: '2026-01-01T00:01:00Z',
      performer_profile: { id: 'p-2', stage_name: 'Bob', specialties: [] },
    };

    render(
      <ScheduleSheet
        {...buildProps({
          toBookPerformers: [tb1, tb2],
          onReorderToBookPerformers,
          onDropToBookPerformer,
        })}
      />
    );

    await user.click(screen.getByRole('button', { name: /To Book \(2\)/i }));

    const card0 = screen.getByTestId('to-book-card-tb-1');
    const card1 = screen.getByTestId('to-book-card-tb-2');
    card0.getBoundingClientRect = () => ({
      top: 0,
      height: 34,
      bottom: 34,
      left: 0,
      right: 200,
      width: 200,
      x: 0,
      y: 0,
      toJSON: () => {},
    });
    card1.getBoundingClientRect = () => ({
      top: 40,
      height: 34,
      bottom: 74,
      left: 0,
      right: 200,
      width: 200,
      x: 0,
      y: 40,
      toJSON: () => {},
    });

    const reorderDataTransfer = { effectAllowed: 'move', dropEffect: 'move', setData: jest.fn(), getData: jest.fn() };
    fireEvent.dragStart(card0, { dataTransfer: reorderDataTransfer });
    const dragOverEvt = new Event('dragover', { bubbles: true, cancelable: true });
    Object.defineProperty(dragOverEvt, 'clientY', { value: 65 });
    Object.defineProperty(dragOverEvt, 'dataTransfer', { value: reorderDataTransfer });
    fireEvent(card1, dragOverEvt);
    const dropEvt = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvt, 'clientY', { value: 65 });
    Object.defineProperty(dropEvt, 'dataTransfer', { value: reorderDataTransfer });
    fireEvent(card1, dropEvt);
    expect(onReorderToBookPerformers).toHaveBeenCalledWith(0, 1);

    const drawerCard = screen.getByTestId('to-book-card-tb-1');
    const febEmptyRow1 = within(screen.getByTestId('schedule-slot-row-1')).getAllByTestId('lineup-slot-cell-1')[1];
    const dataTransfer = { effectAllowed: 'move', dropEffect: 'move', setData: jest.fn(), getData: jest.fn() };
    fireEvent.dragStart(drawerCard, { dataTransfer });
    fireEvent.dragOver(febEmptyRow1, { dataTransfer });
    fireEvent.drop(febEmptyRow1, { dataTransfer });
    expect(onDropToBookPerformer).toHaveBeenCalledWith(tb1, 'inst-feb', 1);
  });

  describe('Copy Run Order button', () => {
    it('renders a Copy run order button for each show date column', () => {
      render(<ScheduleSheet {...buildProps()} />);

      const buttons = screen.getAllByRole('button', { name: /Copy run order for/i });
      expect(buttons).toHaveLength(2);
      expect(buttons[0]).toBeEnabled();
      expect(buttons[0]).toHaveAttribute('title', 'Copy run order');
      expect(buttons[1]).toBeEnabled();
      expect(buttons[1]).toHaveAttribute('title', 'Copy run order');
    });

    it('disables the button when a column has zero active performers (empty or only dropped/backups)', async () => {
      const user = userEvent.setup();
      const writeText = jest.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });

      render(
        <ScheduleSheet
          {...buildProps({
            instancePerformers: {
              'inst-jan': [],
              'inst-feb': [
                makeEntry('d1', 'inst-feb', 'p1', 'Dropped Act', 0, { booking_status: 'dropped' }),
                makeEntry('b1', 'inst-feb', 'p2', 'Backup Act', 1, { performance_role: 'backup' }),
              ],
            },
          })}
        />
      );

      const buttons = screen.getAllByRole('button', { name: /Copy run order for/i });
      expect(buttons).toHaveLength(2);
      for (const btn of buttons) {
        expect(btn).toBeDisabled();
        expect(btn).toHaveAttribute('title', 'No active performers to copy');
        await user.click(btn);
      }
      expect(writeText).not.toHaveBeenCalled();
    });

    it('copies active performers in position order, excluding dropped/backups, with default_performer_time and 10m fallbacks', async () => {
      const user = userEvent.setup();
      const writeText = jest.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });

      const propsWithUnsetTimes = buildProps({
        currentShow: { ...show1, default_performer_time: '7m' },
        instancePerformers: {
          'inst-jan': [
            makeEntry('s3', 'inst-jan', 'p3', 'Dane Arden', 2, { booking_status: 'pending', performance_time: undefined }),
            makeEntry('s1', 'inst-jan', 'p1', 'Claire Sundbye', 0, { booking_status: 'confirmed', performance_time: '12m' }),
            makeEntry('s4', 'inst-jan', 'p4', 'Jarrell Scott Barnes', 3, { booking_status: 'dropped', performance_time: '15m' }),
            makeEntry('b1', 'inst-jan', 'p5', 'Luis Arrevalo', 4, { performance_role: 'backup', booking_status: 'pending', performance_time: '10m' }),
            makeEntry('s2', 'inst-jan', 'p2', 'John McCombs', 1, { booking_status: 'confirmed', performance_time: '' }),
          ],
          'inst-feb': [
            makeEntry('s5', 'inst-feb', 'p1', 'Claire Sundbye', 0, { booking_status: 'confirmed', performance_time: undefined }),
          ],
        },
      });

      const { rerender } = render(<ScheduleSheet {...propsWithUnsetTimes} />);

      const buttons = screen.getAllByRole('button', { name: /Copy run order for/i });
      await user.click(buttons[0]);
      expect(writeText).toHaveBeenCalledWith(
        'Claire Sundbye - 12m\nJohn McCombs - 7m\nDane Arden - 7m'
      );

      // When currentShow.default_performer_time is unset, falls back to DEFAULT_PERFORMANCE_TIME ('10m')
      writeText.mockClear();
      rerender(
        <ScheduleSheet
          {...buildProps({
            currentShow: { ...show1, default_performer_time: undefined },
            instancePerformers: {
              'inst-jan': propsWithUnsetTimes.instancePerformers['inst-jan'],
              'inst-feb': [
                makeEntry('s5', 'inst-feb', 'p1', 'Claire Sundbye', 0, { booking_status: 'confirmed', performance_time: undefined }),
              ],
            },
          })}
        />
      );
      const febButton = screen.getAllByRole('button', { name: /Copy run order for/i })[1];
      await user.click(febButton);
      expect(writeText).toHaveBeenCalledWith('Claire Sundbye - 10m');
    });

    it('shows Copied confirmation with FaCheck scoped to clicked column and clears after 2000ms', async () => {
      jest.useFakeTimers();
      try {
        const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
        const writeText = jest.fn().mockResolvedValue(undefined);
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText },
          configurable: true,
        });

        render(<ScheduleSheet {...buildProps()} />);

        const buttons = screen.getAllByRole('button', { name: /Copy run order for/i });
        await user.click(buttons[0]);

        await waitFor(() => {
          expect(buttons[0]).toHaveAttribute('title', 'Copied');
        });
        expect(buttons[0].querySelector('svg')).toHaveClass('text-success');
        expect(buttons[1]).toHaveAttribute('title', 'Copy run order');
        expect(buttons[1].querySelector('svg')).not.toHaveClass('text-success');

        act(() => {
          jest.advanceTimersByTime(2000);
        });

        expect(buttons[0]).toHaveAttribute('title', 'Copy run order');
        expect(buttons[0].querySelector('svg')).not.toHaveClass('text-success');
      } finally {
        jest.useRealTimers();
      }
    });

    it('calls onCopyError when clipboard writeText rejects or clipboard is unavailable without setting copied state', async () => {
      const user = userEvent.setup();
      const onCopyError = jest.fn();
      const writeText = jest.fn().mockRejectedValue(new Error('Permission denied'));
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText },
        configurable: true,
      });

      const { rerender } = render(<ScheduleSheet {...buildProps({ onCopyError })} />);

      const janButton = screen.getAllByRole('button', { name: /Copy run order for/i })[0];
      await user.click(janButton);

      expect(onCopyError).toHaveBeenCalledWith('Failed to copy to clipboard.');
      expect(janButton).toHaveAttribute('title', 'Copy run order');
      expect(janButton.querySelector('svg')).not.toHaveClass('text-success');

      // Unavailable clipboard
      onCopyError.mockClear();
      Object.defineProperty(navigator, 'clipboard', {
        value: undefined,
        configurable: true,
      });
      rerender(<ScheduleSheet {...buildProps({ onCopyError })} />);

      const janButtonAfter = screen.getAllByRole('button', { name: /Copy run order for/i })[0];
      await user.click(janButtonAfter);

      expect(onCopyError).toHaveBeenCalledWith('Clipboard is not available in this browser.');
      expect(janButtonAfter).toHaveAttribute('title', 'Copy run order');
      expect(janButtonAfter.querySelector('svg')).not.toHaveClass('text-success');
    });
  });
});
