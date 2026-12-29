import { expect, Page } from '@playwright/test'
import { APPLICATION_STATUS } from '../../server/constants/applicationStatus'
import { app } from '../../server/testData'
import auth from '../mockApis/auth'
import managingPrisonerAppsApi from '../mockApis/managingPrisonerApps'
import prisonApi from '../mockApis/prison'
import { getMatchingRequests, resetStubs } from '../mockApis/wiremock'
import ActionAndReplyPage from '../pages/actionAndReply'
import ApplicationDetailsPage from '../pages/applicationDetailsPage'
import PrisonerDetailsPage from '../pages/prisonerDetailsPage'

export const closedApplicationStatuses = [
  APPLICATION_STATUS.REJECTED,
  APPLICATION_STATUS.APPROVED,
  APPLICATION_STATUS.DECLINED,
] as const

type ClosedApplicationStatus = (typeof closedApplicationStatuses)[number]

export const closedApplication = {
  ...app,
  applicationType: { id: 7, name: 'Make a general PIN phone enquiry' },
  requests: [{ ...app.requests[0], details: 'Original application details' }],
}

export const closedApplicationPath = `/applications/${closedApplication.requestedBy.username}/${closedApplication.id}`
const apiPath = `/managingPrisonerApps/v1/prisoners/${closedApplication.requestedBy.username}/apps/${closedApplication.id}`

export const closedApplicationEndpoints = [
  { name: 'staff comment', path: 'comments', body: { comment: 'Attempted comment' } },
  { name: 'prisoner message', path: 'messages', body: { comment: 'Attempted prisoner message' } },
]

export const setUpClosedApplication = async (
  signIn: () => Promise<void>,
  status: ClosedApplicationStatus | typeof APPLICATION_STATUS.NEW,
) => {
  await resetStubs()
  await auth.stubSignIn()
  await prisonApi.stubGetCaseLoads()
  await managingPrisonerAppsApi.stubGetGroupsAndTypes()
  await managingPrisonerAppsApi.stubGetDepartments({ appType: closedApplication.applicationType.id })
  await managingPrisonerAppsApi.stubGetPrisonerApp({ app: { ...closedApplication, status } })
  await managingPrisonerAppsApi.stubGetComments({ app: closedApplication })
  await managingPrisonerAppsApi.stubGetMessages({ app: closedApplication })
  await managingPrisonerAppsApi.stubGetAppResponse({
    app: closedApplication,
    decision: status === APPLICATION_STATUS.NEW ? APPLICATION_STATUS.APPROVED : status,
  })
  await managingPrisonerAppsApi.stubUpdatePrisonerApp({ app: closedApplication })
  await managingPrisonerAppsApi.stubAddAppResponse({ app: closedApplication })
  await managingPrisonerAppsApi.stubAddComments({ app: closedApplication })
  await managingPrisonerAppsApi.stubAddMessages({ app: closedApplication })
  await signIn()
}

export const getCsrfToken = async (page: Page) => {
  await page.goto('/log/prisoner-details')
  const token = new PrisonerDetailsPage(page).csrfToken().first()
  await expect(token).toHaveAttribute('value', /\S+/)
  return token.inputValue()
}

export const getBackendMutations = async () => {
  const { body } = await getMatchingRequests({
    urlPattern: `${apiPath}.*`,
  })
  return body.requests
    .filter((request: { method: string }) => request.method !== 'GET')
    .map(({ method, url }: { method: string; url: string }) => ({ method, url }))
}

export const expectNoBackendMutations = async () => {
  expect(await getBackendMutations()).toEqual([])
}

export const expectNoEditOrDecisionForm = async (page: Page) => {
  const edit = new ApplicationDetailsPage(page)
  const decision = new ActionAndReplyPage(page)
  await expect.soft(edit.form()).toHaveCount(0)
  await expect.soft(decision.form()).toHaveCount(0)
  await expect.soft(edit.textArea()).toHaveCount(0)
  await expect.soft(decision.decisionInputs()).toHaveCount(0)
}
