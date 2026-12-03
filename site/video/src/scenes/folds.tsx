import { Easing, useCurrentFrame } from 'remotion';
import {
  BrowserWindow,
  Cursor,
  FoldsRow,
  Lane,
  LaneCard,
  ListHead,
  PhoneTopBar,
  SAMPLE_ROWS,
  SAMPLE_TABS,
  Sidebar,
  Stage,
  TopBar,
  loopFade,
  press,
  scrim,
  span,
  tween,
  type FoldsRowProps,
  type SidebarProps,
  type StateKey,
  type TopBarProps,
} from '../kit';
import type { Step } from './types';

// the window narrows: full sidebar, icon rail, phone with an overlay sidebar; then widens back
export const durationInFrames = 330;

// beats, in frames
const T = {
  toRail: 78,
  toPhone: 168,
  menu: 214,
  menuClose: 256,
  back: 282,
};

export const steps: Step[] = [
  { label: 'Full width', startFrame: 0 },
  { label: 'Icon rail', startFrame: 92 },
  { label: 'Phone width', startFrame: 196 },
  { label: 'Back to full', startFrame: 300 },
];

export const posterFrame = 236;

const FULL = 1100;
const RAIL = 820;
const PHONE = 390;
// width changes ease in and out so the layout swaps read as a resize
const INOUT = Easing.inOut(Easing.cubic);

// a sample row with a shorter line under the title
const row = (r: (typeof SAMPLE_ROWS)[keyof typeof SAMPLE_ROWS], sub: string = r.git, state: StateKey = r.state): FoldsRowProps => ({ type: r.type, title: r.title, project: r.project, state, sub, age: r.age });

const ROWS: FoldsRowProps[] = [
  row(SAMPLE_ROWS.datepicker, 'ATL-311 · +31 −4'),
  row(SAMPLE_ROWS.ratelimit),
  row(SAMPLE_ROWS.checkout, 'ATL-302 · +214 −37'),
  row(SAMPLE_ROWS.invoices, 'LED-214 · +412 −96', 'working'),
  row(SAMPLE_ROWS.audit),
  row(SAMPLE_ROWS.releaseNotes),
];

const SIDEBAR: SidebarProps = { projects: { 'atlas-web': { count: 2, state: 'permission' }, 'pulse-api': { count: 2, state: 'waiting' }, ledger: { count: 1 }, 'notes-app': { count: 1 } } };

const TOP: TopBarProps = {
  tabs: [
    { ...SAMPLE_TABS.datepicker, state: 'permission' },
    { ...SAMPLE_TABS.invoices, state: 'working' },
  ],
  counters: { need: 2, working: 3, idle: 1 },
  budget: { percent: 54, label: '5 h' },
  compact: true,
};

export const Scene = () => {
  const frame = useCurrentFrame();

  // window width over time; every layout choice below follows from it
  const w =
    frame < T.toPhone
      ? tween(frame, [T.toRail, T.toRail + 30], [FULL, RAIL], INOUT)
      : frame < T.back
        ? tween(frame, [T.toPhone, T.toPhone + 36], [RAIL, PHONE], INOUT)
        : tween(frame, [T.back, T.back + 34], [PHONE, FULL], INOUT);

  const full = tween(w, [860, 1060], [0, 1]);
  const sideW = 60 + 152 * full;
  const laneW = 290;
  const deskIn = tween(w, [560, 700], [0, 1]);
  const phoneIn = tween(w, [470, 620], [1, 0]);
  const radius = tween(w, [FULL - 40, FULL], [14, 0]);

  // overlay sidebar on the phone
  const open = span(frame, T.menu + 2, T.menuClose + 12, 14, 12);
  const tapX = 550 - PHONE / 2 + 31;
  const tapY = 34 + 26;
  // the pointer taps the menu button, then the scrim to close
  const cursorOpacity = span(frame, T.menu - 22, T.menuClose + 14, 8);
  const cursorPress = Math.max(press(frame, T.menu, 10), press(frame, T.menuClose - 2, 10));
  const cx = frame < T.menu + 10 ? tween(frame, [T.menu - 22, T.menu - 2], [tapX + 120, tapX]) : tween(frame, [T.menu + 16, T.menuClose - 6], [tapX, tapX + 300]);
  const cy = frame < T.menu + 10 ? tween(frame, [T.menu - 22, T.menu - 2], [tapY + 160, tapY]) : tween(frame, [T.menu + 16, T.menuClose - 6], [tapY, 360]);

  return (
    <Stage opacity={loopFade(frame, durationInFrames)}>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(40% 50% at 30% 30%, var(--aurora-a), transparent 70%), radial-gradient(40% 50% at 72% 64%, var(--aurora-b), transparent 70%)', opacity: 0.35 }} />
      <BrowserWindow width={w} radius={radius}>
        {deskIn > 0.001 && (
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: Math.max(w, 620), display: 'flex', opacity: deskIn }}>
            <div style={{ position: 'relative', width: sideW, flex: 'none', overflow: 'hidden' }}>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', opacity: full }}>
                <Sidebar variant="full" {...SIDEBAR} />
              </div>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', opacity: 1 - full }}>
                <Sidebar variant="rail" {...SIDEBAR} />
              </div>
            </div>
            <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
              <TopBar {...TOP} />
              <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex' }}>
                <Lane count={2} drift={frame} width={laneW}>
                  <LaneCard slot={1} state="permission" title="Date picker focus" project="atlas-web" ticket="ATL-311" quote="pnpm test date-picker" quoteMono age="2 m" action="approve" current />
                  <LaneCard slot={2} state="waiting" title="Rate limiter review" project="pulse-api" harness="codex" age="9 m" action="reply" />
                </Lane>
                <div style={{ flex: 1, minWidth: 0, padding: '20px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <ListHead title="Today" meta="6 running · 3 done" style={{ marginBottom: 6 }} />
                  {ROWS.map((r) => <FoldsRow key={r.title} {...r} compact={w < 950} />)}
                </div>
              </div>
            </div>
          </div>
        )}
        {phoneIn > 0.001 && (
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: w, display: 'flex', flexDirection: 'column', opacity: phoneIn }}>
            <PhoneTopBar need={2} working={3} menuPressed={press(frame, T.menu, 10)} />
            <Lane count={2} drift={frame} width={w} style={{ flex: 'none', height: 282, boxShadow: 'inset 0 -1px 0 var(--hair)' }}>
              <LaneCard slot={1} state="permission" title="Date picker focus" project="atlas-web" ticket="ATL-311" age="2 m" action="approve" current />
            </Lane>
            <div style={{ padding: '14px 12px', display: 'flex', flexDirection: 'column', gap: 8 }}>
              <ListHead title="Today" meta="6 running" style={{ marginBottom: 2 }} />
              {ROWS.slice(1, 5).map((r) => <FoldsRow key={r.title} {...r} compact />)}
            </div>
            {open > 0.001 && (
              <div style={{ position: 'absolute', inset: 0, background: scrim(0.55 * open) }}>
                <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, display: 'flex', translate: `${(open - 1) * 105}% 0`, boxShadow: 'var(--shadow-l)', background: 'var(--bg-2)' }}>
                  <Sidebar variant="full" width={272} {...SIDEBAR} />
                </div>
              </div>
            )}
          </div>
        )}
      </BrowserWindow>
      <Cursor x={cx} y={cy} pressed={cursorPress} opacity={cursorOpacity} />
    </Stage>
  );
};
