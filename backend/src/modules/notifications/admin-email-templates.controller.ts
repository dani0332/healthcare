import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { CurrentAdmin } from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/roles.decorator';
import { AdminPermissionsGuard } from '../../common/guards/roles.guard';
import { ADMIN_PASSPORT_STRATEGY } from '../admin-auth/admin-auth.constants';
import { AdminSessionUser } from '../admin-auth/admin-auth.types';
import { EmailTemplateService } from './email-template.service';

class TemplateSectionDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  heading?: string;

  @ApiProperty()
  @IsString()
  @MaxLength(4000)
  body!: string;
}

export class UpdateEmailTemplateDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  subject!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  heading!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  intro!: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  actionText!: string;

  @ApiProperty()
  @IsString()
  @MaxLength(2000)
  footerNote!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  preheader?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(200)
  greeting?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  legalNote?: string;

  @ApiPropertyOptional({ type: [TemplateSectionDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TemplateSectionDto)
  sections?: TemplateSectionDto[];

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  signOff?: string[];
}

/**
 * Editing the wording of system emails from the admin console.
 *
 * Both guards on every route, as elsewhere in the console. Reading and writing are separate
 * permissions, and writing is granted only to roles that already publish content: a
 * reworded password-reset email is a ready-made phishing message sent from the real domain,
 * which is a different risk from editing a marketing page.
 *
 * There is no route for creating or deleting a template. The set of emails the platform
 * sends is a property of the code, and an admin cannot invent one — `DELETE` here means
 * "discard my edits and go back to the wording that ships", not "remove this email".
 */
@ApiTags('admin-email-templates')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY), AdminPermissionsGuard)
@Controller('admin/email-templates')
export class AdminEmailTemplatesController {
  constructor(private readonly templates: EmailTemplateService) {}

  @Get()
  @RequirePermissions('email_templates.read')
  list() {
    return this.templates.listForAdmin();
  }

  @Get(':key')
  @RequirePermissions('email_templates.read')
  get(@Param('key') key: string) {
    return this.templates.getForAdmin(key);
  }

  /**
   * Renders a candidate against sample values without saving it, so the wording can be
   * checked before it is the one customers receive.
   */
  @Post(':key/preview')
  @RequirePermissions('email_templates.read')
  preview(@Param('key') key: string, @Body() dto: UpdateEmailTemplateDto) {
    return this.templates.preview(key, dto);
  }

  @Put(':key')
  @RequirePermissions('email_templates.write')
  update(@CurrentAdmin() admin: AdminSessionUser, @Param('key') key: string, @Body() dto: UpdateEmailTemplateDto) {
    return this.templates.update(key, dto, { adminId: admin.id, email: admin.email });
  }

  /** Discards the override. The template returns to the wording that ships in code. */
  @Delete(':key')
  @RequirePermissions('email_templates.write')
  reset(@Param('key') key: string) {
    return this.templates.resetToDefault(key);
  }
}
