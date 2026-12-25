import {
  Controller, Get, Post, Put, Delete,
  Param, Body, HttpCode, HttpStatus,
  UseInterceptors, ParseIntPipe
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { ProductResponseDto } from './dto/product-response.dto';
import { ReduceStockDto } from './dto/reduce-stock.dto';
import { TransformInterceptor } from '../common/interceptors/transform.interceptor';
@Controller('products')
@UseInterceptors(TransformInterceptor)
export class ProductsController {
  constructor(private readonly productsService: ProductsService) { }
  @Get()
  async findAll(): Promise<ProductResponseDto[]> {
    return this.productsService.findAll();
  }
  @Get(':id')
  async findOne(@Param('id', ParseIntPipe) id: number): Promise<ProductResponseDto> {
    return this.productsService.findOne(id);
  }
  @Get(':id/stock')
  getStock(@Param('id', ParseIntPipe) id: number) {
    return this.productsService.getStock(id);
  }
  @Post(':id/reduce-stock')
  @HttpCode(HttpStatus.OK)
  reduceStock(@Param('id', ParseIntPipe) id: number, @Body() dto: ReduceStockDto) {
    return this.productsService.reduceStock(id, dto);
  }
  @Post()
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() createProductDto: CreateProductDto): Promise<ProductResponseDto> {
    return this.productsService.create(createProductDto);
  }
  @Put(':id')
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() updateProductDto: UpdateProductDto,
  ): Promise<ProductResponseDto> {
    return this.productsService.update(id, updateProductDto);
  }
  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async remove(@Param('id', ParseIntPipe) id: number): Promise<void> {
    return this.productsService.remove(id);
  }
}