import { useEffect, useRef } from "react";
import { SCENE_QUERIES, type SceneName } from "./sceneQueries";

/**
 * Runs a Home scroll scene on a section. The animation library is fetched
 * only when the scene can play, so nobody else downloads it. `onStage` must
 * be stable, such as a state setter.
 */
export function useScene<T extends HTMLElement>(name: SceneName, onStage?: (stage: number) => void) {
  const ref = useRef<T>(null);

  useEffect(() => {
    const query = window.matchMedia(SCENE_QUERIES[name]);
    let stop: (() => void) | undefined;
    let left = false;
    const start = async () => {
      if (!query.matches) return;
      query.removeEventListener("change", start);
      const { scenes } = await import("./scenes");
      if (!left && ref.current) stop = scenes[name](ref.current, onStage);
    };
    query.addEventListener("change", start);
    void start();
    return () => {
      left = true;
      query.removeEventListener("change", start);
      stop?.();
    };
  }, [name, onStage]);

  return ref;
}
