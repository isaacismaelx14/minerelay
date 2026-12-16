type SyncAnnouncementInput = {
  isSyncing: boolean;
  phase: string;
  percent: number;
  unknownTotal: boolean;
};

// Progress changes on every downloaded chunk; announcing in 25% steps keeps
// screen readers informed without reading out a stream of numbers.
export function syncAnnouncement({
  isSyncing,
  phase,
  percent,
  unknownTotal,
}: SyncAnnouncementInput): string {
  if (!isSyncing) return "";
  if (phase === "committing") return "Applying changes";
  if (unknownTotal) return "Downloading mods";
  const step = Math.min(75, Math.floor(Math.max(0, percent) / 25) * 25);
  return `Downloading mods, ${step}%`;
}

export function SyncAnnouncer(props: SyncAnnouncementInput) {
  return (
    <p className="sr-only" role="status" aria-live="polite">
      {syncAnnouncement(props)}
    </p>
  );
}
