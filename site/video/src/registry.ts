import * as hero from './scenes/hero';
import * as start from './scenes/start';
import * as terminal from './scenes/terminal';
import * as lane from './scenes/lane';
import * as harness from './scenes/harness';
import * as keyboard from './scenes/keyboard';
import * as folds from './scenes/folds';
import type { SceneModule } from './scenes/types';

// every landing video, in page order; ids are the output file names
export const SCENES = { hero, start, terminal, lane, harness, keyboard, folds } satisfies Record<string, SceneModule>;

export type SceneId = keyof typeof SCENES;
