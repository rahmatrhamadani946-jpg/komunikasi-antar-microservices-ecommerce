import { Injectable, Logger, NotFoundException, ConflictException } from '@nestjs/common';
import { ReduceStockDto } from './dto/reduce-stock.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { UserClientService } from '../user-client/user-client.service';
import { plainToInstance } from 'class-transformer';
export interface Product {
  id: number;
  name: string;
  slug: string;
  price: number;
  stock: number;
  description?: string;
  createdBy: number;
  createdAt: Date;
}
@Injectable()
export class ProductsService {
  private products: Product[] = [
    {
      id: 1,
      name: 'Laptop',
      slug: 'laptop',
      price: 15000000,
      stock: 10,
      description: 'Laptop gaming',
      createdBy: 1,
      createdAt: new Date(),
    },
  ];
  private nextId = 2;
  private readonly logger = new Logger(ProductsService.name);
  private readonly stockReductions = new Map<
    string,
    { productId: number; quantity: number; remainingStock: number }
  >();

  constructor(private readonly userClientService: UserClientService) {}

  async findAll(): Promise<ProductResponseDto[]> {
    return Promise.all(this.products.map((p) => this.withCreator(p)));
  }

  async findOne(id: number): Promise<ProductResponseDto> {
    return this.withCreator(this.getProduct(id));
  }

  /** Data stok untuk Order Service, sengaja tidak bergantung pada User Service. */
  getStock(id: number) {
    const { name, price, stock } = this.getProduct(id);
    return { id, name, price, stock };
  }

  async create(createProductDto: CreateProductDto): Promise<ProductResponseDto> {
    await this.assertUserExists(createProductDto.createdBy);
    const product: Product = {
      id: this.nextId++,
      ...createProductDto,
      createdAt: new Date(),
    };
    this.products.push(product);
    this.logger.log(`Produk ${product.id} dibuat oleh user ${product.createdBy}`);
    return this.toResponse(product);
  }

  async update(id: number, updateProductDto: UpdateProductDto): Promise<ProductResponseDto> {
    this.getProduct(id);
    if (updateProductDto.createdBy !== undefined) {
      await this.assertUserExists(updateProductDto.createdBy);
    }
    // Ambil ulang setelah await agar tidak menimpa perubahan stok yang terjadi bersamaan
    const product = this.getProduct(id);
    Object.assign(product, updateProductDto);
    return this.toResponse(product);
  }

  // Tanpa await di antara cek dan pengurangan, sehingga aman dari race condition
  reduceStock(id: number, { quantity, orderId }: ReduceStockDto) {
    const previous = this.stockReductions.get(orderId);
    if (previous) {
      if (previous.productId !== id || previous.quantity !== quantity) {
        throw new ConflictException(`orderId ${orderId} sudah dipakai untuk permintaan lain`);
      }
      this.logger.warn(`orderId ${orderId} sudah diproses, stok tidak dikurangi lagi`);
      return previous;
    }

    const product = this.getProduct(id);
    if (product.stock < quantity) {
      throw new ConflictException(
        `Stok tidak mencukupi. Tersedia ${product.stock}, diminta ${quantity}`,
      );
    }
    product.stock -= quantity;
    const result = { productId: id, quantity, remainingStock: product.stock };
    this.stockReductions.set(orderId, result);
    this.logger.log(`Stok produk ${id} dikurangi ${quantity}, sisa ${product.stock}`);
    return result;
  }

  async remove(id: number): Promise<void> {
    this.getProduct(id);
    this.products = this.products.filter((p) => p.id !== id);
  }

  private getProduct(id: number): Product {
    const product = this.products.find((p) => p.id === id);
    if (!product) {
      throw new NotFoundException(`Produk dengan ID ${id} tidak ditemukan`);
    }
    return product;
  }

  private async assertUserExists(userId: number): Promise<void> {
    // Error 503/504 dari UserClientService diteruskan apa adanya
    const { user } = await this.userClientService.findUserById(userId);
    if (!user) {
      throw new NotFoundException(`User dengan ID ${userId} tidak ditemukan`);
    }
  }

  // Saat menampilkan produk, gangguan User Service tidak boleh menggagalkan respons
  private async withCreator(product: Product): Promise<ProductResponseDto> {
    const response = this.toResponse(product);
    try {
      const { user, source } = await this.userClientService.findUserById(product.createdBy);
      response.creator = user;
      response.creatorSource = source;
    } catch (error) {
      this.logger.warn(`Detail user tidak tersedia: ${(error as Error).message}`);
      response.creator = null;
      response.creatorSource = 'unavailable';
    }
    return response;
  }

  private toResponse(product: Product): ProductResponseDto {
    return plainToInstance(ProductResponseDto, product, { excludeExtraneousValues: true });
  }
}
