import { interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import {
  AppFrame,
  DetailHeader,
  KeyPress,
  Stage,
  SAMPLE_ROWS,
  SAMPLE_TABS,
  Terminal,
  at,
  blink,
  flash,
  loopFade,
  pop,
  popInOut,
  press,
  span,
  tween,
  type StateKey,
  type TermLine,
} from '../kit';
import type { Step } from './types';

// a running task's detail: the agent works, the figures climb, a permission is approved from the keyboard
export const durationInFrames = 330;

// beats, in frames
const T = {
  figures: 110,
  ask: 214,
  approve: 262,
  resumed: 266,
};

export const steps: Step[] = [
  { label: 'Watch it work', startFrame: 0 },
  { label: 'Context and cost', startFrame: T.figures },
  { label: 'Approve from here', startFrame: T.ask - 4 },
];

export const posterFrame = 236;

// each line and the frame it starts typing
const SCRIPT: Array<{ at: number; line: TermLine }> = [
  { at: 0, line: { kind: 'out', text: '✻ Claude Code · opus · personal account' } },
  { at: 0, line: { kind: 'out', text: '  cwd: ~/atlas-web/.tasks/atl-311-date-picker' } },
  { at: 0, line: { kind: 'blank' } },
  { at: 10, line: { kind: 'you', text: 'Fix ATL-311: the date picker loses focus in Safari' } },
  { at: 50, line: { kind: 'blank' } },
  { at: 54, line: { kind: 'say', text: 'I’ll check how the popover hands focus back to the input.' } },
  { at: 74, line: { kind: 'tool', verb: 'Read', detail: '(src/components/DatePicker.tsx)' } },
  { at: 84, line: { kind: 'ok', text: 'Read 182 lines' } },
  { at: 98, line: { kind: 'tool', verb: 'Search', detail: '(pattern: "blur\\(", path: "src/components")' } },
  { at: 108, line: { kind: 'ok', text: 'Found 6 matches' } },
  { at: 122, line: { kind: 'tool', verb: 'Update', detail: '(src/components/DatePicker.tsx)' } },
  { at: 132, line: { kind: 'ok', text: 'Updated with 9 additions and 2 removals' } },
  { at: 138, line: { kind: 'del', text: '-   input.blur();' } },
  { at: 144, line: { kind: 'add', text: '+   requestAnimationFrame(() => input.focus());' } },
  { at: 150, line: { kind: 'add', text: '+   popover.on("close", restoreFocus);' } },
  { at: 166, line: { kind: 'tool', verb: 'Update', detail: '(src/hooks/useFocusTrap.ts)' } },
  { at: 176, line: { kind: 'ok', text: 'Updated with 22 additions and 3 removals' } },
  { at: 190, line: { kind: 'say', text: 'Now the tests, in WebKit.' } },
  { at: 204, line: { kind: 'tool', verb: 'Bash', detail: '(pnpm test date-picker --browser webkit)' } },
  { at: 288, line: { kind: 'ok', text: '12 passed', detail: '(2.1 s)' } },
  { at: 302, line: { kind: 'say', text: 'Focus stays in the field now. Ready for review.' } },
];

// keyframes for a figure that climbs, faster while the step is on the figures
const climb = (frame: number, values: [number, number, number, number]) =>
  interpolate(frame, [0, T.figures, T.ask, durationInFrames], values, { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

export const Scene = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // terminal lines shown so far, and how much of the last one is typed
  const visible = SCRIPT.filter((s) => frame >= s.at).length;
  const last = SCRIPT[visible - 1];
  const cps = last?.line.kind === 'you' ? 42 : 150;
  const partial = last ? Math.floor(((frame - last.at) / fps) * cps) : 0;

  const asking = frame >= T.ask + 6 && frame < T.resumed;
  const state: StateKey = at<StateKey>(frame, [[0, 'working'], [T.ask, 'permission'], [T.resumed, 'working']]);
  const since = state === 'permission' ? `for ${Math.floor((frame - T.ask) / fps)} s` : frame >= T.resumed ? 'for 0 s' : 'for 4 m';
  const stickerPop = frame >= T.resumed ? pop(frame, fps, T.resumed, 9) : frame >= T.ask ? pop(frame, fps, T.ask, 9) : 1;

  // figures
  const context = climb(frame, [21, 26, 41, 47]);
  const tokens = climb(frame, [0.38, 0.52, 1.18, 1.42]);
  const cost = climb(frame, [0.86, 1.17, 2.64, 3.18]);
  const added = Math.round(tween(frame, [132, 142], [0, 9]) + tween(frame, [176, 186], [0, 22]));
  const removed = Math.round(tween(frame, [132, 142], [0, 2]) + tween(frame, [176, 186], [0, 3]));
  const files = at(frame, [[0, 0], [132, 1], [176, 2]]);

  // the frame around the figures while the step is on them
  const spot = span(frame, T.figures, T.ask - 4, 14);


  return (
    <Stage opacity={loopFade(frame, durationInFrames)}>
      <AppFrame
        sidebar="rail"
        topBar={{
          tabs: [
            { ...SAMPLE_TABS.ratelimit, state: 'waiting' },
            { ...SAMPLE_TABS.datepicker, state, selected: true },
            { ...SAMPLE_TABS.checkout, state: 'working' },
          ],
          counters: { need: state === 'permission' ? 2 : 1, working: state === 'permission' ? 1 : 2, idle: 1 },
          flash: { need: Math.max(flash(frame, T.ask), flash(frame, T.resumed)), working: Math.max(flash(frame, T.ask), flash(frame, T.resumed)) },
          budget: { percent: Math.round(climb(frame, [58, 59, 63, 64])), label: '5 h' },
          compact: true,
        }}
      >
        <div style={{ position: 'absolute', inset: 0, padding: '0 26px 20px', display: 'flex', flexDirection: 'column' }}>
          <div style={{ position: 'relative' }}>
            <DetailHeader
              state={state}
              since={since}
              title={SAMPLE_ROWS.datepicker.title}
              type="task"
              project="atlas-web"
              harness="claude"
              ticket="ATL-311"
              context={context}
              tokens={`${tokens.toFixed(2)}M`}
              cost={`$${cost.toFixed(2)}`}
              added={added}
              removed={removed}
              files={files}
              stickerPop={stickerPop}
            />
            {spot > 0 && (
              <div
                style={{
                  position: 'absolute',
                  right: -12,
                  top: 18,
                  bottom: 12,
                  width: 482,
                  borderRadius: 16,
                  opacity: spot,
                  boxShadow: '0 0 0 1.5px color-mix(in srgb, var(--hue-sky) 70%, transparent), 0 0 32px -6px color-mix(in srgb, var(--hue-sky) 45%, transparent)',
                  background: 'color-mix(in srgb, var(--hue-sky) 5%, transparent)',
                }}
              />
            )}
          </div>
          <Terminal
            title="claude · ~/atlas-web/.tasks/atl-311-date-picker"
            lines={SCRIPT.map((s) => s.line)}
            visible={visible}
            partial={partial}
            permission={
              asking
                ? { title: 'Bash command', command: 'pnpm test date-picker --browser webkit', detail: 'Run the date picker tests in WebKit', selected: 0 }
                : null
            }
            status={['atl-311-date-picker', `${Math.round(context)}% context`, `$${cost.toFixed(2)}`, 'opus']}
            caret={!asking && blink(frame)}
            glow={state === 'permission' ? 'var(--state-perm)' : 'var(--hue-sky)'}
            style={{ flex: 1, minHeight: 0 }}
          />
        </div>
      </AppFrame>

      <KeyPress keys={['↵']} label="Yes, run it" position="center" x={850} show={popInOut(frame, fps, T.approve - 14, T.approve + 26)} pressed={press(frame, T.approve, 8)} />
    </Stage>
  );
};
