import { Test } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { UserClientService } from './user-client.service';

const user = { id: 1, name: 'Administrator', email: 'admin@example.com', role: 'admin' };
const ok = () => of({ status: 200, data: { data: user } });
const fail = (code?: string, status?: number) =>
  throwError(() => ({ code, response: status ? { status } : undefined }));

describe('UserClientService', () => {
  const get = vi.fn();
  let service: UserClientService;

  beforeEach(async () => {
    get.mockReset();
    const module = await Test.createTestingModule({
      providers: [UserClientService, { provide: HttpService, useValue: { get } }],
    }).compile();
    service = module.get(UserClientService);
  });

  it('mengambil data user dari respons yang dibungkus', async () => {
    get.mockImplementation(ok);
    expect(await service.findUserById(1)).toEqual({ user, source: 'live' });
  });

  it('404: mengembalikan null tanpa retry', async () => {
    get.mockImplementation(() => fail('ERR_BAD_REQUEST', 404));
    expect((await service.findUserById(9)).user).toBeNull();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it('503 setelah 3 kali percobaan saat koneksi ditolak', async () => {
    get.mockImplementation(() => fail('ECONNREFUSED'));
    await expect(service.findUserById(1)).rejects.toMatchObject({ status: 503 });
    expect(get).toHaveBeenCalledTimes(3);
  });

  it('504 saat timeout', async () => {
    get.mockImplementation(() => fail('ECONNABORTED'));
    await expect(service.findUserById(1)).rejects.toMatchObject({ status: 504 });
  });

  it('memakai cache saat User Service mati', async () => {
    get.mockImplementationOnce(ok).mockImplementation(() => fail('ECONNREFUSED'));
    await service.findUserById(1);
    expect(await service.findUserById(1)).toEqual({ user, source: 'cache' });
  });
});
