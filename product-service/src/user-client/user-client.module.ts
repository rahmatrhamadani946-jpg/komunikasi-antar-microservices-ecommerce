import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { UserClientService } from './user-client.service';

@Module({
  imports: [
    HttpModule.register({
      baseURL: process.env.USER_SERVICE_URL ?? 'http://localhost:3001',
      timeout: Number(process.env.HTTP_TIMEOUT_MS ?? 5000),
      maxRedirects: 5,
      proxy: false, // komunikasi internal, tidak lewat proxy sistem
    }),
  ],
  providers: [UserClientService],
  exports: [UserClientService],
})
export class UserClientModule {}
