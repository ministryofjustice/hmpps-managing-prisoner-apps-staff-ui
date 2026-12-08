import type { AuthenticationClient } from '@ministryofjustice/hmpps-auth-clients'
import { APPLICATION_STATUS } from '../constants/applicationStatus'
import { MessageVisibility } from '../constants/messageVisibility'
import { app, appSearchPayload, user } from '../testData'
import ManagingPrisonerAppsService from './managingPrisonerAppsService'
import ManagingPrisonerAppsApiClient from '../data/managingPrisonerAppsApiClient'
import DepartmentsApiClient from '../data/departmentsApiClient'
import config from '../config'
import { PrisonUser } from '../interfaces/hmppsUser'

jest.mock('../data/managingPrisonerAppsApiClient')

describe('ManagingPrisonerAppsService', () => {
  const mockClient = new ManagingPrisonerAppsApiClient(
    {} as AuthenticationClient,
  ) as jest.Mocked<ManagingPrisonerAppsApiClient>
  const mockDepartmentsClient = { getActiveDepartments: jest.fn() } as unknown as jest.Mocked<DepartmentsApiClient>
  let service: ManagingPrisonerAppsService

  beforeEach(() => {
    service = new ManagingPrisonerAppsService(mockClient, mockDepartmentsClient)
  })

  afterEach(() => jest.clearAllMocks())

  describe('getActiveDepartments', () => {
    const originalFlag = config.featureFlags.forwardPageDepartmentsApiEnabled
    const prisonUser: PrisonUser = { ...user, authSource: 'nomis', staffId: 1234, activeCaseLoadId: 'LEI' }

    afterEach(() => {
      config.featureFlags.forwardPageDepartmentsApiEnabled = originalFlag
    })

    it('uses the existing department lookup when the flag is disabled', async () => {
      config.featureFlags.forwardPageDepartmentsApiEnabled = false
      mockClient.getDepartments.mockResolvedValue([])

      await expect(service.getActiveDepartments(prisonUser, '3')).resolves.toEqual([])
      expect(mockClient.getDepartments).toHaveBeenCalledWith(user.username, '3')
      expect(mockDepartmentsClient.getActiveDepartments).not.toHaveBeenCalled()
    })

    it('uses active departments and maps slugs when the flag is enabled', async () => {
      config.featureFlags.forwardPageDepartmentsApiEnabled = true
      mockDepartmentsClient.getActiveDepartments.mockResolvedValue([{ name: 'Residential', slug: 'residential' }])
      await expect(service.getActiveDepartments(prisonUser, '3')).resolves.toEqual([
        { id: 'residential', name: 'Residential' },
      ])
      expect(mockDepartmentsClient.getActiveDepartments).toHaveBeenCalledWith('LEI', user.username)
      expect(mockClient.getDepartments).not.toHaveBeenCalled()
    })

    it('returns null when the Departments API request fails', async () => {
      config.featureFlags.forwardPageDepartmentsApiEnabled = true
      mockDepartmentsClient.getActiveDepartments.mockResolvedValue(null)

      await expect(service.getActiveDepartments(prisonUser, '3')).resolves.toBeNull()
    })

    it('does not call the departments API without an active caseload', async () => {
      config.featureFlags.forwardPageDepartmentsApiEnabled = true
      const prisonUserWithoutCaseload: PrisonUser = { ...prisonUser, activeCaseLoadId: undefined }

      await expect(service.getActiveDepartments(prisonUserWithoutCaseload, '3')).rejects.toThrow(
        'Active caseload is required',
      )
      expect(mockDepartmentsClient.getActiveDepartments).not.toHaveBeenCalled()
    })
  })

  describe('getSupportedPrisonIds', () => {
    it('should fetch a list of active establishments/agencies', async () => {
      const result = await service.getActiveAgencies()

      expect(result).toBeUndefined()
      expect(mockClient.getActiveAgencies).toHaveBeenCalledWith()
    })
  })

  describe('getPrisonerApp', () => {
    it('should retrieve a prisoner application using the client', async () => {
      mockClient.getPrisonerApp.mockResolvedValue(app)

      const result = await service.getPrisonerApp('prisoner-id', 'application-id', user)

      expect(result).toEqual(app)
      expect(mockClient.getPrisonerApp).toHaveBeenCalledWith(user.username, 'prisoner-id', 'application-id')
    })
  })

  describe('forwardApp', () => {
    it('should forward an application to the specified group', async () => {
      const result = await service.forwardApp('application-id', 'group-id', user, {
        message: '',
        visibility: MessageVisibility.STAFF_ONLY,
      })

      expect(result).toBeUndefined()
      expect(mockClient.forwardApp).toHaveBeenCalledWith(user.username, 'application-id', 'group-id', {
        message: '',
        visibility: MessageVisibility.STAFF_ONLY,
      })
    })
  })

  describe('updateAppToInProgress', () => {
    it('should update an application status to in progress', async () => {
      const result = await service.updateAppToInProgress('prisoner-id', 'application-id', user)

      expect(result).toBeUndefined()
      expect(mockClient.updateAppToInProgress).toHaveBeenCalledWith(user.username, 'prisoner-id', 'application-id')
    })
  })

  describe('getApplications', () => {
    it('should fetch a list of applications based on search criteria', async () => {
      const result = await service.getApps(appSearchPayload, user)

      expect(result).toBeUndefined()
      expect(mockClient.getApps).toHaveBeenCalledWith(user.username, appSearchPayload)
    })
  })

  describe('addComment', () => {
    it('should add a comment to an application', async () => {
      const message = 'Test comment'

      const result = await service.addComment('prisoner-id', 'application-id', message, user)

      expect(result).toBeUndefined()
      expect(mockClient.addComment).toHaveBeenCalledWith(user.username, 'prisoner-id', 'application-id', message)
    })
  })

  describe('getComments', () => {
    it('should fetch the comments for an application', async () => {
      const result = await service.getComments('prisoner-id', 'application-id', user)

      expect(result).toBeUndefined()
      expect(mockClient.getComments).toHaveBeenCalledWith(user.username, 'prisoner-id', 'application-id')
    })
  })

  describe('addMessage', () => {
    it('should add a message to an application', async () => {
      const message = 'Test message'

      const result = await service.addMessage('prisoner-id', 'application-id', message, user)

      expect(result).toBeUndefined()
      expect(mockClient.addMessage).toHaveBeenCalledWith(user.username, 'prisoner-id', 'application-id', message)
    })
  })

  describe('getMessages', () => {
    it('should fetch the messages for an application', async () => {
      const result = await service.getMessages('prisoner-id', 'application-id', user)

      expect(result).toBeUndefined()
      expect(mockClient.getMessages).toHaveBeenCalledWith(user.username, 'prisoner-id', 'application-id')
    })
  })

  describe('addResponse', () => {
    it('should add a response to an application request', async () => {
      const payload = {
        reason: '',
        decision: APPLICATION_STATUS.APPROVED,
        appliesTo: ['id'],
      }

      const result = await service.addResponse('prisoner-id', 'application-id', payload, user)

      expect(result).toBeUndefined()
      expect(mockClient.addResponse).toHaveBeenCalledWith(user.username, 'prisoner-id', 'application-id', payload)
    })
  })

  describe('getResponse', () => {
    it('should fetch the response for an application request', async () => {
      const result = await service.getResponse('prisoner-id', 'application-id', 'response-id', user)

      expect(result).toBeUndefined()
      expect(mockClient.getResponse).toHaveBeenCalledWith(user.username, 'prisoner-id', 'application-id', 'response-id')
    })
  })

  describe('getHistory', () => {
    it('should fetch the history for an application', async () => {
      const result = await service.getHistory('prisoner-id', 'application-id', user)

      expect(result).toBeUndefined()
      expect(mockClient.getHistory).toHaveBeenCalledWith(user.username, 'prisoner-id', 'application-id')
    })
  })

  describe('changeApp', () => {
    it('should change the form data for an application', async () => {
      const payload = { firstNightCenter: true, formData: [{ id: 'abc-123', key: 'value' }] }
      const result = await service.changeApp('prisoner-id', 'application-id', payload, user)

      expect(result).toBeUndefined()
      expect(mockClient.changeApp).toHaveBeenCalledWith(user.username, 'prisoner-id', 'application-id', payload)
    })
  })
})
