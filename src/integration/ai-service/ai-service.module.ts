import { Global, Module } from '@nestjs/common';
import { loadAIServiceConfig } from './config/ai-service.config';
import { AIServiceHttpClient } from './services/http.service';
import { HttpModule } from '@nestjs/axios';
import { AIUserService } from './services/user.service';
import { AIServiceFacade } from './ai-service.facade';

/**
 * AIServiceModule
 * ---------------
 * Global module that provides AI service integration throughout the application.
 * This module is marked as @Global() so you don't need to import it in every module.
 *
 * Architecture:
 * - AIServiceConfig: Configuration management
 * - AIServiceHttpClient: Low-level HTTP communication
 * - AIUserService: User operations business logic
 * - AIServiceFacade: Unified interface for all AI operations
 *
 * Usage:
 * ```typescript
 * constructor(private readonly aiService: AIServiceFacade) {}
 * ```
 */
@Global()
@Module({
  imports: [HttpModule],
  providers: [
    {
      provide: 'AI_SERVICE_CONFIG',
      useFactory: loadAIServiceConfig,
    },
    {
      provide: AIServiceHttpClient,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-argument
      useFactory: config => new AIServiceHttpClient(config),
      inject: ['AI_SERVICE_CONFIG'],
    },
    AIUserService,
    AIServiceFacade,
  ],
  exports: [AIServiceFacade],
})
export class AIServiceModule {}
