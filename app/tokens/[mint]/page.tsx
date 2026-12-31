import { TokenDesk } from "@/components/TokenDesk";

export default async function TokenPage({
  params,
}: {
  params: Promise<{ mint: string }>;
}) {
  const { mint } = await params;
  return <TokenDesk mint={mint} />;
}
