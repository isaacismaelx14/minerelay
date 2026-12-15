import { InviteAcceptPage } from "@/admin/features/invites/components/invite-accept-page";

export const dynamic = "force-dynamic";

export default async function InviteAcceptRoute({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  return <InviteAcceptPage token={token} />;
}
