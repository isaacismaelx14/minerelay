import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  ParseEnumPipe,
  UseGuards,
} from '@nestjs/common';
import { SystemRole } from '@prisma/client';
import { ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/current-auth.decorator';
import { BetterAuthSessionGuard } from '../auth/auth-session.guard';
import type { AuthenticatedUser } from '../auth/auth-request.types';
import {
  CreateAllowlistEntryDto,
  UpdateSystemSettingsDto,
  UpdateUserSystemRoleDto,
} from './tenancy.dto';
import { SystemAdminService } from './system-admin.service';

@ApiTags('system')
@UseGuards(BetterAuthSessionGuard)
@Controller('/system')
export class SystemAdminController {
  constructor(private readonly system: SystemAdminService) {}

  @Get('/settings')
  async getSettings(@CurrentUser() user: AuthenticatedUser) {
    await this.system.ensureSystemReader(user.id);
    return this.system.getSettings();
  }

  @Patch('/settings')
  updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body() payload: UpdateSystemSettingsDto,
  ) {
    return this.system.updateSettings(user.id, payload);
  }

  @Get('/allowlist')
  listAllowlist(@CurrentUser() user: AuthenticatedUser) {
    return this.system.listAllowlist(user.id);
  }

  @Post('/allowlist')
  createAllowlistEntry(
    @CurrentUser() user: AuthenticatedUser,
    @Body() payload: CreateAllowlistEntryDto,
  ) {
    return this.system.createAllowlistEntry(user.id, payload);
  }

  @Delete('/allowlist/:entryId')
  revokeAllowlistEntry(
    @CurrentUser() user: AuthenticatedUser,
    @Param('entryId') entryId: string,
  ) {
    return this.system.revokeAllowlistEntry(user.id, entryId);
  }

  @Post('/roles')
  assignRole(
    @CurrentUser() user: AuthenticatedUser,
    @Body() payload: UpdateUserSystemRoleDto,
  ) {
    return this.system.assignSystemRole(user.id, payload);
  }

  @Delete('/roles/:userId/:role')
  revokeRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId') userId: string,
    @Param('role', new ParseEnumPipe(SystemRole)) role: SystemRole,
  ) {
    return this.system.revokeSystemRole(user.id, { userId, role });
  }

  @Get('/roles')
  listRoles(@CurrentUser() user: AuthenticatedUser) {
    return this.system.listSystemRoles(user.id);
  }

  @Get('/users')
  searchUsers(
    @CurrentUser() user: AuthenticatedUser,
    @Query('query') query = '',
  ) {
    return this.system.searchUsers(user.id, query);
  }
}
