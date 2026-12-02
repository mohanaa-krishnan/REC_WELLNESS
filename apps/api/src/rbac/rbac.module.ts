import { Global, Module } from '@nestjs/common';

import { AccessPolicyService } from './access-policy.service';

/** Guards (JwtAuthGuard, PermissionsGuard) are registered globally via APP_GUARD in AppModule. */
@Global()
@Module({
  providers: [AccessPolicyService],
  exports: [AccessPolicyService],
})
export class RbacModule {}
