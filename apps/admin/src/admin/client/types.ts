export type AdminMod = {
  kind: "mod";
  name: string;
  provider: "modrinth" | "direct";
  side: "client" | "server" | "both";
  clientSide?: "required" | "optional" | "unsupported";
  serverSide?: "required" | "optional" | "unsupported";
  projectId?: string;
  versionId?: string;
  url: string;
  sha256: string;
  iconUrl?: string;
  slug?: string;
};

export type AdminResourcePack = {
  kind: "resourcepack";
  name: string;
  provider: "modrinth" | "direct";
  projectId?: string;
  versionId?: string;
  url: string;
  sha256: string;
  iconUrl?: string;
  slug?: string;
};

export type AdminShaderPack = {
  kind: "shaderpack";
  name: string;
  provider: "modrinth" | "direct";
  projectId?: string;
  versionId?: string;
  url: string;
  sha256: string;
  iconUrl?: string;
  slug?: string;
};

export type CoreModPolicy = {
  fabricApiProjectId: string;
  fancyMenuProjectId: string;
  modMenuProjectId: string;
  fancyMenuDependencyProjectIds: string[];
  modMenuDependencyProjectIds: string[];
  lockedProjectIds: string[];
  nonRemovableProjectIds: string[];
  rules: {
    fabricApiRequired: true;
    fabricApiVersionEditable: true;
    fancyMenuRequiredWhenEnabled: true;
    modMenuRequired: true;
    fancyMenuEnabled: boolean;
  };
};

export type FancyMenuPayload = {
  enabled: boolean;
  mode: "simple" | "custom";
  playButtonLabel: string;
  hideSingleplayer: boolean;
  hideMultiplayer: boolean;
  hideRealms: boolean;
  customLayoutUrl?: string;
  customLayoutSha256?: string;
};

export type BrandingPayload = {
  logoUrl?: string;
  backgroundUrl?: string;
  newsUrl?: string;
};

export type ExarotonServerPayload = {
  id: string;
  name: string;
  address: string;
  motd: string;
  status: number;
  statusLabel: string;
  players: {
    max: number;
    count: number;
  };
  software: {
    id: string;
    name: string;
    version: string;
  } | null;
  shared: boolean;
};

export type ExarotonStatusPayload = {
  configured: boolean;
  connected: boolean;
  account: {
    name: string | null;
    email: string | null;
  } | null;
  selectedServer: ExarotonServerPayload | null;
  settings: ExarotonSettingsPayload;
  error: string | null;
};

export type ExarotonSettingsPayload = {
  serverStatusEnabled: true;
  modsSyncEnabled: boolean;
  playerCanViewStatus: boolean;
  playerCanViewOnlinePlayers: boolean;
  playerCanStartServer: boolean;
  playerCanStopServer: boolean;
  playerCanRestartServer: boolean;
};

export type BootstrapPayload = {
  needsOnboarding?: boolean;
  server: {
    id: string;
    name: string;
    address: string;
    profileId: string;
  };
  latestProfile: {
    version: number;
    releaseVersion: string;
    minecraftVersion: string;
    loader: string;
    loaderVersion: string;
    mods: AdminMod[];
    resources: AdminResourcePack[];
    shaders: AdminShaderPack[];
    coreModPolicy: CoreModPolicy;
    fancyMenu?: Partial<FancyMenuPayload>;
    branding?: BrandingPayload;
  };
  appSettings: {
    supportedMinecraftVersions: string[];
    supportedPlatforms: string[];
    releaseVersion?: string;
  };
  draft: {
    serverName?: string | null;
    serverAddress?: string | null;
    profileId?: string | null;
    minecraftVersion?: string | null;
    loaderVersion?: string | null;
    mods?: AdminMod[] | null;
    resources?: AdminResourcePack[] | null;
    shaders?: AdminShaderPack[] | null;
    fancyMenu?: Partial<FancyMenuPayload> | null;
    branding?: BrandingPayload | null;
  } | null;
  hasSavedDraft: boolean;
  exaroton: ExarotonStatusPayload;
  fabricVersions?: FabricVersionsPayload | null;
};

