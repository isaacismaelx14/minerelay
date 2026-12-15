import type { ReactNode } from "react";
import { redirect } from "next/navigation";

import { AdminConsolePage } from "@/admin/client/admin.client";
import { readServerBootstrapResult } from "@/admin/server/bootstrap.server";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params?: Promise<{ serverSlug?: string }>;
}>) {
  const resolvedParams = params ? await params : undefined;
  const scopedServerSlug = resolvedParams?.serverSlug;
  const {
    payload: initialBootstrap,
    isRscTransition,
    authState,
  } = await readServerBootstrapResult(scopedServerSlug);

  if (!isRscTransition && authState === "unauthorized") {
    redirect("/login");
  }

  return (
    <>
      <AdminConsolePage initialBootstrap={initialBootstrap}>
        {children}
      </AdminConsolePage>
    </>
  );
}
