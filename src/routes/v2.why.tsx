import { createFileRoute } from "@tanstack/react-router";
import { searchHead } from "@/v2/pageHead";
import Why from "@/v2/pages/Why";

export const Route = createFileRoute("/v2/why")({
  head: () => searchHead("/why"),
  component: Why,
});
