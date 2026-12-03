import type { FC, ReactNode } from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import {
  AppFrame,
  BOARD_X,
  KeyPress,
  Lane,
  LaneCard,
  ListHead,
  SAMPLE_ROWS,
  SAMPLE_TABS,
  Stage,
  TaskRow,
  at,
  flash,
  loopFade,
  pop,
  popInOut,
  press,
  span,
  tween,
  typed,
  type StateKey,
} from '../kit';
import type { Step } from './types';

// sessions turn to need you one by one, land in the lane, and get answered from the keyboard
export const durationInFrames = 360;

// beats, in frames
const T = {
  waiting: 40,
  permission: 78,
  error: 116,
  j: 160,
  approve: 192,
  k: 234,
  r: 262,
  replyType: 272,
  send: 306,
};

export const steps: Step[] = [
  { label: 'Agents work', startFrame: 0 },
  { label: 'They ask for you', startFrame: 36 },
  { label: 'Answer from the keyboard', startFrame: 152 },
];

export const posterFrame = 150;

const REPLY = 'One bucket per route, keyed on IP';

// grows a card's slot open (k = 1) or shut (k = 0) so the cards under it glide
const Slot: FC<{ k: number; children: ReactNode }> = ({ k, children }) =>
  k <= 0.001 ? null : (
    <div style={{ display: 'grid', gridTemplateRows: `${k}fr`, marginBottom: -10 * (1 - k) }}>
      <div style={{ minHeight: 0, overflow: k < 0.999 ? 'hidden' : undefined }}>{children}</div>
    </div>
  );

