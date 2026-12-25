import { Injectable, Logger, HttpException, HttpStatus } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
import { AxiosError } from 'axios';

export interface UserData {
  id: number;
  name: string;
  email: string;
  role: string;
}

export interface UserLookup {
  user: UserData | null;
  source: 'live' | 'cache';
}

// Format respons User Service (dibungkus TransformInterceptor)
interface ApiResponse<T> {
  statusCode: number;
  message: string;
  data: T;
}

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 200;
const TIMEOUT_CODES = ['ECONNABORTED', 'ETIMEDOUT'];
const CONNECTION_CODES = ['ECONNREFUSED', 'ECONNRESET', 'ENOTFOUND', 'EAI_AGAIN'];

@Injectable()
export class UserClientService {
  private readonly logger = new Logger(UserClientService.name);
  private readonly cache = new Map<number, { user: UserData; cachedAt: number }>();
  private readonly cacheTtlMs = Number(process.env.USER_CACHE_TTL_MS ?? 300_000);

  constructor(private readonly httpService: HttpService) {}

  async findUserById(userId: number): Promise<UserLookup> {
    try {
      const user = await this.getWithRetry(userId);
      this.cache.set(userId, { user, cachedAt: Date.now() });
      return { user, source: 'live' };
    } catch (error) {
      const axiosError = error as AxiosError;

      if (axiosError.response?.status === 404) {
        this.cache.delete(userId); // user sudah tidak ada, cache tidak berlaku
        this.logger.warn(`User dengan ID ${userId} tidak ditemukan`);
        return { user: null, source: 'live' };
      }

      const exception = this.toHttpException(axiosError);
      const cached = this.cache.get(userId);
      const unavailable =
        exception.getStatus() === HttpStatus.SERVICE_UNAVAILABLE ||
        exception.getStatus() === HttpStatus.GATEWAY_TIMEOUT;

      if (unavailable && cached && Date.now() - cached.cachedAt < this.cacheTtlMs) {
        this.logger.warn(`FALLBACK: memakai data cache untuk user ID ${userId}`);
        return { user: cached.user, source: 'cache' };
      }

      this.logger.error(`Gagal: ${exception.message} (HTTP ${exception.getStatus()})`);
      throw exception;
    }
  }

  /** Dipakai health check: satu kali percobaan, tanpa cache. */
  async ping(): Promise<{ status: 'up' | 'down'; responseTimeMs: number; error?: string }> {
    const start = Date.now();
    try {
      this.logger.log('REQUEST  GET /users (health check)');
      const response = await firstValueFrom(
        this.httpService.get('/users', { timeout: 2000 }),
      );
      this.logger.log(`RESPONSE ${response.status} GET /users`);
      return { status: 'up', responseTimeMs: Date.now() - start };
    } catch (error) {
      const axiosError = error as AxiosError;
      const reason = axiosError.code ?? axiosError.message;
      this.logger.error(`Health check User Service gagal: ${reason}`);
      return { status: 'down', responseTimeMs: Date.now() - start, error: reason };
    }
  }

  private async getWithRetry(userId: number): Promise<UserData> {
    const url = `/users/${userId}`;
    for (let attempt = 1; ; attempt++) {
      const start = Date.now();
      try {
        this.logger.log(`REQUEST  GET ${url} (percobaan ${attempt}/${MAX_ATTEMPTS})`);
        const response = await firstValueFrom(
          this.httpService.get<ApiResponse<UserData>>(url),
        );
        this.logger.log(`RESPONSE ${response.status} GET ${url} (${Date.now() - start} ms)`);
        return response.data.data;
      } catch (error) {
        const axiosError = error as AxiosError;
        const reason = axiosError.response?.status ?? axiosError.code;
        this.logger.warn(`RESPONSE ${reason} GET ${url} (${Date.now() - start} ms)`);
        if (attempt >= MAX_ATTEMPTS || !this.isRetryable(axiosError)) throw error;
        await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
      }
    }
  }

  // Hanya gangguan sementara yang diulang; error 4xx tidak akan berubah hasilnya
  private isRetryable(error: AxiosError): boolean {
    if (error.response) return [502, 503, 504].includes(error.response.status);
    return [...TIMEOUT_CODES, ...CONNECTION_CODES].includes(error.code ?? '');
  }

  private toHttpException(error: AxiosError): HttpException {
    const status = error.response?.status;
    if (TIMEOUT_CODES.includes(error.code ?? '') || status === 504) {
      return new HttpException('User Service timeout', HttpStatus.GATEWAY_TIMEOUT);
    }
    if (CONNECTION_CODES.includes(error.code ?? '') || status === 503) {
      return new HttpException(
        'User Service sedang tidak tersedia',
        HttpStatus.SERVICE_UNAVAILABLE,
      );
    }
    return new HttpException('Gagal berkomunikasi dengan User Service', HttpStatus.BAD_GATEWAY);
  }
}
