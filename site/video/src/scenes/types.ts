import type { FC } from 'react';

// a point the page can seek to; startFrame is at the composition's 30 fps
export type Step = { label: string; startFrame: number };

// the default props every composition gets; scenes may ignore them
export type SceneProps = { steps: Step[]; posterFrame: number };

// what every scene module exports, gathered by the registry
export type SceneModule = {
  Scene: FC<SceneProps>;
  durationInFrames: number;
  steps: Step[];
  // the frame used for the poster image
  posterFrame: number;
};
