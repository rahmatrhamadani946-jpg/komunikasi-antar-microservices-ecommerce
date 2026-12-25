import { Expose } from 'class-transformer';
import type { UserData } from '../../user-client/user-client.service';

export class ProductResponseDto {
  @Expose()
  readonly id: number;

  @Expose()
  readonly name: string;

  @Expose()
  readonly slug: string;

  @Expose()
  readonly price: number;

  @Expose()
  readonly stock: number;

  @Expose()
  readonly description?: string;

  @Expose()
  readonly createdBy: number;

  // Diisi dari User Service saat produk ditampilkan
  creator?: UserData | null;
  creatorSource?: 'live' | 'cache' | 'unavailable';
}
