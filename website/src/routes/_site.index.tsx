import { createFileRoute } from "@tanstack/react-router";
import { QUESTIONS } from "@/v2/content/questions";
import { OPENING_SCRIPT } from "@/v2/motion/opening";
import { companyData, questionsData, searchHead } from "@/v2/pageHead";
import Home from "@/v2/pages/Home";

export const Route = createFileRoute("/_site/")({
  head: () => ({
    ...searchHead("/"),
    scripts: [{ children: OPENING_SCRIPT }, companyData(), questionsData(QUESTIONS)],
  }),
  component: Home,
});
