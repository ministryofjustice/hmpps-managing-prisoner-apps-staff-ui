import { expect } from '@playwright/test'
import { buildAppsSearchResponse } from '../../server/testData'
import { newStatusApplication, newStatusListApplication } from '../fixtures/applicationStatus'
import managingPrisonerAppsApi from '../mockApis/managingPrisonerApps'
import { getMatchingRequests, stubFor } from '../mockApis/wiremock'

export const stubInProgressFlow = async (): Promise<void> => {
  await managingPrisonerAppsApi.stubMarkAppInProgress({
    app: newStatusApplication,
  })
  await managingPrisonerAppsApi.stubGetApps([newStatusListApplication])
  await stubFor({
    request: {
      method: 'GET',
      url: '/locationsInsidePrison/locations/prison/HMI/residential-hierarchy',
    },
    response: {
      status: 200,
      headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      jsonBody: [],
    },
  })

  await stubFor({
    priority: 1,
    scenarioName: 'mark-application-in-progress',
    requiredScenarioState: 'IN_PROGRESS',
    request: {
      method: 'GET',
      url: `/managingPrisonerApps/v1/prisoners/${newStatusApplication.requestedBy.username}/apps/${newStatusApplication.id}?requestedBy=true&assignedGroup=true`,
    },
    response: {
      status: 200,
      headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      jsonBody: { ...newStatusApplication, status: 'IN_PROGRESS' },
    },
  })
  await stubFor({
    priority: 1,
    scenarioName: 'mark-application-in-progress',
    requiredScenarioState: 'IN_PROGRESS',
    request: {
      method: 'POST',
      urlPath: '/managingPrisonerApps/v1/prisoners/apps/search',
    },
    response: {
      status: 200,
      headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      jsonBody: buildAppsSearchResponse([{ ...newStatusListApplication, status: 'IN_PROGRESS' }]),
    },
  })
}

export const expectInProgressUpdate = async (): Promise<void> => {
  const { body } = await getMatchingRequests({
    method: 'PATCH',
    url: `/managingPrisonerApps/v1/prisoners/${newStatusApplication.requestedBy.username}/apps/${newStatusApplication.id}/status`,
  })
  expect(body.requests).toHaveLength(1)
  expect(JSON.parse(body.requests[0].body)).toEqual({ status: 'IN_PROGRESS' })
}
