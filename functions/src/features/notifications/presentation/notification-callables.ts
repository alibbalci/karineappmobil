import type { CallableRequest } from 'firebase-functions/v2/https';
import { onCall } from 'firebase-functions/v2/https';

import type { CallableDependencies } from '../../../core/contract/callable-boundary.js';
import { runCallable } from '../../../core/contract/callable-boundary.js';
import type { ParsedRequest } from '../../../core/contract/payload-parser.js';
import { getNotificationTarget } from '../application/get-notification-target.js';
import { getNotifications, getNotificationUnreadCount } from '../application/get-notifications.js';
import {
  markAllNotificationsRead,
  markNotificationRead,
} from '../application/mark-notifications-read.js';
import type { NotificationContext } from '../application/notification-request.js';
import type { NotificationStore } from '../application/notification-store.js';
import {
  parseGetNotifications,
  parseGetNotificationTarget,
  parseGetNotificationUnreadCount,
  parseMarkAllNotificationsRead,
  parseMarkNotificationRead,
} from './notification-requests.js';

export interface NotificationCallableDependencies
  extends
    CallableDependencies,
    Pick<NotificationContext, 'resolveDuelTarget' | 'resolveLeagueTarget'> {
  /** Built on first use, after the environment check has passed. */
  readonly notificationStore: () => NotificationStore;
}

export function buildNotificationCallables(dependencies: NotificationCallableDependencies) {
  // App Check enforcement stays off until its own dev gate (PDD-06 10.1).
  const options = { region: 'us-central1', enforceAppCheck: false };
  const { resolveDuelTarget, resolveLeagueTarget } = dependencies;

  const callable = <TInput, TData>(
    functionName: string,
    parse: (data: unknown) => ParsedRequest<TInput>,
    useCase: (context: NotificationContext, parse: () => ParsedRequest<TInput>) => Promise<TData>,
  ) =>
    onCall(options, (request: CallableRequest<unknown>) => {
      // One server time decides expiry, is stored and is the reported time.
      const now = dependencies.now();
      return runCallable(
        functionName,
        request,
        { ...dependencies, now: () => now },
        (identity, data) => {
          const store = dependencies.notificationStore();
          const context = { store, identity, now, resolveDuelTarget, resolveLeagueTarget };
          return useCase(context, () => parse(data));
        },
      );
    });

  return {
    getNotifications: callable('getNotifications', parseGetNotifications, getNotifications),
    getNotificationUnreadCount: callable(
      'getNotificationUnreadCount',
      parseGetNotificationUnreadCount,
      getNotificationUnreadCount,
    ),
    markNotificationRead: callable(
      'markNotificationRead',
      parseMarkNotificationRead,
      markNotificationRead,
    ),
    markAllNotificationsRead: callable(
      'markAllNotificationsRead',
      parseMarkAllNotificationsRead,
      markAllNotificationsRead,
    ),
    getNotificationTarget: callable(
      'getNotificationTarget',
      parseGetNotificationTarget,
      getNotificationTarget,
    ),
  };
}
