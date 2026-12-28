import { createFileRoute } from "@tanstack/react-router";
import { OPENING_SCRIPT } from "@/v2/motion/opening";
import Home from "@/v2/pages/Home";

export const Route = createFileRoute("/v2/")({
  head: () => ({ scripts: [{ children: OPENING_SCRIPT }] }),
  component: Home,
});
