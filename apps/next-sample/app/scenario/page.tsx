import { notFound } from "next/navigation";
import { renderCamo } from "../../lib/camo-ssr";
import { galleryPage } from "../../lib/gallery";

export const dynamic = "force-dynamic";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ name?: string; skin?: string; scheme?: string }>;
}) {
  const { name = "", skin = "minimal", scheme = "light" } = await searchParams;
  const template = galleryPage(name, skin, scheme);
  if (template === null) notFound();
  const html = await renderCamo(template);
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
