import { SuperAgentRequest } from 'superagent'

import { App, PrisonerSearchResult } from '../../server/@types/managingAppsApi'

import {
  appDecisionResponse,
  commentsResponse,
  messagesResponse,
  appSearchResponse,
  buildAppsSearchResponse,
  appHistoryResponse,
  departments,
  groups,
} from '../../server/testData'

import { stubFor } from './wiremock'

export default {
  stubGetPrisonerApp: ({ app }: { app: App }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'GET',
        url: `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}?requestedBy=true&assignedGroup=true`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: app,
      },
    })
  },
  stubSubmitPrisonerApp: ({
    app,
    fixedDelayMilliseconds = 0,
  }: {
    app: App
    fixedDelayMilliseconds?: number
  }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'POST',
        urlPathPattern: '/managingPrisonerApps/v1/prisoners/.*/apps',
      },
      response: {
        status: 200,
        fixedDelayMilliseconds,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: app,
      },
    })
  },
  stubSubmitPrisonerAppFailure: (prisonerId: string): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'POST',
        url: `/managingPrisonerApps/v1/prisoners/${prisonerId}/apps`,
      },
      response: {
        status: 500,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: { message: 'Submission failed' },
      },
    })
  },
  stubUpdatePrisonerApp: ({ app }: { app: App }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'PUT',
        urlPathPattern: `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: app,
      },
    })
  },
  stubMarkAppInProgress: ({ app }: { app: App }): SuperAgentRequest => {
    return stubFor({
      scenarioName: 'mark-application-in-progress',
      requiredScenarioState: 'Started',
      newScenarioState: 'IN_PROGRESS',
      request: {
        method: 'PATCH',
        url: `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}/status`,
        bodyPatterns: [{ equalToJson: { status: 'IN_PROGRESS' } }],
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: { ...app, status: 'IN_PROGRESS' },
      },
    })
  },
  stubGetAppResponse: ({
    app,
    decision = 'APPROVED',
    reason = '',
  }: {
    app: App
    decision?: 'APPROVED' | 'DECLINED' | 'REJECTED'
    reason?: string
  }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'GET',
        urlPathPattern: `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}/responses/.*`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: appDecisionResponse({ decision, reason }),
      },
    })
  },
  stubAddAppResponse: ({
    app,
    decision = 'APPROVED',
    reason = '',
  }: {
    app: App
    decision?: 'APPROVED' | 'DECLINED' | 'REJECTED'
    reason?: string
  }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'POST',
        url: `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}/responses`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: appDecisionResponse({ decision, reason }),
      },
    })
  },
  stubGetComments: ({ app }: { app: App }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'GET',
        url: `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}/comments?page=1&size=20`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: commentsResponse,
      },
    })
  },
  stubAddComments: ({ app }: { app: App }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'POST',
        url: `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}/comments`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: commentsResponse,
      },
    })
  },
  stubGetMessages: ({ app }: { app: App }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'GET',
        url: `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}/messages?page=1&size=20`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: messagesResponse,
      },
    })
  },
  stubAddMessages: ({ app }: { app: App }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'POST',
        url: `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}/messages`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: messagesResponse,
      },
    })
  },
  stubGetHistory: ({ app }: { app: App }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'GET',
        url: `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}/history`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: appHistoryResponse,
      },
    })
  },
  stubGetActiveAgencies: (
    activeAgencies = ['HMI', 'PEI', 'HEI', 'BLI', 'MDI', 'CKI', 'LEI'],
    priority = 5,
  ): SuperAgentRequest => {
    return stubFor({
      priority,
      request: {
        method: 'GET',
        url: '/managingPrisonerApps/v1/establishments',
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: activeAgencies,
      },
    })
  },
  stubGetActiveAgenciesError: (): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'GET',
        url: '/managingPrisonerApps/v1/establishments',
      },
      response: {
        status: 500,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      },
    })
  },
  stubGetDepartments: ({
    appType,
    departmentCount,
  }: {
    appType: number
    departmentCount?: number
  }): SuperAgentRequest => {
    const responseDepartments = departmentCount ? departments.slice(0, departmentCount) : departments

    return stubFor({
      request: {
        method: 'GET',
        url: `/managingPrisonerApps/v1/groups/app/types/${appType.toString()}`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: responseDepartments,
      },
    })
  },
  stubOfficialAppTypeWithCompanyField: (): SuperAgentRequest => {
    const officialApp = {
      id: 'official-app-id',
      status: 'NEW',
      requestedBy: { username: 'A1234AA' },
      appType: 'PIN_PHONE_ADD_NEW_OFFICIAL_CONTACT',
      applicationType: {
        id: 2,
        name: 'Add an official PIN phone contact',
      },
      firstNightCenter: false,
      createdDate: '2024-12-01T00:00:00Z',
      requests: [
        {
          id: 'req-official-001',
          firstName: 'John',
          lastName: 'Doe',
          company: 'Legacy Company Ltd',
          telephone1: '07700900000',
          telephone2: '',
          relationship: 'Solicitor',
        },
      ],
    }
    return stubFor({
      request: {
        method: 'GET',
        url: `/managingPrisonerApps/v1/prisoners/${officialApp.requestedBy.username}/apps/${officialApp.id}?requestedBy=true&assignedGroup=true`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: officialApp,
      },
    })
  },
  stubGetGroupsAndTypes: (): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'GET',
        url: `/managingPrisonerApps/v1/establishments/apps/groups`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: groups,
      },
    })
  },
  stubGetApps: (
    filteredAppsOrResponse?: typeof appSearchResponse | typeof appSearchResponse.apps,
  ): SuperAgentRequest => {
    const response = buildAppsSearchResponse(filteredAppsOrResponse)
    return stubFor({
      request: {
        method: 'POST',
        urlPathPattern: '/managingPrisonerApps/v1/prisoners/apps/search.*',
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: response,
      },
    })
  },
  stubSearchPrisoners: (prisoners: PrisonerSearchResult[]): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'GET',
        urlPath: '/managingPrisonerApps/v1/prisoners/search',
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: prisoners,
      },
    })
  },
  stubForwardApp: ({ applicationId }: { applicationId: string }): SuperAgentRequest => {
    return stubFor({
      request: {
        method: 'POST',
        urlPathPattern: `/managingPrisonerApps/v1/apps/${applicationId}/forward/groups/.*`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      },
    })
  },
}
