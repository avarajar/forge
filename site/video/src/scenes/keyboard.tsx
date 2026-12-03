import { useCurrentFrame, useVideoConfig } from 'remotion';
import {
  AppFrame,
  BOARD_X,
  CommandPalette,
  DetailHeader,
  KeyPress,
  Lane,
  LaneCard,
  ListHead,
  SAMPLE_ROWS,
  SAMPLE_TABS,
  StateDot,
  TaskRow,
  Terminal,
  Stage,
  at,
  blink,
  loopFade,
  popInOut,
  press,
  tween,
  typed,
  type PaletteItem,
  type SessionTab,
  type TermLine,
} from '../kit';
import type { Step } from './types';

// no mouse: J/K through the lane, Enter opens, ⌘K jumps anywhere, Esc comes back
export const durationInFrames = 330;

// beats, in frames
const T = {
  j1: 30,
  j2: 60,
  k: 90,
  open: 128,
  palette: 184,
  type: 202,
  jump: 240,
  esc: 284,
};

export const steps: Step[] = [
  { label: 'J/K to move', startFrame: 0 },
  { label: 'Enter to open', startFrame: 118 },
  { label: '⌘K for everything', startFrame: 176 },
  { label: 'Esc to go back', startFrame: 274 },
];

export const posterFrame = 222;

const QUERY = 'ledger';

const PICKER_LINES: TermLine[] = [
  { kind: 'you', text: 'ATL-311 date picker loses focus in Safari' },
  { kind: 'tool', verb: 'Read', detail: 'src/date-picker/DatePicker.tsx' },
  { kind: 'ok', text: 'Read 182 lines' },
  { kind: 'tool', verb: 'Update', detail: 'src/date-picker/focus-trap.ts' },
  { kind: 'add', text: '+ if (isSafari) input.focus({ preventScroll: true })' },
  { kind: 'say', text: 'Fixed the focus trap. Running the date picker tests.' },
];

const LEDGER_LINES: TermLine[] = [
  { kind: 'you', text: 'LED-214 migrate invoices to the v2 schema' },
  { kind: 'tool', verb: 'Write', detail: 'migrations/0042_invoices_v2.sql' },
  { kind: 'ok', text: 'Wrote 64 lines' },
  { kind: 'tool', verb: 'Bash', detail: 'pnpm test invoices' },
  { kind: 'ok', text: '38 passed', detail: '(2.4 s)' },
  { kind: 'tool', verb: 'Update', detail: 'src/invoices/repository.ts' },
  { kind: 'add', text: '+ const rows = await db.select().from(invoicesV2)' },
];

