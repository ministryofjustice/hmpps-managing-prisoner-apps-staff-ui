import { ApplicationData } from 'express-session'
import { ApplicationSearchPayload, AppResponsePayload } from '../@types/managingAppsApi'
import { MessageVisibility } from '../constants/messageVisibility'
import ManagingPrisonerAppsApiClient from '../data/managingPrisonerAppsApiClient'
import DepartmentsApiClient from '../data/departmentsApiClient'
import { BaseUser, PrisonUser } from '../interfaces/hmppsUser'
import config from '../config'

export default class ManagingPrisonerAppsService {
  constructor(
    private readonly managingPrisonerAppsApiClient: ManagingPrisonerAppsApiClient,
    private readonly departmentsApiClient: DepartmentsApiClient,
  ) {}

  async getActiveAgencies(): Promise<string[]> {
    return this.managingPrisonerAppsApiClient.getActiveAgencies()
  }

  async getPrisonerApp(prisonerId: string, applicationId: string, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.getPrisonerApp(user.username, prisonerId, applicationId)
  }

  async forwardApp(
    applicationId: string,
    groupId: string,
    user: BaseUser,
    options?: { message?: string; visibility?: MessageVisibility },
  ) {
    return this.managingPrisonerAppsApiClient.forwardApp(user.username, applicationId, groupId, {
      message: options?.message,
      visibility: options?.visibility ?? MessageVisibility.STAFF_ONLY,
    })
  }

  async updateAppToInProgress(prisonerId: string, applicationId: string, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.updateAppToInProgress(user.username, prisonerId, applicationId)
  }

  async submitPrisonerApp(applicationData: ApplicationData, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.submitPrisonerApp(user.username, applicationData)
  }

  async getApps(payload: ApplicationSearchPayload, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.getApps(user.username, payload)
  }

  async searchPrisoners(query: string, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.searchPrisoners(user.username, query)
  }

  async addComment(prisonerId: string, applicationId: string, message: string, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.addComment(user.username, prisonerId, applicationId, message)
  }

  async getComments(prisonerId: string, applicationId: string, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.getComments(user.username, prisonerId, applicationId)
  }

  async addMessage(prisonerId: string, applicationId: string, message: string, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.addMessage(user.username, prisonerId, applicationId, message)
  }

  async getMessages(prisonerId: string, applicationId: string, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.getMessages(user.username, prisonerId, applicationId)
  }

  async addResponse(prisonerId: string, applicationId: string, payload: AppResponsePayload, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.addResponse(user.username, prisonerId, applicationId, payload)
  }

  async getResponse(prisonerId: string, applicationId: string, responseId: string, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.getResponse(user.username, prisonerId, applicationId, responseId)
  }

  async getHistory(prisonerId: string, applicationId: string, user: BaseUser) {
    return this.managingPrisonerAppsApiClient.getHistory(user.username, prisonerId, applicationId)
  }

  async changeApp(
    prisonerId: string,
    applicationId: string,
    payload: {
      firstNightCenter: boolean
      formData: Array<Record<string, unknown> & { id: string }>
    },
    user: BaseUser,
  ) {
    return this.managingPrisonerAppsApiClient.changeApp(user.username, prisonerId, applicationId, payload)
  }

  async getAppTypes(user: BaseUser) {
    return this.managingPrisonerAppsApiClient.getAppTypes(user.username)
  }

  async getDepartments(user: BaseUser, appType: string) {
    return this.managingPrisonerAppsApiClient.getDepartments(user.username, appType)
  }

  async getActiveDepartments(user: PrisonUser, appType: string): Promise<{ id: string; name: string }[] | null> {
    if (!config.featureFlags.forwardPageDepartmentsApiEnabled) {
      return this.getDepartments(user, appType)
    }

    const { activeCaseLoadId } = user
    if (!activeCaseLoadId) {
      throw new Error('Active caseload is required to fetch forwarding departments')
    }

    const departments = await this.departmentsApiClient.getActiveDepartments(activeCaseLoadId, user.username)
    return departments?.map(department => ({ id: department.slug, name: department.name })) ?? null
  }

  async getGroupsAndTypes(user: BaseUser) {
    return this.managingPrisonerAppsApiClient.getGroupsAndTypes(user.username)
  }
}
