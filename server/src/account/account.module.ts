import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Account } from './account.entity';
import { Administrator } from './administrator.entity';
import { Token } from './token.entity';
import { User } from './user.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Account, User, Administrator, Token])],
})
export class AccountModule {}
