"use client";

import { Button, SectionHeader, TextInput, ui } from "@minerelay/ui";
import { statusClass } from "@/admin/shared/ui/status";

import { useInvitesPageModel } from "../hooks/use-invites-page-model";

function formatDate(value: string): string {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return value;
  }
}

export function InvitesPage() {
  const {
    serverSlug,
    invites,
    form,
    setForm,
    isBusy,
    status,
    latestInviteLink,
    canSubmit,
    createInvite,
    copyInviteLink,
    revokeInvite,
  } = useInvitesPageModel();

  if (!serverSlug) {
    return (
      <div className="flex flex-col gap-5 max-w-5xl mx-auto w-full">
        <article className={ui.panel}>
          <SectionHeader
            icon={
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[18px]"
              >
                person_add
              </span>
            }
            title="Server Invites"
            description="Invite management is available from server-scoped routes."
          />
          <div className={`${ui.statusBase} ${ui.statusIdle}`}>
            Select a server from the sidebar switcher to manage invites.
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 max-w-7xl mx-auto w-full">
      <article className={ui.panel}>
        <SectionHeader
          icon={
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[18px]"
            >
              person_add
            </span>
          }
          title="Invite Players and Members"
          description={`Server: ${serverSlug}`}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-1">
          <div className={ui.dataItem}>
            <span className={ui.dataLabel}>Invite Type</span>
            <select
              className={ui.selectField}
              value={form.type}
              onChange={(event) => {
                const nextType = event.currentTarget.value as
                  | "username"
                  | "link";
                setForm((current) => ({
                  ...current,
                  type: nextType,
                }));
              }}
            >
              <option value="username">Username Invite</option>
              <option value="link">Single-use Link</option>
            </select>
          </div>

          <div className={ui.dataItem}>
            <span className={ui.dataLabel}>Member Role</span>
            <select
              className={ui.selectField}
              value={form.playerOnly ? "guest" : form.role}
              disabled={form.playerOnly}
              onChange={(event) => {
                const role = event.currentTarget.value as
                  | "guest"
                  | "content_manager"
                  | "server_status_controller"
                  | "admin";
                setForm((current) => ({ ...current, role }));
              }}
            >
              <option value="guest">Guest (read-only)</option>
              <option value="content_manager">Content Manager</option>
              <option value="server_status_controller">
                Server Status Controller
              </option>
              <option value="admin">Admin</option>
            </select>
          </div>
        </div>

        {form.type === "username" ? (
          <div className="mt-4">
            <TextInput
              name="targetUsername"
              label="Target Username"
              placeholder="player_name"
              value={form.targetUsername}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setForm((current) => ({ ...current, targetUsername: value }));
              }}
            />
          </div>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
          <label className={ui.check}>
            <input
              type="checkbox"
              checked={form.playerOnly}
              onChange={(event) => {
                const next = event.currentTarget.checked;
                setForm((current) => ({
                  ...current,
                  playerOnly: next,
                  addAsPlayer: next ? true : current.addAsPlayer,
                }));
              }}
            />
            <span>Player-only access (no admin panel role)</span>
          </label>

          <label className={ui.check}>
            <input
              type="checkbox"
              checked={
                form.playerOnly || form.role === "admin"
                  ? true
                  : form.addAsPlayer
              }
              disabled={form.playerOnly || form.role === "admin"}
              onChange={(event) => {
                const next = event.currentTarget.checked;
                setForm((current) => ({
                  ...current,
                  addAsPlayer: next,
                }));
              }}
            />
            <span>Add to player roster</span>
          </label>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap mt-4">
          <Button
            variant="primary"
            size="md"
            disabled={!canSubmit}
            onClick={() => void createInvite()}
          >
            {isBusy.creating ? "Creating..." : "Create Invite"}
          </Button>
          {latestInviteLink ? (
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="font-mono text-xs text-[var(--color-text-muted)] truncate select-all"
                title={latestInviteLink}
              >
                {latestInviteLink}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void copyInviteLink()}
              >
                Copy Link
              </Button>
            </div>
          ) : null}
        </div>

        {status.text ? (
          <div className={statusClass(status.tone)}>{status.text}</div>
        ) : null}
      </article>

      <article className={ui.panel}>
        <SectionHeader
          icon={
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-[18px]"
            >
              mail
            </span>
          }
          title="Pending Invites"
          description="Invites remain valid until expiration or manual revoke."
        />

        {isBusy.loading ? (
          <div className={`${ui.statusBase} ${ui.statusIdle}`}>
            Loading invites...
          </div>
        ) : invites.length === 0 ? (
          <div className={`${ui.statusBase} ${ui.statusIdle}`}>
            No pending invites for this server.
          </div>
        ) : (
          <div className="grid gap-3">
            {invites.map((invite) => (
              <div
                key={invite.id}
                className="rounded-[var(--radius-md)] border border-[var(--color-line)] bg-black/20 p-4 grid gap-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm">
                    <span className="font-semibold text-white">
                      {invite.type === "username"
                        ? invite.targetUsername || "Username"
                        : "Invite Link"}
                    </span>
                    <span className={`${ui.statusChip} ${ui.statusChipBusy}`}>
                      {invite.type}
                    </span>
                    {invite.playerOnly ? (
                      <span
                        className={`${ui.statusChip} ${ui.statusChipOnline}`}
                      >
                        player-only
                      </span>
                    ) : null}
                  </div>
                  <Button
                    variant="danger-ghost"
                    size="sm"
                    onClick={() => void revokeInvite(invite.id)}
                  >
                    Revoke
                  </Button>
                </div>
                <div className="text-xs text-[var(--color-text-muted)] grid gap-1">
                  <span>Role: {invite.role ?? "none"}</span>
                  <span>
                    Add as player: {invite.addAsPlayer ? "yes" : "no"}
                  </span>
                  <span>Expires: {formatDate(invite.expiresAt)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
