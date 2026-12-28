/** Title and description for one page's route. */
export function pageHead(title: string, description: string) {
  return {
    meta: [{ title: title.includes("Ordo") ? title : `${title} | Ordo` }, { name: "description", content: description }],
  };
}
