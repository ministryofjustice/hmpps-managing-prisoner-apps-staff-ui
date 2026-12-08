/* eslint-disable import/first */
/*
 * Do appinsights first as it does some magic instrumentation work, i.e. it affects other 'require's
 * In particular, applicationinsights automatically collects bunyan logs
 */
import { AuthenticationClient, InMemoryTokenStore, RedisTokenStore } from '@ministryofjustice/hmpps-auth-clients'
import { OsPlacesApiClient } from '@ministryofjustice/hmpps-connect-dps-shared-items'
import applicationInfoSupplier from '../applicationInfo'

const applicationInfo = applicationInfoSupplier()

import { createRedisClient } from './redisClient'
import config from '../config'
import HmppsAuditClient from './hmppsAuditClient'
import logger from '../../logger'
import DocumentManagementApiClient from './documentManagementApiClient'
import ManagingPrisonerAppsApiClient from './managingPrisonerAppsApiClient'
import PersonalRelationshipsApiClient from './personalRelationshipsApiClient'
import PrisonApiClient from './prisonApiClient'
import LocationsInsidePrisonApiClient from './locationsInsidePrisonApiClient'
import DepartmentsApiClient from './departmentsApiClient'

export const dataAccess = () => {
  const hmppsAuthClient = new AuthenticationClient(
    config.apis.hmppsAuth,
    logger,
    config.redis.enabled ? new RedisTokenStore(createRedisClient()) : new InMemoryTokenStore(),
  )

  return {
    applicationInfo,
    hmppsAuthClient,
    hmppsAuditClient: new HmppsAuditClient(config.sqs.audit),
    documentManagementApiClient: new DocumentManagementApiClient(hmppsAuthClient),
    managingPrisonerAppsApiClient: new ManagingPrisonerAppsApiClient(hmppsAuthClient),
    personalRelationshipsApiClient: new PersonalRelationshipsApiClient(hmppsAuthClient),
    prisonApiClient: new PrisonApiClient(hmppsAuthClient),
    locationsInsidePrisonApiClient: new LocationsInsidePrisonApiClient(hmppsAuthClient),
    departmentsApiClient: new DepartmentsApiClient(hmppsAuthClient),
    osPlacesApiClient: new OsPlacesApiClient(logger, config.apis.osPlacesApi),
  }
}

export type DataAccess = ReturnType<typeof dataAccess>

export {
  AuthenticationClient,
  HmppsAuditClient,
  DocumentManagementApiClient,
  ManagingPrisonerAppsApiClient,
  PersonalRelationshipsApiClient,
  PrisonApiClient,
  LocationsInsidePrisonApiClient,
  DepartmentsApiClient,
}
