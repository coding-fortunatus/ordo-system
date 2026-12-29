/*
 * When each Home scene is pinned and driven by scrolling: only with movement
 * allowed and a screen tall enough to hold it. Otherwise the section keeps
 * its normal height and shows its finished picture. The same conditions are
 * written out in styles/home.css; change them together.
 */
const pinned = (height: number) => `(prefers-reduced-motion: no-preference) and (min-height: ${height}px)`;

export const SCENE_QUERIES = {
  hero: pinned(600),
  hall: pinned(640),
  stepBack: pinned(700),
};

export type SceneName = keyof typeof SCENE_QUERIES;
