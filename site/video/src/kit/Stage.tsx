import type { FC, ReactNode } from 'react';
import { AbsoluteFill } from 'remotion';
import { fonts } from './fonts';
import { cssVars, LOGICAL, SCALE } from './tokens';

// the root of every scene: tokens, fonts and the logical 1100x688 canvas scaled to the render size
export const Stage: FC<{ children: ReactNode; opacity?: number }> = ({ children, opacity = 1 }) => (
  <AbsoluteFill style={{ ...cssVars, background: 'var(--bg)' }}>
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: LOGICAL.width,
        height: LOGICAL.height,
        transformOrigin: '0 0',
        scale: String(SCALE),
        overflow: 'hidden',
        opacity,
        color: 'var(--ink)',
        fontFamily: fonts.sans,
        fontSize: 14,
        lineHeight: 1.45,
        letterSpacing: '-.003em',
        WebkitFontSmoothing: 'antialiased',
        background: 'radial-gradient(900px 500px at 100% -10%, color-mix(in srgb, var(--hue-iris) 7%, transparent), transparent 70%), var(--bg)',
      }}
    >
      {children}
    </div>
  </AbsoluteFill>
);
