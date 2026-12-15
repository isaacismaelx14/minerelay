import { PrismaService } from './prisma.service';

describe('PrismaService', () => {
  it('disconnects from the database when the app shuts down', async () => {
    const $disconnect = jest.fn().mockResolvedValue(undefined);

    await PrismaService.prototype.onModuleDestroy.call({ $disconnect });

    expect($disconnect).toHaveBeenCalledTimes(1);
  });
});
