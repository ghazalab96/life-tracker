import { AuthenticationModule } from '@nestjs/authentication';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ThrottlerModule, minutes } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountModule } from './account/account.module';
import { sessionOptions } from './account/session.options';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { ApplicationTrackerModule } from './application-tracker/application-tracker.module';
import { ENV_FILE_PATH, type Env, validateEnv } from './config/env';
import { databaseOptions } from './database/database-options';
import { EmailModule } from './email/email.module';
import { TrackerCoreModule } from './tracker-core/tracker-core.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ENV_FILE_PATH,
      validate: validateEnv,
    }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        ...databaseOptions({
          DB_HOST: config.get('DB_HOST', { infer: true }),
          DB_PORT: config.get('DB_PORT', { infer: true }),
          DB_NAME: config.get('DB_NAME', { infer: true }),
          DB_USER: config.get('DB_USER', { infer: true }),
          DB_PASSWORD: config.get('DB_PASSWORD', { infer: true }),
        }),
        autoLoadEntities: true,
      }),
    }),
    // Its global guard: every endpoint needs a login unless it is marked with
    // @Authenticate({ optional: true }).
    AuthenticationModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        session: sessionOptions(config.get('APP_URL', { infer: true })),
      }),
    }),
    // Counters in memory, for RateLimitGuard. There is no global guard: only
    // handlers with the guard have a limit, and @Throttle sets its own.
    ThrottlerModule.forRoot([{ limit: 10, ttl: minutes(1) }]),
    AccountModule,
    EmailModule,
    TrackerCoreModule,
    ApplicationTrackerModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
