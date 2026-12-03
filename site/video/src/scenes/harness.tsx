import { useCurrentFrame, useVideoConfig } from 'remotion';
import {
  AppFrame,
  BudgetPopover,
  Cursor,
  HarnessMenu,
  Inference,
  ListHead,
  SAMPLE_ROWS,
  SAMPLE_TABS,
  SessionCard,
  StartCard,
  Stage,
  TaskRow,
  at,
  loopFade,
  pop,
  popInOut,
  press,
  span,
  tween,
  type AccountKey,
  type HarnessKey,
  type PickerGroup,
  type SessionTab,
} from '../kit';
import type { Step } from './types';

// sessions on three harnesses from two accounts, the picker switching, the budget popover
export const durationInFrames = 300;

// beats, in frames
const T = {
  open1: 50,
  pick1: 84,
  open2: 120,
  pick2: 166,
  budget: 206,
};

export const steps: Step[] = [
  { label: 'Any harness', startFrame: 0 },
  { label: 'Any account', startFrame: 112 },
  { label: 'Limits in view', startFrame: 196 },
];

export const posterFrame = 150;

const GROUPS: PickerGroup[] = [
  { account: 'personal', harnesses: ['claude', 'codex'] },
  { account: 'work', harnesses: ['claude', 'codex', 'pi'] },
];

// where the start card's harness picker and the budget pill sit, in logical px
const PICKER = { x: 556, y: 172 };
const PILL = { x: 1010, y: 27 };

