import { Page } from '@playwright/test'
import auth from '../mockApis/auth'
import departmentsApi from '../mockApis/departments'
import managingPrisonerAppsApi from '../mockApis/managingPrisonerApps'
import documentManagement from '../mockApis/documentManagement'
import personalRelationships from '../mockApis/personalRelationships'
import prisonApi from '../mockApis/prison'
import { resetStubs } from '../mockApis/wiremock'
import { app, appWithPhotos } from '../../server/testData'
import applicationTypesData from '../fixtures/applicationTypes.json'

const targetBaseUrl = process.env.PW_BASE_URL || process.env.DPS_PRISONER_URL || 'http://localhost:3007'
export const isWiremock = process.env.PW_ENV === 'mock' || targetBaseUrl.includes('localhost')

const { applicationTypes } = applicationTypesData
export const filteredApplicationTypes = applicationTypes.filter(type => type.id !== 6)

export const applicationWithPhotos = {
  ...appWithPhotos,
  applicationType: { id: 7, name: 'Make a general PIN phone enquiry' },
}

export const applicationWithoutPhotos = {
  ...app,
  applicationType: { id: 3, name: 'Add a social PIN phone contact' },
  files: [],
}

export async function visitApplicationPage({
  page,
  signIn,
  application,
  documentUuids = [],
  departmentCount,
  activeCaseLoadId = 'HMI',
}: {
  page: Page
  signIn: () => Promise<void>
  application: typeof app
  documentUuids?: string[]
  departmentCount?: number
  activeCaseLoadId?: string
}) {
  if (isWiremock) {
    await resetStubs()
    await auth.stubSignIn()
    await prisonApi.stubGetCaseLoads(activeCaseLoadId)
    await departmentsApi.stubGetActiveDepartments(activeCaseLoadId)
    await managingPrisonerAppsApi.stubGetActiveAgencies([activeCaseLoadId])
    await prisonApi.stubGetPrisonerByPrisonerNumber('A1234AA')
    await personalRelationships.stubGetRelationships('OFFICIAL_RELATIONSHIP')
    await personalRelationships.stubGetRelationships('SOCIAL_RELATIONSHIP')
    await managingPrisonerAppsApi.stubGetGroupsAndTypes()
    await managingPrisonerAppsApi.stubGetDepartments({
      appType: application.applicationType.id,
      departmentCount,
    })
    await managingPrisonerAppsApi.stubGetPrisonerApp({ app: application })
    await Promise.all(
      documentUuids.flatMap(uuid => [
        documentManagement.stubGetDocument({ documentUuid: uuid }),
        documentManagement.stubDownloadDocument({ documentUuid: uuid }),
      ]),
    )
  }
  await signIn()
  await page.goto(`/applications/${application.requestedBy.username}/${application.id}`)
}
