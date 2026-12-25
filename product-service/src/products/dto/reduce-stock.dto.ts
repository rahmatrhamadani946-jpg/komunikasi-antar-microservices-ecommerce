import { IsInt, IsNotEmpty, IsPositive, IsString } from 'class-validator';

export class ReduceStockDto {
  @IsInt()
  @IsPositive()
  readonly quantity: number;

  // Kunci idempotensi: retry dengan orderId sama tidak mengurangi stok dua kali
  @IsString()
  @IsNotEmpty()
  readonly orderId: string;
}
