import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AxiosError, AxiosRequestConfig } from 'axios';

export interface ProductStock {
  id: number;
  name: string;
  price: number;
  stock: number;
}

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 200;
const TIMEOUT_CODES = ['ECONNABORTED', 'ETIMEDOUT'];
const CONNECTION_CODES = ['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN'];

@Injectable()
export class ProductClientService {
  private readonly logger = new Logger(ProductClientService.name);

  constructor(private readonly httpService: HttpService) {}

  getStock(productId: number): Promise<ProductStock> {
    return this.request({ method: 'GET', url: `/products/${productId}/stock` });
  }

  // POST ini aman diulang karena Product Service mengenali orderId yang sama
  reduceStock(productId: number, quantity: number, orderId: string) {
    return this.request<{ remainingStock: number }>({
      method: 'POST',
      url: `/products/${productId}/reduce-stock`,
      data: { quantity, orderId },
    });
  }

  private async request<T>(config: AxiosRequestConfig): Promise<T> {
    const label = `${config.method} ${config.url}`;
    for (let attempt = 1; ; attempt++) {
      const start = Date.now();
      try {
        const body = config.data ? ` body=${JSON.stringify(config.data)}` : '';
        this.logger.log(`REQUEST  ${label}${body} (percobaan ${attempt}/${MAX_ATTEMPTS})`);
        const response = await firstValueFrom(
          this.httpService.request<{ data: T }>(config),
        );
        this.logger.log(`RESPONSE ${response.status} ${label} (${Date.now() - start} ms)`);
        return response.data.data;
      } catch (error) {
        const axiosError = error as AxiosError<{ message?: string }>;
        const reason = axiosError.response?.status ?? axiosError.code;
        this.logger.warn(`RESPONSE ${reason} ${label} (${Date.now() - start} ms)`);
        if (attempt >= MAX_ATTEMPTS || !this.isRetryable(axiosError)) {
          throw this.toHttpException(axiosError);
        }
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
      }
    }
  }

  private isRetryable(error: AxiosError): boolean {
    if (error.response) return [502, 503, 504].includes(error.response.status);
    return [...TIMEOUT_CODES, ...CONNECTION_CODES].includes(error.code ?? '');
  }

  private toHttpException(error: AxiosError<{ message?: string }>): HttpException {
    const status = error.response?.status;
    // Error bisnis (404 produk, 409 stok) diteruskan ke klien
    if (status && [400, 404, 409].includes(status)) {
      return new HttpException(error.response?.data?.message ?? 'Permintaan ditolak', status);
    }
    if (TIMEOUT_CODES.includes(error.code ?? '') || status === 504) {
      return new HttpException('Product Service timeout', HttpStatus.GATEWAY_TIMEOUT);
    }
    if (CONNECTION_CODES.includes(error.code ?? '') || status === 503) {
      return new HttpException(
        'Product Service sedang tidak tersedia',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return new HttpException('Gagal berkomunikasi dengan Product Service', HttpStatus.BAD_GATEWAY);
  }
}
