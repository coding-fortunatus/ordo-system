import { createFileRoute, notFound } from "@tanstack/react-router";

/** Any other address: shows the site's own not-found page, with a 404. */
export const Route = createFileRoute("/_site/$")({
  loader: () => {
    throw notFound();
  },
});
