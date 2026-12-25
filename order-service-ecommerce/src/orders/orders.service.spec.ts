import { OrdersService } from './orders.service';
import type { ProductClientService } from '../product-client/product-client.service';

describe('OrdersService', () => {
  const getStock = vi.fn();
  const reduceStock = vi.fn();
  let service: OrdersService;

  beforeEach(() => {
    getStock.mockReset().mockResolvedValue({ id: 1, name: 'Laptop', price: 100, stock: 5 });
    reduceStock.mockReset().mockResolvedValue({ remainingStock: 3 });
    service = new OrdersService({ getStock, reduceStock } as unknown as ProductClientService);
  });

  it('membuat order dan mengurangi stok', async () => {
    const order = await service.create({ productId: 1, quantity: 2 });
    expect(order.totalPrice).toBe(200);
    expect(reduceStock).toHaveBeenCalledWith(1, 2, order.id);
  });

  it('menolak order bila stok kurang', async () => {
    await expect(service.create({ productId: 1, quantity: 9 })).rejects.toMatchObject({ status: 409 });
    expect(reduceStock).not.toHaveBeenCalled();
  });

  it('requestId sama tidak membuat order kedua', async () => {
    const dto = { productId: 1, quantity: 2, requestId: 'abc' };
    await service.create(dto);
    await service.create(dto);
    expect(reduceStock).toHaveBeenCalledTimes(1);
  });
});