export const Scene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // lane selection
  const slot = at(frame, [[0, 1], [T.j1 + 2, 2], [T.j2 + 2, 3], [T.k + 2, 2]]);

  // which page shows: list, the date picker task, the ledger task, the list again
  const toDetail = tween(frame, [T.open + 2, T.open + 16], [0, 1]);
  const toList = tween(frame, [T.esc + 2, T.esc + 16], [0, 1]);
  const listShown = frame < T.esc ? 1 - toDetail : toList;
  const detail = frame < T.jump + 4 ? 'picker' : 'ledger';
  const swap = Math.min(tween(frame, [T.jump - 2, T.jump + 4], [1, 0]), 1) + tween(frame, [T.jump + 4, T.jump + 16], [0, 1]);
  const detailShown = (frame < T.esc ? toDetail : 1 - toList) * (frame >= T.jump - 2 && frame < T.jump + 16 ? swap : 1);

  // palette
  const palIn = popInOut(frame, fps, T.palette + 2, T.jump + 10, 20);
  const query = typed(QUERY, frame, T.type, fps, 16);
  const all: PaletteItem[] = [
    { label: SAMPLE_ROWS.datepicker.title, lead: <StateDot state="permission" />, hint: 'atlas-web', group: 'Sessions' },
    { label: 'PR #482 · Rate limiter review', lead: <StateDot state="waiting" />, hint: 'pulse-api', group: 'Sessions' },
    { label: 'Invoices to ledger v2 schema', lead: <StateDot state="working" />, hint: 'ledger', group: 'Sessions' },
    { label: 'Accounts', icon: 'accounts', hint: 'page', group: 'Go to' },
    { label: 'New task', icon: 'plus', hint: 'N', group: 'Actions' },
  ];
  const matches: PaletteItem[] = [
    { label: 'Invoices to ledger v2 schema', lead: <StateDot state="working" />, hint: 'ledger', group: 'Sessions' },
    { label: 'Explore monthly report queries', lead: <StateDot state="working" />, hint: 'ledger', group: 'Sessions' },
    { label: 'ledger', icon: 'folder', hint: 'project', group: 'Go to' },
    { label: 'New task in ledger', icon: 'plus', hint: 'N', group: 'Actions' },
  ];
  const items = query.length >= 2 ? matches : all;

  const tabOpen = frame >= T.open + 2;
  const ledgerOpen = frame >= T.jump + 2;
  const tabs: SessionTab[] = [
    ...(tabOpen ? [{ ...SAMPLE_TABS.datepicker, state: 'permission' as const, selected: detail === 'picker' && frame < T.esc }] : []),
    ...(ledgerOpen ? [{ ...SAMPLE_TABS.invoices, state: 'working' as const, selected: frame < T.esc }] : []),
  ];

  // keypress overlays
  const kp = (start: number, len: number) => popInOut(frame, fps, start, start + len);
  const kx = frame >= T.palette - 10 && frame < T.esc - 10 ? 550 : BOARD_X;

  return (
    <Stage opacity={loopFade(frame, durationInFrames)}>
      <AppFrame sidebar="rail" topBar={{ tabs, counters: { need: 3, working: 2, idle: 1 }, budget: { percent: 54, label: '5 h' }, compact: true }}>
        {listShown > 0.001 && (
          <div style={{ position: 'absolute', inset: 0, display: 'flex', opacity: listShown, translate: `${(1 - listShown) * -24}px 0` }}>
            <Lane count={3} drift={frame}>
              <LaneCard slot={1} state="waiting" title="Rate limiter review" project="pulse-api" harness="codex" age="9 m" action="reply" current={slot === 1} />
              <LaneCard
                slot={2}
                state="permission"
                title="Date picker focus"
                project="atlas-web"
                harness="claude"
                ticket="ATL-311"
                age="2 m"
                action="approve"
                current={slot === 2}
                pressed={press(frame, T.open, 8)}
              />
              <LaneCard slot={3} state="error" title="Offline sync drafts" project="notes-app" harness="opencode" ticket="NOTE-88" age="4 m" current={slot === 3} />
            </Lane>
            <div style={{ flex: 1, minWidth: 0, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 12 }}>
              <ListHead title="Today" meta="6 running · 3 done" style={{ marginBottom: 4 }} />
              <TaskRow {...SAMPLE_ROWS.datepicker} narrow />
              <TaskRow {...SAMPLE_ROWS.ratelimit} narrow />
              <TaskRow {...SAMPLE_ROWS.drafts} narrow />
              <TaskRow {...SAMPLE_ROWS.invoices} state="working" narrow />
              <TaskRow {...SAMPLE_ROWS.reports} narrow />
              <TaskRow {...SAMPLE_ROWS.flaky} narrow />
            </div>
          </div>
        )}
        {detailShown > 0.001 && (
          <div style={{ position: 'absolute', inset: 0, padding: '0 28px 22px', display: 'flex', flexDirection: 'column', opacity: detailShown, translate: `0 ${(1 - detailShown) * 18}px` }}>
            {detail === 'picker' ? (
              <>
                <DetailHeader state="permission" since="for 2 m" title={SAMPLE_ROWS.datepicker.title} type="task" project="atlas-web" harness="claude" ticket="ATL-311" context={41} tokens="612k" cost="$1.08" added={31} removed={4} files={2} />
                <Terminal
                  title="claude · atlas-web · fix/atl-311-date-picker"
                  lines={PICKER_LINES}
                  caret={false}
                  permission={{ title: 'Bash command', command: 'pnpm test date-picker', detail: 'Run the date picker tests' }}
                  status={['opus · personal', 'context 41%', '$1.08']}
                  style={{ flex: 1, minHeight: 0 }}
                />
              </>
            ) : (
              <>
                <DetailHeader state="working" since="for 14 m" title="Invoices to ledger v2 schema" type="task" project="ledger" harness="claude" ticket="LED-214" model="opus · work" context={63} tokens="1.42M" cost="$3.18" added={412} removed={96} files={9} />
                <Terminal title="claude · ledger · feat/led-214-invoices-v2" lines={LEDGER_LINES} visible={Math.min(LEDGER_LINES.length, 5 + Math.max(0, Math.floor((frame - T.jump - 8) / 14)))} status={['opus · work', 'context 63%', '$3.18']} style={{ flex: 1, minHeight: 0 }} />
              </>
            )}
          </div>
        )}
      </AppFrame>

      {palIn > 0.001 && <CommandPalette query={query} caret={blink(frame) || (frame >= T.type && query.length < QUERY.length)} items={items} enter={palIn} />}

      <KeyPress keys={['J']} label="Next" x={BOARD_X} show={kp(T.j1 - 6, 28)} pressed={press(frame, T.j1, 8)} />
      <KeyPress keys={['J']} label="Next" x={BOARD_X} show={kp(T.j2 - 6, 28)} pressed={press(frame, T.j2, 8)} />
      <KeyPress keys={['K']} label="Back up" x={BOARD_X} show={kp(T.k - 6, 30)} pressed={press(frame, T.k, 8)} />
      <KeyPress keys={['↵']} label="Open the task" x={BOARD_X} show={kp(T.open - 6, 34)} pressed={press(frame, T.open, 8)} />
      <KeyPress keys={['⌘', 'K']} label="Command palette" x={kx} show={kp(T.palette - 6, 34)} pressed={press(frame, T.palette, 8)} />
      <KeyPress keys={['↵']} label="Jump to the session" x={kx} show={kp(T.jump - 6, 34)} pressed={press(frame, T.jump, 8)} />
      <KeyPress keys={['esc']} label="Back to the list" x={550} show={kp(T.esc - 6, 34)} pressed={press(frame, T.esc, 8)} />
    </Stage>
  );
};