export const Scene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // what the start card runs on
  const current = at<{ account: AccountKey; harness: HarnessKey }>(frame, [
    [0, { account: 'personal', harness: 'claude' }],
    [T.pick1, { account: 'personal', harness: 'codex' }],
    [T.pick2, { account: 'work', harness: 'pi' }],
  ]);
  // the highlighted menu row
  const selected = at<{ account: AccountKey; harness: HarnessKey }>(frame, [
    [0, { account: 'personal', harness: 'claude' }],
    [T.open1 + 18, { account: 'personal', harness: 'codex' }],
    [T.open2 + 16, { account: 'work', harness: 'claude' }],
    [T.open2 + 28, { account: 'work', harness: 'codex' }],
    [T.open2 + 38, { account: 'work', harness: 'pi' }],
  ]);
  const menu = frame < T.open2 ? popInOut(frame, fps, T.open1 + 2, T.pick1 + 10, 20) : popInOut(frame, fps, T.open2 + 2, T.pick2 + 10, 20);

  // account tags light up while the account step runs
  const accountGlow = span(frame, T.open2 - 8, T.pick2 + 36, 14, 16);

  // budget popover and its windows climbing
  const pop2 = pop(frame, fps, T.budget + 2, 20);
  const fill = tween(frame, [T.budget + 10, T.budget + 60], [0, 1]);
  const warm = tween(frame, [T.budget + 40, T.budget + 72], [58, 86]);
  const tightest = Math.round(frame < T.budget + 40 ? 58 : warm);

  // cursor path: picker, picker again, budget pill
  const cx = at(frame, [
    [0, tween(frame, [14, T.open1 - 4], [760, PICKER.x])],
    [T.open1, tween(frame, [T.open1 + 8, T.open1 + 18], [PICKER.x, PICKER.x + 50])],
    [T.pick1, tween(frame, [T.pick1 + 6, T.open2 - 4], [PICKER.x + 50, PICKER.x])],
    [T.open2, tween(frame, [T.open2 + 8, T.open2 + 38], [PICKER.x, PICKER.x + 50])],
    [T.pick2, tween(frame, [T.pick2 + 8, T.budget - 4], [PICKER.x + 50, PILL.x])],
  ]);
  const cy = at(frame, [
    [0, tween(frame, [14, T.open1 - 4], [520, PICKER.y])],
    [T.open1, tween(frame, [T.open1 + 8, T.open1 + 18], [PICKER.y, PICKER.y + 102])],
    [T.pick1, tween(frame, [T.pick1 + 6, T.open2 - 4], [PICKER.y + 102, PICKER.y])],
    [T.open2, tween(frame, [T.open2 + 8, T.open2 + 38], [PICKER.y, PICKER.y + 244])],
    [T.pick2, tween(frame, [T.pick2 + 8, T.budget - 4], [PICKER.y + 244, PILL.y])],
  ]);
  const cursorPress = Math.max(press(frame, T.open1, 10), press(frame, T.pick1, 10), press(frame, T.open2, 10), press(frame, T.pick2, 10), press(frame, T.budget, 10));
  const cursorOpacity = span(frame, 8, T.budget + 32, 8, 12);

  const enter = (i: number) => pop(frame, fps, 10 + i * 10, 16);
  const cardStyle = (i: number) => ({ opacity: enter(i), translate: `0 ${(1 - enter(i)) * 22}px` });

  const tabs: SessionTab[] = [
    { ...SAMPLE_TABS.datepicker, state: 'working' },
    { ...SAMPLE_TABS.ratelimit, state: 'waiting' },
    { ...SAMPLE_TABS.invoices, state: 'working' },
  ];

  return (
    <Stage opacity={loopFade(frame, durationInFrames)}>
      <AppFrame sidebar="rail" topBar={{ tabs, counters: { need: 2, working: 2, idle: 1 }, budget: { percent: tightest, label: '5 h' }, compact: true }}>
        <div style={{ position: 'absolute', inset: 0, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <StartCard
            text="Add a CSV export to the monthly report"
            type="task"
            project="ledger"
            harness={current.harness}
            inference={<Inference type="task" project="ledger" account={current.account} />}
          />
          <ListHead title="Running" meta="5 sessions · 4 harnesses · 2 accounts" />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 14 }}>
            <SessionCard
              harness="claude"
              account="personal"
              title={SAMPLE_ROWS.datepicker.title}
              project="atlas-web"
              ticket="ATL-311"
              state="working"
              lines={['✻ Reading date-picker.tsx', '  ⎿  Read 182 lines', '● Update focus-trap.ts']}
              accountGlow={accountGlow}
              style={cardStyle(0)}
            />
            <SessionCard
              harness="codex"
              account="work"
              title="PR #482 · Rate limiter review"
              project="pulse-api"
              state="waiting"
              lines={['› review routes/limit.ts', '  2 checks running', '? One bucket per route?']}
              accountGlow={accountGlow}
              style={cardStyle(1)}
            />
            <SessionCard
              harness="pi"
              account="work"
              title="Invoices to ledger v2 schema"
              project="ledger"
              ticket="LED-214"
              state="working"
              lines={['π edit migrations/0042.sql', '  +412 −96 · 9 files', '$ pnpm test invoices']}
              accountGlow={accountGlow}
              style={cardStyle(2)}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: -4, opacity: enter(3), translate: `0 ${(1 - enter(3)) * 22}px` }}>
            <TaskRow {...SAMPLE_ROWS.drafts} narrow />
            <TaskRow {...SAMPLE_ROWS.flaky} narrow />
          </div>
        </div>
      </AppFrame>

      <HarnessMenu groups={GROUPS} selected={selected} current={current} enter={menu} style={{ left: PICKER.x - 16, top: PICKER.y + 22 }} />
      <BudgetPopover
        enter={pop2}
        style={{ right: 12, top: 58 }}
        accounts={[
          {
            account: 'personal',
            rows: [
              { harness: 'claude', window: '5 h', percent: 34 * fill, resets: 'in 2h 10m' },
              { harness: 'claude', window: '7 d', percent: 21 * fill, resets: 'Thu' },
              { harness: 'codex', window: '5 h', percent: 12 * fill, resets: 'in 4h 02m' },
            ],
          },
          {
            account: 'work',
            rows: [
              { harness: 'claude', window: '5 h', percent: 46 * fill, resets: 'in 1h 35m' },
              { harness: 'codex', window: '5 h', percent: frame < T.budget + 40 ? 58 * fill : warm, resets: 'in 48m' },
              { harness: 'pi', window: '—', percent: null },
            ],
          },
        ]}
      />
      <Cursor x={cx} y={cy} pressed={cursorPress} opacity={cursorOpacity} />
    </Stage>
  );
};
