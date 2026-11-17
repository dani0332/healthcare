import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { ContentBlocksService } from './content-blocks.service';
import { resolveLocale } from './locales';

/**
 * Unauthenticated reads of published content.
 *
 * Only `published` bodies are ever returned — drafts live in a separate column that this
 * controller never touches, so a half-finished edit to the privacy policy cannot leak.
 *
 * `?locale=` selects the language. Anything unrecognised resolves to English rather than
 * erroring: this is a public route reached by crawlers and stale links, where a 400 would
 * turn a cosmetic problem into a broken page.
 */
@ApiTags('content')
@Controller('content')
export class ContentPublicController {
  constructor(private readonly contentBlocksService: ContentBlocksService) {}

  @Get()
  listPublished(@Query('locale') locale?: string) {
    return this.contentBlocksService.listPublished(resolveLocale(locale));
  }

  @Get(':slug')
  async getBlock(@Param('slug') slug: string, @Query('locale') locale?: string) {
    // A missing block is not an error: the page renders its built-in copy instead.
    return { block: await this.contentBlocksService.getPublished(slug, resolveLocale(locale)) };
  }
}
