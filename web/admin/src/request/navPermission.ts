import httpRequest, { ContentType, type RequestParams } from './httpClient';
import type { DomainNodePermissions, DomainPWResponse } from './types';

export interface NavPermissionEditReq {
  kb_id: string;
  nav_id: string;
  permissions: DomainNodePermissions;
  answerable_groups?: number[];
  visitable_groups?: number[];
  visible_groups?: number[];
}

export interface NavPermissionEditResp {
  updated_count: number;
}

export const putApiV1NavPermission = (
  body: NavPermissionEditReq,
  params: RequestParams = {},
) =>
  httpRequest<
    DomainPWResponse & {
      data?: NavPermissionEditResp;
    }
  >({
    path: '/api/v1/nav/permission',
    method: 'PUT',
    body,
    secure: true,
    type: ContentType.Json,
    format: 'json',
    ...params,
  });
