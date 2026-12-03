import { Module } from '@nestjs/common';

import { ReschedulesController } from './reschedules.controller';
import { ReschedulesService } from './reschedules.service';

@Module({
  controllers: [ReschedulesController],
  providers: [ReschedulesService],
  exports: [ReschedulesService],
})
export class ReschedulesModule {}
