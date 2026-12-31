import { Page } from '@playwright/test'
import { app } from '../../server/testData'
import auth from '../mockApis/auth'
import managingPrisonerAppsApi from '../mockApis/managingPrisonerApps'
import prisonApi from '../mockApis/prison'
import { getMatchingRequests, resetStubs } from '../mockApis/wiremock'

export const messagesPath = `/applications/${app.requestedBy.username}/${app.id}/messages`
const apiPath = `/managingPrisonerApps/v1/prisoners/${app.requestedBy.username}/apps/${app.id}/messages`

export const setUpPrisonerMessages = async (page: Page, signIn: () => Promise<void>) => {
  await resetStubs()
  await auth.stubSignIn()
  await prisonApi.stubGetCaseLoads()
  await managingPrisonerAppsApi.stubGetPrisonerApp({ app })
  await managingPrisonerAppsApi.stubGetGroupsAndTypes()
  await managingPrisonerAppsApi.stubGetMessages({ app })
  await signIn()
  await page.goto(messagesPath)
}

export const getMessageRequests = async (method: 'GET' | 'POST') => {
  const { body } = await getMatchingRequests({ method, urlPattern: `${apiPath}.*` })
  return body.requests as { url: string; body: string; headers: Record<string, string> }[]
}
