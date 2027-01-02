import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailModule } from '../email/email.module';
import { Account } from './account.entity';
import { Administrator } from './administrator.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { RegistrationValidator } from './registration.validator';
import { Token } from './token.entity';
import { User } from './user.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Account, User, Administrator, Token]),
    EmailModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, RegistrationValidator],
})
export class AccountModule {}
