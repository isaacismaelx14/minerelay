"use client";

import {
  Button,
  Card,
  SectionHeader,
  TextInput,
  ToggleSwitch,
  ui,
} from "@minerelay/ui";
import { statusClass } from "@/admin/shared/ui/status";

import { useSystemPageModel } from "../hooks/use-system-page-model";

export function SystemPage() {
  const {
    canRead,
    settings,
    setSettings,
    allowlist,
    roleAssignments,
    userSearchQuery,
    setUserSearchQuery,
    userSearchResults,
    selectedUserId,
    setSelectedUserId,
    newAllowlist,
    setNewAllowlist,
    isBusy,
    status,
    saveSettings,
    addAllowlistEntry,
    revokeAllowlistEntry,
    searchUsers,
    assignSystemRole,
    revokeSystemRole,
  } = useSystemPageModel();

  if (!canRead) {
    return (
      <div className="flex flex-col gap-5 max-w-5xl mx-auto w-full">
        <Card className="p-8 border-red-500/20 bg-red-500/5">
          <SectionHeader
            icon={
              <span
                aria-hidden="true"
                className="material-symbols-outlined text-[20px] text-red-400"
              >
                lock
              </span>
            }
            title="Access Restricted"
            description="System controls are restricted to administrators with specific system roles."
          />
          <div className="mt-4 p-4 rounded-lg bg-red-500/10 text-red-200 text-sm border border-red-500/20">
            {status.text ||
              "You do not have permission to access system controls. Please contact a system owner."}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-8 max-w-7xl mx-auto w-full animate-[fadeIn_0.4s_ease-out]">
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-bold text-white tracking-tight">
          System Administration
        </h1>
        <p className="text-[var(--color-text-muted)]">
          Manage global settings, allowlists, and system-level permissions.
        </p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_400px] gap-8">
        <div className="flex flex-col gap-8">
          {/* Global Settings */}
          <Card className="p-6">
            <SectionHeader
              icon={
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-emerald-400"
                >
                  settings
                </span>
              }
              title="Global System Configuration"
              description="Configure limits and global feature toggles for the entire platform."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-6">
              <TextInput
                name="defaultServerLimit"
                label="Default Server Limit"
                value={settings.defaultServerLimit}
                onChange={(event) =>
                  setSettings((c) => ({
                    ...c,
                    defaultServerLimit: event.currentTarget.value,
                  }))
                }
              />
              <TextInput
                name="inviteLinkTtlHours"
                label="Invite Link TTL (hours)"
                value={settings.inviteLinkTtlHours}
                onChange={(event) =>
                  setSettings((c) => ({
                    ...c,
                    inviteLinkTtlHours: event.currentTarget.value,
                  }))
                }
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
              <div className="rounded-xl border border-[var(--color-line)] bg-white/[0.02] p-4 hover:bg-white/[0.04] transition-colors">
                <div className="flex items-center justify-between gap-4">
                  <div className="grid gap-1">
                    <span className="text-sm font-semibold text-white">
                      Discord Auto-invite
                    </span>
                    <span className="text-xs text-[var(--color-text-muted)]">
                      Global gate for Discord guild auto-invite features.
                    </span>
                  </div>
                  <ToggleSwitch
                    enabled={settings.featureDiscordAutoInviteEnabled}
                    onChange={(next) =>
                      setSettings((c) => ({
                        ...c,
                        featureDiscordAutoInviteEnabled: next,
                      }))
                    }
                  />
                </div>
              </div>

              <div className="rounded-xl border border-[var(--color-line)] bg-white/[0.02] p-4 hover:bg-white/[0.04] transition-colors">
                <div className="flex items-center justify-between gap-4">
                  <div className="grid gap-1">
                    <span className="text-sm font-semibold text-white">
                      Public Join Behavior
                    </span>
                    <span className="text-xs text-[var(--color-text-muted)]">
                      Enables hidden public join behavior in the backend.
                    </span>
                  </div>
                  <ToggleSwitch
                    enabled={settings.featurePublicServerJoinEnabled}
                    onChange={(next) =>
                      setSettings((c) => ({
                        ...c,
                        featurePublicServerJoinEnabled: next,
                      }))
                    }
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end mt-8 pt-6 border-t border-[var(--color-line)]">
              <Button
                variant="primary"
                size="md"
                disabled={isBusy.loading || isBusy.saving}
                onClick={() => void saveSettings()}
                className="min-w-[160px]"
              >
                {isBusy.saving ? "Saving Changes..." : "Save Settings"}
              </Button>
            </div>
          </Card>

          {/* Role Management */}
          <Card className="p-6">
            <SectionHeader
              icon={
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-blue-400"
                >
                  admin_panel_settings
                </span>
              }
              title="System Roles"
              description="Manage users with platform-wide administrative access."
            />

            <div className="mt-6 flex flex-col gap-6">
              <div className="flex gap-3 items-end">
                <div className="flex-1">
                  <TextInput
                    name="userSearchQuery"
                    label="Search Users to Assign Roles"
                    placeholder="Search by email, name, or username..."
                    value={userSearchQuery}
                    onChange={(event) =>
                      setUserSearchQuery(event.currentTarget.value)
                    }
                  />
                </div>
                <Button
                  variant="outline"
                  size="md"
                  disabled={isBusy.searchingUsers}
                  onClick={() => void searchUsers()}
                >
                  {isBusy.searchingUsers ? "Searching..." : "Search"}
                </Button>
              </div>

              {userSearchResults.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-4 rounded-xl bg-white/[0.02] border border-[var(--color-line)]">
                  {userSearchResults.map((user) => (
                    <label
                      key={user.id}
                      className={[
                        "flex items-center gap-4 p-3 rounded-lg border transition-all cursor-pointer",
                        selectedUserId === user.id
                          ? "bg-blue-500/10 border-blue-500/40"
                          : "bg-black/20 border-[var(--color-line)] hover:border-white/20",
                      ].join(" ")}
                    >
                      <input
                        type="radio"
                        name="selectedRoleTarget"
                        className="w-4 h-4 accent-blue-500"
                        checked={selectedUserId === user.id}
                        onChange={() => setSelectedUserId(user.id)}
                      />
                      <div className="grid min-w-0">
                        <span className="text-sm font-semibold text-white truncate">
                          {user.displayUsername || user.username || user.name}
                        </span>
                        <span className="text-[0.7rem] text-[var(--color-text-muted)] truncate">
                          {user.email}
                        </span>
                      </div>
                    </label>
                  ))}
                </div>
              )}

              {selectedUserId && (
                <div className="flex items-center gap-3 p-4 rounded-xl bg-blue-500/5 border border-blue-500/20 animate-[slideDown_0.2s_ease-out]">
                  <span className="text-xs font-medium text-blue-300">
                    Grant role to selected user:
                  </span>
                  <div className="flex gap-2 ml-auto">
                    <Button
                      variant="primary"
                      size="xs"
                      disabled={isBusy.assigningRole}
                      onClick={() => void assignSystemRole("system_owner")}
                    >
                      System Owner
                    </Button>
                    <Button
                      variant="outline"
                      size="xs"
                      disabled={isBusy.assigningRole}
                      onClick={() => void assignSystemRole("support_readonly")}
                    >
                      Support Readonly
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid gap-3">
                <h3 className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-widest mt-2">
                  Current Assignments
                </h3>
                {roleAssignments.length === 0 ? (
                  <div className="py-8 text-center rounded-xl border border-dashed border-[var(--color-line)] text-[var(--color-text-muted)] text-sm">
                    No active system role assignments.
                  </div>
                ) : (
                  <div className="grid gap-3">
                    {roleAssignments.map((assignment) => (
                      <div
                        key={assignment.id}
                        className="flex items-center justify-between p-4 rounded-xl bg-white/[0.02] border border-[var(--color-line)] group hover:border-white/10 transition-colors"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500/20 to-indigo-500/20 border border-blue-500/10 flex items-center justify-center text-blue-300 font-bold">
                            {(
                              assignment.user.displayUsername ||
                              assignment.user.name ||
                              "U"
                            )
                              .charAt(0)
                              .toUpperCase()}
                          </div>
                          <div className="grid">
                            <span className="text-sm font-bold text-white">
                              {assignment.user.displayUsername ||
                                assignment.user.username ||
                                assignment.user.name}
                            </span>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-[0.7rem] text-[var(--color-text-muted)]">
                                {assignment.user.email}
                              </span>
                              <span className="w-1 h-1 rounded-full bg-white/10" />
                              <span
                                className={[
                                  "text-[0.7rem] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider",
                                  assignment.role === "system_owner"
                                    ? "bg-emerald-500/10 text-emerald-400"
                                    : "bg-blue-500/10 text-blue-400",
                                ].join(" ")}
                              >
                                {assignment.role.replace("_", " ")}
                              </span>
                            </div>
                          </div>
                        </div>
                        <Button
                          variant="danger-ghost"
                          size="sm"
                          disabled={isBusy.revokingRole}
                          onClick={() =>
                            void revokeSystemRole(
                              assignment.userId,
                              assignment.role,
                            )
                          }
                          className="opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          Revoke
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>

        <aside className="flex flex-col gap-8">
          {/* Allowlist */}
          <Card className="p-6">
            <SectionHeader
              icon={
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-amber-400"
                >
                  verified_user
                </span>
              }
              title="Signup Allowlist"
              description="Beta-gate platform access."
            />

            <div className="mt-6 flex flex-col gap-4">
              <TextInput
                name="allowlistEmail"
                label="Email"
                placeholder="user@example.com"
                value={newAllowlist.email}
                onChange={(event) =>
                  setNewAllowlist((c) => ({
                    ...c,
                    email: event.currentTarget.value,
                  }))
                }
              />
              <TextInput
                name="allowlistDiscordUserId"
                label="Discord User ID"
                placeholder="123456789..."
                value={newAllowlist.discordUserId}
                onChange={(event) =>
                  setNewAllowlist((c) => ({
                    ...c,
                    discordUserId: event.currentTarget.value,
                  }))
                }
              />
              <Button
                variant="outline"
                size="md"
                disabled={isBusy.adding}
                onClick={() => void addAllowlistEntry()}
                className="w-full mt-2"
              >
                {isBusy.adding ? "Adding Entry..." : "Add to Allowlist"}
              </Button>
            </div>

            <div className="mt-8 flex flex-col gap-3">
              <h3 className="text-xs font-bold text-[var(--color-text-muted)] uppercase tracking-widest">
                Active Entries
              </h3>
              {allowlist.length === 0 ? (
                <div className="py-6 text-center text-[var(--color-text-muted)] text-xs italic">
                  No active entries.
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-[400px] overflow-y-auto pr-1 [scrollbar-width:thin]">
                  {allowlist.map((entry) => (
                    <div
                      key={entry.id}
                      className="p-3 rounded-lg bg-black/20 border border-[var(--color-line)] group flex items-center justify-between gap-3"
                    >
                      <div className="grid min-w-0">
                        {entry.emailNormalized && (
                          <span className="text-xs font-medium text-white truncate">
                            {entry.emailNormalized}
                          </span>
                        )}
                        {entry.discordUserId && (
                          <span className="text-[0.7rem] text-[var(--color-text-muted)] truncate">
                            ID: {entry.discordUserId}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => void revokeAllowlistEntry(entry.id)}
                        className="text-[var(--color-text-muted)] hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                        title="Revoke entry"
                      >
                        <span
                          aria-hidden="true"
                          className="material-symbols-outlined text-[16px]"
                        >
                          close
                        </span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Status Message */}
          {status.text && (
            <div
              className={[
                "p-4 rounded-xl border animate-[slideIn_0.3s_ease-out]",
                status.tone === "ok"
                  ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                  : status.tone === "error"
                    ? "bg-red-500/10 border-red-500/20 text-red-300"
                    : "bg-blue-500/10 border-blue-500/20 text-blue-300",
              ].join(" ")}
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="material-symbols-outlined text-[18px] shrink-0 mt-0.5"
                >
                  {status.tone === "ok"
                    ? "check_circle"
                    : status.tone === "error"
                      ? "error"
                      : "info"}
                </span>
                <span className="text-sm font-medium">{status.text}</span>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
