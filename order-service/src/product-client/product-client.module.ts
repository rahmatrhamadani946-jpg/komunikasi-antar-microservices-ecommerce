import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ProductClientService } from './product-client.service';

@Module({
  imports: [
    HttpModule.register({
      baseURL: process.env.PRODUCT_SERVICE_URL ?? 'http://localhost:3002',
      timeout: Number(process.env.HTTP_TIMEOUT_MS ?? 5000),
      proxy: false,
    }),
  ],
  providers: [ProductClientService],
  exports: [ProductClientService],
})
export class ProductClientModule {}
