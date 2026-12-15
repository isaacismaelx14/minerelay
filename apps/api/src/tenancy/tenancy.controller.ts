import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CurrentSession, CurrentUser } from '../auth/current-auth.decorator';
import { BetterAuthSessionGuard } from '../auth/auth-session.guard';
import type {
  AuthenticatedSession,
  AuthenticatedUser,
} from '../auth/auth-request.types';
import {
  AcceptServerInviteDto,
  CreateAccountPairingClaimDto,
  CreateServerDto,
  CreateServerInviteDto,
  SwitchServerDto,
  TransferOwnershipDto,
  UpdateMemberRoleDto,
  UpdateServerArchiveDto,
  UpdateServerVisibilityDto,
} from './tenancy.dto';
import { TenancyService } from './tenancy.service';

@ApiTags('tenancy')
@UseGuards(BetterAuthSessionGuard)
@Controller()
export class TenantServersController {
  constructor(private readonly tenancy: TenancyService) {}

  @Get('/servers')
  listServers(@CurrentUser() user: AuthenticatedUser) {
    return this.tenancy.listServers(user.id);
  }

  @Post('/servers')
  createServer(
    @CurrentUser() user: AuthenticatedUser,
    @Body() payload: CreateServerDto,
  ) {
    return this.tenancy.createServer(user, payload);
  }

  @Get('/servers/active')
  getActiveServer(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentSession() session: AuthenticatedSession,
  ) {
    return this.tenancy.getActiveServer(user, session);
  }

  @Post('/servers/switch')
  switchServer(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentSession() session: AuthenticatedSession,
    @Body() payload: SwitchServerDto,
  ) {
    return this.tenancy.switchActiveServer(user, session, payload);
  }

  @Post('/servers/public/:serverId/join')
  joinPublicServer(
    @CurrentUser() user: AuthenticatedUser,
    @Param('serverId') serverId: string,
  ) {
    return this.tenancy.joinPublicServer(user, serverId);
  }

  @Post('/account/launcher/pairing/claims')
  createAccountPairingClaim(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentSession() session: AuthenticatedSession,
    @Body() payload: CreateAccountPairingClaimDto,
  ) {
    return this.tenancy.createAccountPairingClaim(user, session, payload);
  }

  @Post('/invites/accept')
  acceptInvite(
    @CurrentUser() user: AuthenticatedUser,
    @Body() payload: AcceptServerInviteDto,
  ) {
    return this.tenancy.acceptInvite(user, payload);
  }
}

@ApiTags('tenancy')
@UseGuards(BetterAuthSessionGuard)
@Controller('/s/:serverSlug')
export class TenantScopedController {
  constructor(private readonly tenancy: TenancyService) {}

  @Get('/overview')
  getOverview(
    @Param('serverSlug') serverSlug: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancy.getServerOverview(serverSlug, user.id);
  }

  @Get('/members')
  listMembers(
    @Param('serverSlug') serverSlug: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.tenancy.listServerMembers(serverSlug, user.id);
  }

  @Patch('/members/:userId/role')
  updateMemberRole(
    @Param('serverSlug') serverSlug: string,
    @Param('userId') userId: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() payload: UpdateMemberRoleDto,
  ) {
    return this.tenancy.updateMemberRole(serverSlug, actor, userId, payload);
  }

  @Delete('/players/:userId')
  removePlayer(
    @Param('serverSlug') serverSlug: string,
    @Param('userId') userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.tenancy.removePlayer(serverSlug, actor, userId);
  }

  @Post('/ownership/transfer')
  transferOwnership(
    @Param('serverSlug') serverSlug: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() payload: TransferOwnershipDto,
  ) {
    return this.tenancy.transferOwnership(serverSlug, actor, payload);
  }

  @Patch('/settings/public')
  updateVisibility(
    @Param('serverSlug') serverSlug: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() payload: UpdateServerVisibilityDto,
  ) {
    return this.tenancy.updateServerVisibility(serverSlug, actor, payload);
  }

  @Patch('/archive')
  updateArchiveStatus(
    @Param('serverSlug') serverSlug: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() payload: UpdateServerArchiveDto,
  ) {
    return this.tenancy.updateArchiveStatus(serverSlug, actor, payload);
  }

  @Post('/invites')
  createInvite(
    @Param('serverSlug') serverSlug: string,
    @CurrentUser() actor: AuthenticatedUser,
    @Body() payload: CreateServerInviteDto,
  ) {
    return this.tenancy.createInvite(serverSlug, actor, payload);
  }

  @Get('/invites')
  listInvites(
    @Param('serverSlug') serverSlug: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.tenancy.listInvites(serverSlug, actor.id);
  }

  @Delete('/invites/:inviteId')
  revokeInvite(
    @Param('serverSlug') serverSlug: string,
    @Param('inviteId') inviteId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.tenancy.revokeInvite(serverSlug, actor.id, inviteId);
  }

  @Post('/discord/auto-invite/:userId/retry')
  retryDiscordAutoInvite(
    @Param('serverSlug') serverSlug: string,
    @Param('userId') userId: string,
    @CurrentUser() actor: AuthenticatedUser,
  ) {
    return this.tenancy.retryDiscordAutoInvite(serverSlug, actor, userId);
  }
}
