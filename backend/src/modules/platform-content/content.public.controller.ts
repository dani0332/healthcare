import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ContentBlocksService } from './content-blocks.service';

/**
 * Unauthenticated reads of published content.
 *
 * Only `published` bodies are ever returned — drafts live in a separate column that this
 * controller never touches, so a half-finished edit to the privacy policy cannot leak.
 */
@ApiTags('content')
@Controller('content')
export class ContentPublicController {
  constructor(private readonly contentBlocksService: ContentBlocksService) {}

  @Get()
  listPublished() {
    return this.contentBlocksService.listPublished();
  }

  @Get(':slug')
  async getBlock(@Param('slug') slug: string) {
    // A missing block is not an error: the page renders its built-in copy instead.
    return { block: await this.contentBlocksService.getPublished(slug) };
  }
}
