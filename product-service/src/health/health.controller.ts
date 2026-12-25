import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import type { Response } from 'express';
import { UserClientService } from '../user-client/user-client.service';

@Controller('health')
export class HealthController {
  constructor(private readonly userClientService: UserClientService) {}

  @Get()
  async check(@Res({ passthrough: true }) res: Response) {
    const userService = await this.userClientService.ping();
    const healthy = userService.status === 'up';
    res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);
    return {
      status: healthy ? 'ok' : 'degraded',
      service: 'product-service',
      dependencies: { userService },
      timestamp: new Date().toISOString(),
    };
  }
}
