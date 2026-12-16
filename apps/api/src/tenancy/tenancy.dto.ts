import {
  ServerInvitationType,
  ServerMemberRole,
  SystemRole,
} from '@prisma/client';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateIf,
} from 'class-validator';

export class CreateServerDto {
  @IsString()
  name!: string;

  @IsString()
  address!: string;

  @IsOptional()
  @IsString()
  slug?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  allowedMinecraftVersions?: string[];
}

export class SwitchServerDto {
  @IsString()
  serverSlug!: string;
}

export class CreateAccountPairingClaimDto {
  @IsOptional()
  @IsString()
  serverSlug?: string;

  @IsOptional()
  @IsString()
  apiBaseUrl?: string;
}

export class AcceptServerInviteDto {
  @IsOptional()
  @IsUUID()
  invitationId?: string;

  @IsOptional()
  @IsString()
  token?: string;
}

export class CreateServerInviteDto {
  @IsOptional()
  @IsEnum(ServerInvitationType)
  type?: ServerInvitationType;

  @ValidateIf(
    (value: CreateServerInviteDto) =>
      (value.type ?? ServerInvitationType.username) ===
      ServerInvitationType.username,
  )
  @IsString()
  targetUsername?: string;

  @IsOptional()
  @IsEnum(ServerMemberRole)
  role?: ServerMemberRole;

  @IsOptional()
  @IsBoolean()
  addAsPlayer?: boolean;

  @IsOptional()
  @IsBoolean()
  playerOnly?: boolean;
}

export class UpdateMemberRoleDto {
  @IsOptional()
  @IsEnum(ServerMemberRole)
  role?: ServerMemberRole;

  @IsOptional()
  @IsBoolean()
  addAsPlayer?: boolean;
}

export class TransferOwnershipDto {
  @IsUUID()
  targetUserId!: string;
}

export class UpdateServerVisibilityDto {
  @IsBoolean()
  isPublic!: boolean;
}

export class UpdateServerArchiveDto {
  @IsBoolean()
  isArchived!: boolean;
}

export class UpdateSystemSettingsDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(500)
  defaultServerLimit?: number;

  @IsOptional()
  @IsBoolean()
  featureDiscordAutoInviteEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  featurePublicServerJoinEnabled?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(24 * 30)
  inviteLinkTtlHours?: number;
}

export class CreateAllowlistEntryDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  discordUserId?: string;
}

export class UpdateUserSystemRoleDto {
  @IsString()
  userId!: string;

  @IsEnum(SystemRole)
  role!: SystemRole;
}