export const Scene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // each session's state over time
  const rate: StateKey = at<StateKey>(frame, [[0, 'working'], [T.waiting, 'waiting'], [T.send + 8, 'working']]);
  const invoices: StateKey = at<StateKey>(frame, [[0, 'working'], [T.permission, 'permission'], [T.approve + 8, 'working']]);
  const drafts: StateKey = at<StateKey>(frame, [[0, 'working'], [T.error, 'error']]);
  const states = [rate, invoices, drafts];
  const need = states.filter((s) => s !== 'working').length;
  const working = 6 - need;
  const ticks = [T.waiting, T.permission, T.error, T.approve + 8, T.send + 8];
  const tickFlash = Math.max(...ticks.map((t) => flash(frame, t)));

  // cards: in when the state turns, out when answered
  const open = (inAt: number, outAt?: number) => (outAt === undefined ? tween(frame, [inAt + 2, inAt + 16], [0, 1]) : span(frame, inAt + 2, outAt + 14, 14));
  const enter = (inAt: number) => pop(frame, fps, inAt + 2, 15);
  const leave = (outAt: number) => tween(frame, [outAt - 2, outAt + 10], [0, 1]);
  const kRate = open(T.waiting, T.send + 6);
  const kInv = open(T.permission, T.approve + 6);
  const kDrafts = open(T.error);

  // selection: 0 rate, 1 invoices, 2 drafts
  const current = at(frame, [[0, 0], [T.j + 2, 1], [T.approve + 10, 2], [T.k + 2, 0], [T.send + 10, 2]]);
  const slotDrafts = at(frame, [[0, 3], [T.approve + 14, 2], [T.send + 14, 1]]);
  const reply = frame >= T.r + 6 ? `› ${typed(REPLY, frame, T.replyType, fps, 36)}` : undefined;

  const kp = (start: number, len: number) => popInOut(frame, fps, start, start + len);

  return (
    <Stage opacity={loopFade(frame, durationInFrames)}>
      <AppFrame
        sidebar="rail"
        topBar={{
          tabs: [
            { ...SAMPLE_TABS.ratelimit, state: rate },
            { ...SAMPLE_TABS.invoices, state: invoices },
            { ...SAMPLE_TABS.drafts, state: drafts },
          ],
          counters: { need, working, idle: 1 },
          flash: { need: tickFlash, working: tickFlash },
          budget: { percent: 64, label: '5 h' },
          compact: true,
        }}
      >
        <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
          <Lane count={need} countFlash={tickFlash} drift={frame} width={340}>
            {need === 0 && frame < T.waiting + 4 && (
              <div style={{ padding: '18px 10px', fontSize: 13, color: 'var(--ink-3)', opacity: tween(frame, [T.waiting - 4, T.waiting + 4], [1, 0]) }}>Nothing needs you. Agents are working.</div>
            )}
            <Slot k={kRate}>
              <LaneCard
                slot={1}
                state="waiting"
                title={SAMPLE_TABS.ratelimit.title}
                project="pulse-api"
                harness="codex"
                quote={reply}
                age="0 m"
                action="reply"
                current={current === 0}
                pressed={Math.max(press(frame, T.r, 8), press(frame, T.send, 8))}
                stickerPop={pop(frame, fps, T.waiting + 10, 9)}
                style={{ opacity: Math.min(enter(T.waiting), 1 - leave(T.send + 6)), translate: `${-28 * leave(T.send + 6) - 30 * (1 - enter(T.waiting))}px 0` }}
              />
            </Slot>
            <Slot k={kInv}>
              <LaneCard
                slot={2}
                state="permission"
                title={SAMPLE_TABS.invoices.title}
                project="ledger"
                ticket="LED-214"
                age="0 m"
                action="approve"
                current={current === 1}
                pressed={press(frame, T.approve, 8)}
                stickerPop={pop(frame, fps, T.permission + 10, 9)}
                style={{ opacity: Math.min(enter(T.permission), 1 - leave(T.approve + 6)), translate: `${-28 * leave(T.approve + 6) - 30 * (1 - enter(T.permission))}px 0` }}
              />
            </Slot>
            <Slot k={kDrafts}>
              <LaneCard
                slot={slotDrafts}
                state="error"
                title={SAMPLE_TABS.drafts.title}
                project="notes-app"
                harness="opencode"
                ticket="NOTE-88"
                age="0 m"
                action="open"
                current={current === 2}
                stickerPop={pop(frame, fps, T.error + 10, 9)}
                style={{ opacity: enter(T.error), translate: `${-30 * (1 - enter(T.error))}px 0` }}
              />
            </Slot>
          </Lane>

          <div style={{ flex: 1, minWidth: 0, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 14 }}>
            <ListHead title="Today" meta="6 running · 3 done" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <TaskRow {...SAMPLE_ROWS.ratelimit} title={SAMPLE_TABS.ratelimit.title} git={rate === 'waiting' ? 'asks: one bucket or per route?' : '2 checks running'} state={rate} narrow />
              <TaskRow {...SAMPLE_ROWS.invoices} title="Invoices to ledger v2 schema" git={at(frame, [[0, '+388 −90 · 8 files'], [T.permission, 'pnpm db:migrate --dry-run'], [T.approve + 8, '+412 −96 · 9 files']])} state={invoices} narrow />
              <TaskRow {...SAMPLE_ROWS.checkout} title={SAMPLE_TABS.checkout.title} git={at(frame, [[0, '+198 −31 · 5 files'], [140, '+214 −37 · 6 files'], [280, '+236 −40 · 6 files']])} narrow />
              <TaskRow {...SAMPLE_ROWS.drafts} title={SAMPLE_TABS.drafts.title} git={drafts === 'error' ? 'TypeError: queue is undefined' : '+58 −12 · 3 files'} state={drafts} narrow />
              <TaskRow {...SAMPLE_ROWS.audit} title="Nightly dependency audit" narrow />
              <TaskRow {...SAMPLE_ROWS.reports} title={SAMPLE_TABS.reports.title} narrow />
              <TaskRow {...SAMPLE_ROWS.flaky} title="Flaky date range test" narrow />
            </div>
          </div>
        </div>
      </AppFrame>

      <KeyPress keys={['J']} label="Next" x={BOARD_X} show={kp(T.j - 6, 30)} pressed={press(frame, T.j, 8)} />
      <KeyPress keys={['↵']} label="Approve" x={BOARD_X} show={kp(T.approve - 6, 30)} pressed={press(frame, T.approve, 8)} />
      <KeyPress keys={['K']} label="Back up" x={BOARD_X} show={kp(T.k - 6, 26)} pressed={press(frame, T.k, 8)} />
      <KeyPress keys={['R']} label="Reply" x={BOARD_X} show={kp(T.r - 6, 30)} pressed={press(frame, T.r, 8)} />
      <KeyPress keys={['↵']} label="Send" x={BOARD_X} show={kp(T.send - 6, 30)} pressed={press(frame, T.send, 8)} />
    </Stage>
  );
};
