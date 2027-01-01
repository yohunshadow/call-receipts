import { TokenDesk } from "@/components/TokenDesk";

export default async function TokenPage({
  params,
  searchParams,
}: {
  params: Promise<{ mint: string }>;
  searchParams: Promise<{ demo?: string }>;
}) {
  const { mint } = await params;
  const demo = (await searchParams).demo === "1";
  return <TokenDesk mint={mint} demo={demo} />;
}
