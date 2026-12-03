import { useCurrentFrame, useVideoConfig } from 'remotion';
import {
  AppFrame,
  BOARD_X,
  Cursor,
  DATEPICKER_LINK,
  Inference,
  KeyPress,
  Lane,
  LaneCard,
  ListHead,
  ROW_STEP,
  SAMPLE_ROWS,
  SAMPLE_TABS,
  StartCard,
  Stage,
  TaskRow,
  at,
  blink,
  flash,
  loopFade,
  pop,
  popInOut,
  press,
  span,
  tween,
  type SessionTab,
  type StateKey,
} from '../kit';
import type { Step } from './types';

// the whole loop in 15 s: paste a link, the task starts, it needs approval, approve from the keyboard
export const durationInFrames = 420;

export const steps: Step[] = [];

export const posterFrame = 250;

// beats, in frames
const T = {
  click: 48,
  paste: 64,
  detect: 74,
  enter: 112,
  started: 122,
  needs: 206,
  laneIn: 214,
  j: 262,
  approve: 302,
  resumed: 314,
};

export const Scene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // start card
  const pasted = frame >= T.paste && frame < T.started;
  const tint = frame < T.started ? tween(frame, [T.detect, T.detect + 18], [0, 1]) : tween(frame, [T.started, T.started + 24], [1, 0]);
  const detected = frame >= T.detect && frame < T.started + 24;

  // the new task's state over time
  const rowState: StateKey = at<StateKey>(frame, [[0, 'working'], [T.needs, 'permission'], [T.resumed, 'working']]);
  const rowIn = pop(frame, fps, T.started, 16);
  const shift = tween(frame, [T.started, T.started + 16], [0, ROW_STEP]);
  const git = at(frame, [[0, 'reading 6 files'], [170, '+12 −3 · 2 files'], [T.needs, '+31 −4 · 2 files'], [340, '+38 −4 · 2 files'], [375, '+64 −9 · 3 files']]);

  // counters and their ticks
  const need = at(frame, [[0, 1], [T.needs, 2], [T.resumed, 1]]);
  const working = at(frame, [[0, 2], [T.started + 6, 3], [T.needs, 2], [T.resumed, 3]]);
  const needFlash = Math.max(flash(frame, T.needs), flash(frame, T.resumed));
  const workFlash = Math.max(flash(frame, T.started + 6), flash(frame, T.needs), flash(frame, T.resumed));

  // lane card for the new task
  const laneIn = pop(frame, fps, T.laneIn, 15);
  const laneOut = tween(frame, [T.approve + 6, T.approve + 18], [0, 1]);
  const laneVisible = frame >= T.laneIn && laneOut < 1;
  const laneCount = at(frame, [[0, 1], [T.laneIn, 2], [T.approve + 14, 1]]);
  const laneFlash = Math.max(flash(frame, T.laneIn), flash(frame, T.approve + 14));
  const onNew = frame >= T.j + 4 && frame < T.approve + 14;

  // cursor: glides to the field, clicks, leaves when the keyboard takes over
  const cx = tween(frame, [10, T.click - 4], [900, 590]);
  const cy = tween(frame, [10, T.click - 4], [560, 118]);
  const cursorOpacity = span(frame, 6, T.enter, 8, 10);

  // keypress overlays
  const kp = (start: number, len: number) => popInOut(frame, fps, start, start + len);

  const tabs: SessionTab[] = [
    { ...SAMPLE_TABS.ratelimit, state: 'waiting' },
    { ...SAMPLE_TABS.checkout, state: 'working' },
    ...(frame >= T.started + 6 ? [{ ...SAMPLE_TABS.datepicker, state: rowState, selected: true }] : []),
  ];

  return (
    <Stage opacity={loopFade(frame, durationInFrames)}>
      <AppFrame
        sidebar="rail"
        topBar={{ tabs, counters: { need, working, idle: 1 }, flash: { need: needFlash, working: workFlash }, budget: { percent: 62, label: '5 h' }, compact: true }}
      >
        <div style={{ position: 'absolute', inset: 0, display: 'flex' }}>
          <Lane count={laneCount} countFlash={laneFlash} drift={frame}>
            <LaneCard
              slot={1}
              state="waiting"
              title="PR #482 · Rate limiter for public routes"
              project="pulse-api"
              harness="codex"
              quote="“Key anonymous calls on IP, or one bucket per route?”"
              age="9 m"
              action="reply"
              current={!onNew}
            />
            {laneVisible && (
              <LaneCard
                slot={2}
                state="permission"
                title={SAMPLE_ROWS.datepicker.title}
                project="atlas-web"
                harness="claude"
                ticket="ATL-311"
                quote="pnpm test date-picker"
                quoteMono
                age="0 m"
                action="approve"
                current={onNew}
                pressed={press(frame, T.approve + 2, 8)}
                stickerPop={pop(frame, fps, T.laneIn + 8, 9)}
                style={{ opacity: Math.min(laneIn, 1 - laneOut), translate: `${-24 * laneOut}px ${(1 - laneIn) * 40}px` }}
              />
            )}
          </Lane>

          <div style={{ flex: 1, minWidth: 0, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <StartCard
              text={pasted ? DATEPICKER_LINK : ''}
              caret={frame >= T.click + 4 && blink(frame)}
              focused={frame >= T.click + 2}
              type={detected ? 'task' : null}
              tint={tint}
              project="atlas-web"
              harness="claude"
              pressed={press(frame, T.enter, 8)}
              inference={detected ? <Inference type="task" project="atlas-web" source="Linear" style={{ opacity: tween(frame, [T.detect + 8, T.detect + 18], [0, 1]) }} /> : null}
            />

            <ListHead title="Today" meta={`${frame >= T.started ? 4 : 3} running · 3 done`} />

            <div style={{ position: 'relative' }}>
              {frame >= T.started && (
                <TaskRow
                  {...SAMPLE_ROWS.datepicker}
                  git={git}
                  state={rowState}
                  age={frame >= 360 ? '1m' : 'now'}
                  narrow
                  style={{ position: 'absolute', left: 0, right: 0, top: 0, opacity: rowIn, translate: `0 ${(1 - rowIn) * -16}px`, scale: String(0.97 + 0.03 * rowIn) }}
                />
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, translate: `0 ${shift}px` }}>
                <TaskRow {...SAMPLE_ROWS.ratelimit} narrow />
                <TaskRow {...SAMPLE_ROWS.checkout} narrow />
                <TaskRow {...SAMPLE_ROWS.audit} narrow />
              </div>
            </div>
          </div>
        </div>
      </AppFrame>

      <Cursor x={cx} y={cy} pressed={press(frame, T.click, 10)} opacity={cursorOpacity} />
      <KeyPress keys={['⌘', 'V']} label="Paste a Linear link" x={BOARD_X} show={kp(T.paste - 6, 34)} pressed={press(frame, T.paste - 2, 8)} />
      <KeyPress keys={['↵']} label="Start" x={BOARD_X} show={kp(T.enter - 6, 30)} pressed={press(frame, T.enter, 8)} />
      <KeyPress keys={['J']} label="Next in the lane" x={BOARD_X} show={kp(T.j - 6, 32)} pressed={press(frame, T.j, 8)} />
      <KeyPress keys={['↵']} label="Approve" x={BOARD_X} show={kp(T.approve - 6, 36)} pressed={press(frame, T.approve, 8)} />
    </Stage>
  );
};
