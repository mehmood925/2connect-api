import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { ResponseInterceptor } from 'src/common/interceptors/response.interceptor';
import { AppModule } from 'src/app.module';
import { LoggerService } from 'src/common/logger/logger.service';
import { GlobalExceptionFilter } from 'src/common/filters/global-exception.filter';

async function bootstrap() {
  try {
    const app = await NestFactory.create(AppModule, {
      bufferLogs: true,
    });

    app.enableCors({
      origin: '*',
      methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
      allowedHeaders: ['Content-Type', 'Accept', 'Authorization'],
      credentials: true,
    });

    const configService = app.get(ConfigService);
    const logger = app.get(LoggerService);

    app.useLogger(logger);

    app.setGlobalPrefix(configService.get('API_PREFIX', 'api'));
    app.enableVersioning({
      type: VersioningType.URI,
      defaultVersion: configService.get('API_VERSION', '1'),
    });

    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );

    app.useGlobalFilters(new GlobalExceptionFilter(logger));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.use(cookieParser());

    const swaggerConfig = new DocumentBuilder()
      .setTitle('Reciprocity API')
      .setDescription('Reciprocity Backend API Documentation')
      .setVersion('1.0')
      .addCookieAuth('access_token')
      .addBearerAuth()
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        defaultModelsExpandDepth: -1,
        defaultModelExpandDepth: 0,
      },
    });

    const port = parseInt(configService.get('PORT', '3000'), 10);

    process.on('uncaughtException', (error) => {
      console.log(`Uncaught Exception: ${error.message}`, error.stack);
    });
    process.on('unhandledRejection', (reason, promise) => {
      console.log(`Unhandled Rejection: ${reason}`);
    });
    
    await app.listen(port);
  } catch (error) {
    console.error('Failed to start application:', error);
    process.exit(1);
  }
}

bootstrap().catch(error => {
  console.error('Bootstrap error:', error);
  process.exit(1);
});
