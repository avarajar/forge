import { loadFont as loadBricolage } from '@remotion/google-fonts/BricolageGrotesque';
import { loadFont as loadOnest } from '@remotion/google-fonts/Onest';
import { loadFont as loadDotGothic } from '@remotion/google-fonts/DotGothic16';
import { loadFont as loadJetBrains } from '@remotion/google-fonts/JetBrainsMono';

// loaded once at import so every render waits for the same faces
const serif = loadBricolage('normal', { weights: ['500', '600', '700'], subsets: ['latin'] }).fontFamily;
const sans = loadOnest('normal', { weights: ['400', '500', '600'], subsets: ['latin'] }).fontFamily;
const pixel = loadDotGothic('normal', { weights: ['400'], subsets: ['latin'] }).fontFamily;
const mono = loadJetBrains('normal', { weights: ['400', '500'], subsets: ['latin'] }).fontFamily;

export const fonts = {
  serif: `'${serif}', '${sans}', sans-serif`,
  sans: `'${sans}', -apple-system, 'Helvetica Neue', sans-serif`,
  pixel: `'${pixel}', '${mono}', monospace`,
  mono: `'${mono}', ui-monospace, Menlo, monospace`,
};
