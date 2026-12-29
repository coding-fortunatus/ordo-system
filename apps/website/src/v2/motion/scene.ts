import { SCENE_QUERIES, type SceneName } from "./sceneQueries";

/**
 * Runs a Home scroll scene on a section. The animation library is fetched
 * only when the scene can play, so nobody else downloads it.
 */
export function playScene(section: HTMLElement, name: SceneName, onStage?: (stage: number) => void) {
  const query = window.matchMedia(SCENE_QUERIES[name]);
  const start = async () => {
    if (!query.matches) return;
    query.removeEventListener("change", start);
    const { scenes } = await import("./scenes");
    scenes[name](section, onStage);
  };
  query.addEventListener("change", start);
  void start();
}