export type TenantServerSummary = {
  id: string;
  slug: string;
  name: string;
  address: string;
  isArchived: boolean;
  isPublic: boolean;
  role:
    | "owner"
    | "admin"
    | "content_manager"
    | "server_status_controller"
    | "guest"
    | null;
  isPlayer: boolean;
  playerOnly: boolean;
  systemReadOnly: boolean;
};

export type TenantActiveServer = {
  id: string;
  slug: string;
  name: string;
};

export type TenantActiveServerPayload = {
  activeServer: TenantActiveServer | null;
};

export type TenantCreateServerPayload = {
  id: string;
  slug: string;
  name: string;
  address: string;
};

export type TenantSwitchServerPayload = {
  activeServer: TenantActiveServer;
};

export type ServerInviteType = "username" | "link";
export type ServerInviteRole =
  | "owner"
  | "admin"
  | "content_manager"
  | "server_status_controller"
  | "guest";

export type ServerInviteRecord = {
  id: string;
  serverId: string;
  inviterUserId: string;
  type: ServerInviteType;
  status: "pending" | "accepted" | "revoked" | "expired";
  expiresAt: string;
  tokenHash?: string | null;
  targetUsername?: string | null;
  targetUserId?: string | null;
  role?: ServerInviteRole | null;
  addAsPlayer: boolean;
  playerOnly: boolean;
  createdAt: string;
  acceptedAt?: string | null;
  acceptedByUserId?: string | null;
  revokedAt?: string | null;
};

export type CreateServerInvitePayload = {
  id: string;
  type: ServerInviteType;
  role: ServerInviteRole | null;
  playerOnly: boolean;
  addAsPlayer: boolean;
  expiresAt: string;
  inviteToken: string | null;
};

export type AcceptServerInvitePayload = {
  accepted: boolean;
  serverId: string;
  serverSlug: string | null;
  role: ServerInviteRole | null;
  playerOnly: boolean;
};

export type SystemSettingsPayload = {
  id: string;
  defaultServerLimit: number;
  featureDiscordAutoInviteEnabled: boolean;
  featurePublicServerJoinEnabled: boolean;
  inviteLinkTtlHours: number;
  createdAt: string;
  updatedAt: string;
};

export type AllowlistEntryPayload = {
  id: string;
  emailNormalized: string | null;
  discordUserId: string | null;
  createdByUserId: string | null;
  createdAt: string;
  revokedAt: string | null;
};

export type SystemRoleName = "system_owner" | "support_readonly";

export type SystemRoleAssignmentPayload = {
  id: string;
  userId: string;
  role: SystemRoleName;
  createdByUserId: string | null;
  createdAt: string;
  user: {
    id: string;
    email: string;
    name: string;
    username: string | null;
    displayUsername: string | null;
  };
};

export type SystemUserSearchPayload = {
  id: string;
  email: string;
  name: string;
  username: string | null;
  displayUsername: string | null;
};

export type FabricVersionsPayload = {
  minecraftVersion: string;
  loaders: Array<{ version: string; stable: boolean }>;
  latestStable: string | null;
};

export type SearchResult = {
  projectId: string;
  slug: string;
  title: string;
  description: string;
  author: string;
  iconUrl?: string;
  categories?: string[];
  latestVersion?: string;
  clientSide?: "required" | "optional" | "unsupported";
  serverSide?: "required" | "optional" | "unsupported";
};

export type DependencyAnalysis = {
  projectId: string;
  versionId: string;
  requiresDependencies: boolean;
  requiredDependencies: string[];
  dependencyDetails: Array<{ projectId: string; title: string }>;
};

export type DependencyAnalysisBatchPayload = {
  analysis: Record<string, DependencyAnalysis>;
};

export type InstallModsPayload = {
  primary: AdminMod;
  dependencies: AdminMod[];
  mods: AdminMod[];
};

export type InstallResourcePacksPayload = {
  primary: AdminResourcePack;
  dependencies: AdminResourcePack[];
  resources: AdminResourcePack[];
};

