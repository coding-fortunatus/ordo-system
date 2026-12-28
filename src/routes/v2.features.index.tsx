import { createFileRoute } from "@tanstack/react-router";
import { MODULES_HEAD } from "@/v2/content/modules";
import { pageHead } from "@/v2/pageHead";
import Modules from "@/v2/pages/Modules";

export const Route = createFileRoute("/v2/features/")({
  head: () => pageHead("Modules", MODULES_HEAD.lead),
  component: Modules,
});
