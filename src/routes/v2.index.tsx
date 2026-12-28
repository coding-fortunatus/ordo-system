import { createFileRoute } from "@tanstack/react-router";
import { HERO } from "@/v2/content/home";
import { QUESTIONS } from "@/v2/content/questions";
import { OPENING_SCRIPT } from "@/v2/motion/opening";
import { pageHead, questionsData } from "@/v2/pageHead";
import Home from "@/v2/pages/Home";

export const Route = createFileRoute("/v2/")({
  head: () => ({
    ...pageHead("Ordo | Examination planning, from timetable to seat", HERO.lead),
    scripts: [{ children: OPENING_SCRIPT }, questionsData(QUESTIONS)],
  }),
  component: Home,
});
