import { Composition, Folder } from 'remotion';
import { RENDER } from './kit/tokens';
import { SCENES } from './registry';

// steps travel as default props so the render script can read them from the bundle
export const RemotionRoot = () => (
  <Folder name="landing">
    {Object.entries(SCENES).map(([id, s]) => (
      <Composition
        key={id}
        id={id}
        component={s.Scene}
        durationInFrames={s.durationInFrames}
        fps={RENDER.fps}
        width={RENDER.width}
        height={RENDER.height}
        defaultProps={{ steps: s.steps, posterFrame: s.posterFrame }}
      />
    ))}
  </Folder>
);
