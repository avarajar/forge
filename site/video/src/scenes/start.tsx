import { useCurrentFrame, useVideoConfig } from 'remotion';
import {
  AppFrame,
  Cursor,
  DATEPICKER_LINK,
  Inference,
  KeyPress,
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
  typed,
  type ProjectKey,
  type TypeKey,
} from '../kit';
import type { Step } from './types';

// one field takes anything: a ticket tints Dev, a pull request tints Review, a plain name is General
export const durationInFrames = 330;

// beats, in frames
const T = {
  click: 24,
  paste: 36,
  detect: 46,
  prPaste: 104,
  prDetect: 112,
  clear: 168,
  typing: 174,
  nameDetect: 220,
  enter: 254,
  started: 264,
};

export const steps: Step[] = [
  { label: 'Paste a ticket', startFrame: 0 },
  { label: 'Paste a pull request', startFrame: 96 },
  { label: 'Or just a name', startFrame: 164 },
  { label: 'Start', startFrame: 248 },
];

export const posterFrame = 140;

const PR = 'https://github.com/pulse/pulse-api/pull/482';
const NAME = SAMPLE_ROWS.reports.title;
// centre of the page area, where key presses show
const PAGE_X = 656;

export const Scene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // what is in the field
  const text = at(frame, [
    [0, ''],
    [T.paste, DATEPICKER_LINK],
    [T.prPaste - 4, ''],
    [T.prPaste, PR],
    [T.clear, ''],
  ]);
  const field = frame >= T.started ? '' : frame >= T.typing ? typed(NAME, frame, T.typing, fps, 40) : text;

  // detected type, project and how far the card has taken its hue
  const type = at<TypeKey | null>(frame, [
    [0, null],
    [T.detect, 'task'],
    [T.prPaste, 'review'],
    [T.clear + 8, null],
    [T.nameDetect, 'general'],
    [T.started + 24, null],
  ]);
  const project = at<ProjectKey>(frame, [[0, 'atlas-web'], [T.prPaste, 'pulse-api'], [T.typing, 'ledger']]);
  const tint = at(frame, [
    [0, tween(frame, [T.detect, T.detect + 18], [0, 1])],
    [T.prPaste - 10, tween(frame, [T.prPaste - 10, T.prPaste], [1, 0])],
    [T.prPaste, tween(frame, [T.prDetect, T.prDetect + 18], [0, 1])],
    [T.clear, tween(frame, [T.clear, T.clear + 8], [1, 0])],
    [T.nameDetect, tween(frame, [T.nameDetect, T.nameDetect + 18], [0, 1])],
    [T.started, tween(frame, [T.started, T.started + 24], [1, 0])],
  ]);
  const inferAt = at(frame, [[0, T.detect], [T.prPaste, T.prDetect], [T.nameDetect, T.nameDetect]]);
  // the line fades with the hue, so it never outlives the type it names
  const inferOpacity = Math.min(span(frame, inferAt + 6, T.started + 16, 10, 16), tint);
  const inference =
    type === 'task' ? <Inference type="task" project="atlas-web" source="Linear" style={{ opacity: inferOpacity }} />
    : type === 'review' ? <Inference type="review" project="pulse-api" source="GitHub" style={{ opacity: inferOpacity }} />
    : type === 'general' ? <Inference type="general" project="ledger" style={{ opacity: inferOpacity }} />
    : null;

  // the new row and the board making room for it
  const rowIn = pop(frame, fps, T.started, 16);
  const shift = tween(frame, [T.started, T.started + 16], [0, ROW_STEP]);

  // cursor glides to the field, clicks, leaves once the keyboard takes over
  const cx = tween(frame, [4, T.click - 4], [820, 520]);
  const cy = tween(frame, [4, T.click - 4], [520, 104]);
  const cursorOpacity = span(frame, 2, T.paste + 22, 8, 12);

  const kp = (start: number, len: number) => popInOut(frame, fps, start, start + len);

  return (
    <Stage opacity={loopFade(frame, durationInFrames)}>
      <AppFrame
        sidebar="full"
        sidebarProps={{ projects: { 'atlas-web': { count: 1 }, 'notes-app': { count: 1 }, 'pulse-api': { count: 2, state: 'waiting' }, ledger: { count: frame >= T.started ? 1 : 0 } } }}
        topBar={{
          tabs: [
            { ...SAMPLE_TABS.ratelimit, state: 'waiting' },
            { ...SAMPLE_TABS.checkout, state: 'working' },
            ...(frame >= T.started + 6 ? [{ ...SAMPLE_TABS.reports, state: 'working' as const, selected: true }] : []),
          ],
          counters: { need: 1, working: frame >= T.started + 6 ? 4 : 3, idle: 1 },
          flash: { working: flash(frame, T.started + 6) },
          compact: true,
        }}
      >
        <div style={{ position: 'absolute', inset: 0, padding: '22px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
          <StartCard
            text={field}
            caret={frame >= T.click + 4 && frame < T.started && (frame >= T.typing && frame < T.typing + 46 ? true : blink(frame))}
            focused={frame >= T.click + 2}
            type={type}
            tint={tint}
            project={project}
            harness="claude"
            pressed={press(frame, T.enter, 8)}
            inference={inference}
          />

          <ListHead title="Today" meta={`${frame >= T.started ? 5 : 4} running · 3 done`} />

          <div style={{ position: 'relative' }}>
            {frame >= T.started && (
              <TaskRow
                {...SAMPLE_ROWS.reports}
                age="now"
                style={{ position: 'absolute', left: 0, right: 0, top: 0, opacity: rowIn, translate: `0 ${(1 - rowIn) * -16}px`, scale: String(0.97 + 0.03 * rowIn) }}
              />
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, translate: `0 ${shift}px` }}>
              <TaskRow {...SAMPLE_ROWS.ratelimit} />
              <TaskRow {...SAMPLE_ROWS.checkout} />
              <TaskRow {...SAMPLE_ROWS.audit} />
              <TaskRow type="task" title="Markdown export keeps image captions" project="notes-app" ticket="NOTE-91" git="+46 −8 · 2 files" state="working" age="18m" />
            </div>
          </div>
        </div>
      </AppFrame>

      <Cursor x={cx} y={cy} pressed={press(frame, T.click, 10)} opacity={cursorOpacity} />
      <KeyPress keys={['⌘', 'V']} label="Paste a Linear ticket" x={PAGE_X} show={kp(T.paste - 6, 40)} pressed={press(frame, T.paste - 2, 8)} />
      <KeyPress keys={['⌘', 'V']} label="Paste a pull request" x={PAGE_X} show={kp(T.prPaste - 6, 40)} pressed={press(frame, T.prPaste - 2, 8)} />
      <KeyPress keys={['↵']} label="Start" x={PAGE_X} show={kp(T.enter - 6, 34)} pressed={press(frame, T.enter, 8)} />
    </Stage>
  );
};
