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
@Injectable()
export class UserClientService {
    private readonly logger = new Logger(UserClientService.name);
    private readonly userServiceUrl = 'http://localhost:3001';
    constructor(private readonly httpService: HttpService) { }
    async findUserById(userId: number): Promise<UserData | null> {
        try {
            this.logger.log(`Memanggil User Service untuk user ID: ${userId}`);
            const response = await firstValueFrom(
                this.httpService.get<UserData>(`/users/${userId}`),
            );
            this.logger.log(`User Service merespons dengan status: ${response.status}`);
            return response.data;
        } catch (error) {
            const axiosError = error as AxiosError;
            if (axiosError.response?.status === 404) {
                this.logger.warn(`User dengan ID ${userId} tidak ditemukan`);
                return null;
            }
            if (axiosError.code === 'ECONNREFUSED') {
                this.logger.error('User Service tidak dapat dihubungi');
                throw new HttpException(
                    'User Service sedang tidak tersedia',
                    HttpStatus.SERVICE_UNAVAILABLE,
                );
            }
            if (axiosError.code === 'ECONNABORTED') {
                this.logger.error('Request ke User Service timeout');
                throw new HttpException(
                    'User Service timeout',
                    HttpStatus.GATEWAY_TIMEOUT,
                );
            }
            this.logger.error(`Error saat memanggil User Service: ${axiosError.message}`);
            throw new HttpException(
                'Gagal berkomunikasi dengan User Service',
                HttpStatus.BAD_GATEWAY,
            );
        }
    }
    async validateUserExists(userId: number): Promise<boolean> {
        const user = await this.findUserById(userId);
        return user !== null;
    }
}