import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import type { AdminContext, AdminRequest, ParseAdmin } from '../application/admin-request.js';
import type { AdminStore } from '../application/admin-store.js';
import { getAdminAuditLogs } from '../application/get-admin-audit-logs.js';
import { getAdminMobileConfig } from '../application/get-admin-mobile-config.js';
import {
  cancelAdminAnnouncement,
  createAdminAnnouncement,
  getAdminAnnouncements,
  publishAdminAnnouncement,
} from '../application/manage-announcements.js';
import { getAdminUser, getAdminUsers, setAdminUserStatus } from '../application/manage-users.js';
import { updateAdminMobileConfig } from '../application/update-admin-mobile-config.js';
import {
  parseAdminCancelAnnouncement,
  parseAdminCreateAnnouncement,
  parseAdminGetAnnouncements,
  parseAdminGetAuditLogs,
  parseAdminGetMobileConfig,
  parseAdminGetUser,
  parseAdminGetUsers,
  parseAdminPublishAnnouncement,
  parseAdminSetUserStatus,
  parseAdminUpdateMobileConfig,
} from './admin-requests.js';

export interface AdminCallableDependencies
  extends CallableDependencies, Pick<AdminContext, 'readAuthRecords' | 'newAnnouncementId'> {
  /** Built on first use, after the environment check has passed. */
  readonly adminStore: () => AdminStore;
}

export function buildAdminCallables(dependencies: AdminCallableDependencies) {
  // App Check enforcement stays off until its own dev gate (PDD-06 10.1).
  const options = { region: 'us-central1', enforceAppCheck: false };
  const { now: clock, readAuthRecords, newAnnouncementId } = dependencies;

  const callable = <TInput, TData>(
    functionName: string,
    parse: (data: unknown) => AdminRequest<TInput>,
    useCase: (context: AdminContext, parse: ParseAdmin<TInput>) => Promise<TData>,
  ) =>
    onCall(options, (request: CallableRequest<unknown>) =>
      runCallable(functionName, request, dependencies, (identity, data) => {
        const store = dependencies.adminStore();
        const context = { store, identity, clock, readAuthRecords, newAnnouncementId };
        return useCase(context, () => parse(data));
      }),
    );

  return {
    adminGetUsers: callable('adminGetUsers', parseAdminGetUsers, getAdminUsers),
    adminGetUser: callable('adminGetUser', parseAdminGetUser, getAdminUser),
    adminSetUserStatus: callable('adminSetUserStatus', parseAdminSetUserStatus, setAdminUserStatus),
    adminGetMobileConfig: callable(
      'adminGetMobileConfig',
      parseAdminGetMobileConfig,
      ({ store, identity }, parse) => getAdminMobileConfig(store, identity, parse),
    ),
    adminUpdateMobileConfig: callable(
      'adminUpdateMobileConfig',
      parseAdminUpdateMobileConfig,
      updateAdminMobileConfig,
    ),
    adminGetAnnouncements: callable(
      'adminGetAnnouncements',
      parseAdminGetAnnouncements,
      getAdminAnnouncements,
    ),
    adminCreateAnnouncement: callable(
      'adminCreateAnnouncement',
      parseAdminCreateAnnouncement,
      createAdminAnnouncement,
    ),
    adminPublishAnnouncement: callable(
      'adminPublishAnnouncement',
      parseAdminPublishAnnouncement,
      publishAdminAnnouncement,
    ),
    adminCancelAnnouncement: callable(
      'adminCancelAnnouncement',
      parseAdminCancelAnnouncement,
      cancelAdminAnnouncement,
    ),
    adminGetAuditLogs: callable('adminGetAuditLogs', parseAdminGetAuditLogs, getAdminAuditLogs),
  };
}
