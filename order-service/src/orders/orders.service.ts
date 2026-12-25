import { Injectable, ConflictException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ProductClientService } from '../product-client/product-client.service';
import { CreateOrderDto } from './dto/create-order.dto';

export interface Order {
  id: string;
  productId: number;
  productName: string;
  quantity: number;
  totalPrice: number;
  createdAt: Date;
}

@Injectable()
export class OrdersService {
  private readonly orders = new Map<string, Order>();

  constructor(private readonly productClient: ProductClientService) {}

  async create({ productId, quantity, requestId }: CreateOrderDto): Promise<Order> {
    const id = requestId ?? randomUUID();
    const existing = this.findExisting(id, productId, quantity);
    if (existing) return existing;

    // 1. Validasi produk dan stok
    const product = await this.productClient.getStock(productId);
    // Jika klien mengirim requestId, pengurangan sebelumnya mungkin sudah terjadi,
    // jadi keputusan stok diserahkan ke Product Service (idempoten)
    if (!requestId && product.stock < quantity) {
      throw new ConflictException(
        `Stok tidak mencukupi. Tersedia ${product.stock}, diminta ${quantity}`,
      );
    }

    // 2. Kurangi stok; order hanya dibuat bila langkah ini berhasil
    await this.productClient.reduceStock(productId, quantity, id);

    const duplicate = this.findExisting(id, productId, quantity);
    if (duplicate) return duplicate;
    const order: Order = {
      id,
      productId,
      productName: product.name,
      quantity,
      totalPrice: product.price * quantity,
      createdAt: new Date(),
    };
    this.orders.set(id, order);
    return order;
  }

  findAll(): Order[] {
    return [...this.orders.values()];
  }

  findOne(id: string): Order {
    const order = this.orders.get(id);
    if (!order) throw new NotFoundException(`Order ${id} tidak ditemukan`);
    return order;
  }

  private findExisting(id: string, productId: number, quantity: number): Order | undefined {
    const order = this.orders.get(id);
    if (order && (order.productId !== productId || order.quantity !== quantity)) {
      throw new ConflictException(`requestId ${id} sudah dipakai untuk order lain`);
    }
    return order;
  }
}
