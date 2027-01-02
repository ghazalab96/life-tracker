import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailModule } from '../email/email.module';
import { Account } from './account.entity';
import { Administrator } from './administrator.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RegistrationValidator } from './registration.validator';
import { SessionAuth } from './session-auth.provider';
import { SessionErrorFilter } from './session-error.filter';
import { SessionController } from './session.controller';
import { Session } from './session.entity';
import { SessionStore } from './session.store';
import { Token } from './token.entity';
import { User } from './user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Account, User, Administrator, Token, Session]),
    EmailModule,
  ],
  controllers: [AuthController, SessionController],
  providers: [
    AuthService,
    RegistrationValidator,
    SessionStore,
    SessionAuth,
    // For the whole app: every endpoint that needs a login answers the same.
    { provide: APP_FILTER, useClass: SessionErrorFilter },
  ],
})
export class AccountModule {}