export type InstallShaderPacksPayload = {
  primary: AdminShaderPack;
  dependencies: AdminShaderPack[];
  shaders: AdminShaderPack[];
};

export type ModVersionsPayload = {
  projectId: string;
  projectTitle: string;
  minecraftVersion: string;
  versions: Array<{
    id: string;
    name: string;
    versionType: "release" | "beta" | "alpha";
    publishedAt: string;
  }>;
};

export type SaveSettingsPayload = {
  supportedMinecraftVersions: string[];
  supportedPlatforms: string[];
  releaseVersion: string;
};

export type SaveDraftPayload = {
  server: {
    id: string;
    name: string;
    address: string;
    profileId: string;
  };
  releaseVersion: string;
  draft: BootstrapPayload["draft"];
};

export type PublishPayload = {
  version: number;
  releaseVersion: string;
  bumpType: "major" | "minor" | "patch";
  summary: {
    add: number;
    remove: number;
    update: number;
    keep: number;
  };
  serverModSummary: {
    add: number;
    remove: number;
    update: number;
    keep: number;
    hasChanges: boolean;
  };
  exarotonSync?: ExarotonSyncModsPayload;
};

export type PublishStartPayload = {
  jobId: string;
};

export type PublishProgressStage =
  | "detecting-mod-changes"
  | "getting-mods"
  | "syncing-mods"
  | "done";

export type PublishProgressPayload = {
  stage: PublishProgressStage;
  message: string;
};

export type AdminAuthPayload = {
  success: true;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  refreshExpiresAt: string;
};

export type UploadImagePayload = {
  url: string;
};

export type UploadBundlePayload = {
  url: string;
  sha256: string;
  entryCount: number;
};

export type ConnectExarotonPayload = {
  configured: boolean;
  connected: boolean;
  account: {
    name: string;
    email: string;
    verified: boolean;
    credits: number;
  };
  servers: ExarotonServerPayload[];
  selectedServer: ExarotonServerPayload | null;
  settings: ExarotonSettingsPayload;
};

export type ExarotonServersPayload = {
  servers: ExarotonServerPayload[];
};

export type ExarotonSelectPayload = {
  selectedServer: ExarotonServerPayload;
};

export type ExarotonActionPayload = {
  success: boolean;
  action: "start" | "stop" | "restart";
  selectedServer: ExarotonServerPayload;
};

export type ExarotonSyncModsPayload = {
  attempted: boolean;
  success: boolean;
  message: string;
  summary: {
    add: number;
    remove: number;
    keep: number;
  };
};

export type ExarotonSettingsUpdatePayload = {
  settings: ExarotonSettingsPayload;
};

export type ExarotonStreamStatusPayload = {
  selectedServer: ExarotonServerPayload;
};

export type FancyMenuPreviewAssetRef = {
  token: string;
  id: string;
  contentType: string;
};

export type FancyMenuPreviewModel = {
  source: "simple" | "custom";
  mode: "simple" | "custom";
  serverName: string;
  titleText: string;
  subtitleText: string;
  playButtonLabel: string;
  buttons: Array<{
    key: "singleplayer" | "multiplayer" | "realms" | "play" | "custom";
    label: string;
    visible: boolean;
    primary?: boolean;
  }>;
  backgroundUrl?: string;
  logoUrl?: string;
  notices: string[];
  assetToken?: string;
};

export type FancyMenuPreviewRequest = {
  serverName?: string;
  fancyMenu?: Partial<FancyMenuPayload>;
  branding?: BrandingPayload;
};

export type FancyMenuPreviewPayload = {
  model: FancyMenuPreviewModel;
  expiresAt?: string;
};

export type LauncherPairingClaimIssuePayload = {
  claimId: string;
  pairingToken: string;
  pairingCode: string;
  deepLink: string;
  expiresAt: string;
};

export type LauncherPairingClaimListItem = {
  id: string;
  expiresAt: string;
  issuedAt: string;
  issuedBy: string | null;
  consumedAt: string | null;
  revokedAt: string | null;
  consumedByInstallationId: string | null;
};

export type LauncherTrustResetPayload = {
  resetAt: string;
};
