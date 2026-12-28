import { createFileRoute } from "@tanstack/react-router";
import Home from "@/v2/pages/Home";

export const Route = createFileRoute("/v2/")({
  component: Home,
});
