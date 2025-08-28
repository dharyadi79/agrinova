import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import { EnvironmentLoggerService } from './config/environment-logger.service';
import * as cookieParser from 'cookie-parser';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const configService = app.get(ConfigService);
  const port = configService.get('PORT', 3001);
  const apiPrefix = configService.get('API_PREFIX', 'api/v1');

  // Initialize environment logger and log environment information
  const envLogger = new EnvironmentLoggerService(configService);
  envLogger.logEnvironmentInfo();
  envLogger.logConfigurationValidation();

  // Cookie parser middleware
  const cookieSecret = configService.get('COOKIE_SECRET', 'agrinova-cookie-secret-key');
  app.use(cookieParser(cookieSecret));

  // CORS
  const corsOrigin = configService.get('CORS_ORIGIN', 'http://localhost:3000');
  const corsCredentials = configService.get('CORS_CREDENTIALS', 'true') === 'true';
  
  app.enableCors({
    origin: corsOrigin.split(',').map(origin => origin.trim()),
    credentials: corsCredentials,
    methods: configService.get('CORS_METHODS', 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS'),
  });

  // Global prefix
  app.setGlobalPrefix(apiPrefix);

  // Global validation pipe
  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  }));

  // Swagger documentation
  const config = new DocumentBuilder()
    .setTitle('Agrinova API')
    .setDescription(`
# 🌴 Agrinova - Digital Palm Oil Management System

Sistem digital panen & gate check kebun sawit dengan dukungan **offline-first**.

## 🏗️ Arsitektur
- **Mobile Apps (React Native)**: Offline-first dengan SQLite untuk Mandor, Asisten, Satpam
- **API Server (NestJS)**: REST API, Auth, Workflow, Gate Check dengan PostgreSQL
- **Web Dashboard (Next.js)**: Monitoring, Approval Workflow, Reporting dengan realtime updates

## 👥 User Roles
- **Super Admin**: System-wide management
- **Company Admin**: Company-level administration
- **Area Manager**: Multi-company oversight
- **Manager**: Multi-estate management  
- **Asisten**: Multi-division approval workflow
- **Mandor**: Harvest data input
- **Satpam**: Gate check operations

## 🔐 Authentication Features
- JWT-based authentication with refresh tokens
- Multi-device support with device management
- Biometric authentication for mobile
- Two-factor authentication (TOTP, SMS, Email)
- Offline-first authentication with sync
- Session management and security monitoring

## 📱 Key Features
- **Offline-First**: Full offline capability with automatic sync
- **Multi-Assignment**: Users can be assigned to multiple estates/divisions/companies
- **Realtime Updates**: WebSocket-based notifications and updates
- **Advanced Security**: Comprehensive audit trails and security monitoring
- **Role-Based Access**: Hierarchical permission system
- **Mobile Optimized**: Native mobile app integration
`)
    .setVersion('1.0.0')
    .addBearerAuth({
      type: 'http',
      scheme: 'bearer',
      bearerFormat: 'JWT',
      name: 'Authorization',
      description: 'Enter JWT token',
      in: 'header',
    })
    .addServer(`http://localhost:${port}`, 'Development Server')
    .addTag('Authentication', 'User authentication and authorization')
    .addTag('Harvest Management', 'Palm oil harvest data management')
    .addTag('Health Check', 'System health and monitoring')
    .addTag('Companies', 'Company management')
    .addTag('Security', 'Security events and monitoring')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('docs', app, document, {
    customSiteTitle: 'Agrinova API Documentation',
    customCssUrl: 'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/4.18.0/swagger-ui.css',
    customJs: [
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/4.18.0/swagger-ui-bundle.js',
      'https://cdnjs.cloudflare.com/ajax/libs/swagger-ui/4.18.0/swagger-ui-standalone-preset.js',
    ],
  });

  await app.listen(port);
  
  console.log(`🚀 Agrinova API Server running on http://localhost:${port}`);
  console.log(`📚 API Prefix: /${apiPrefix}`);
  console.log(`📖 API Documentation: http://localhost:${port}/docs`);
}

bootstrap().catch((error) => {
  console.error('❌ Failed to start server:', error);
  process.exit(1);
});