import { IsInt, IsNotEmpty, IsOptional, IsPositive, IsString } from 'class-validator';

export class CreateOrderDto {
  @IsInt()
  @IsPositive()
  readonly productId: number;

  @IsInt()
  @IsPositive()
  readonly quantity: number;

  // Kirim ulang dengan requestId yang sama jika respons sebelumnya timeout
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  readonly requestId?: string;
}
