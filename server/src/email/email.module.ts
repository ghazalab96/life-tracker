import { Module } from '@nestjs/common';
import { EMAIL_SERVICE } from './email.service';
import { SmtpEmailAdapter } from './smtp-email.adapter';

@Module({
  providers: [{ provide: EMAIL_SERVICE, useClass: SmtpEmailAdapter }],
  exports: [EMAIL_SERVICE],
})
export class EmailModule {}
