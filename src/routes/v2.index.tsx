import { createFileRoute } from "@tanstack/react-router";
import Foundations from "@/v2/pages/Foundations";

export const Route = createFileRoute("/v2/")({
  component: Foundations,
});
