import DepartmentsService from './departmentsService'
import DepartmentsApiClient from '../data/departmentsApiClient'
import { user } from '../testData'
import { PrisonUser } from '../interfaces/hmppsUser'

describe('DepartmentsService', () => {
  const mockDepartmentsClient = { getActiveDepartments: jest.fn() } as unknown as jest.Mocked<DepartmentsApiClient>
  const prisonUser: PrisonUser = { ...user, authSource: 'nomis', staffId: 1234, activeCaseLoadId: 'LEI' }
  let service: DepartmentsService

  beforeEach(() => {
    service = new DepartmentsService(mockDepartmentsClient)
  })

  afterEach(() => jest.clearAllMocks())

  describe('getActiveDepartments', () => {
    it('returns active departments mapped by slug', async () => {
      mockDepartmentsClient.getActiveDepartments.mockResolvedValue([{ name: 'Residential', slug: 'residential' }])

      await expect(service.getActiveDepartments(prisonUser)).resolves.toEqual([
        { id: 'residential', name: 'Residential' },
      ])
      expect(mockDepartmentsClient.getActiveDepartments).toHaveBeenCalledWith('LEI', user.username)
    })

    it('returns null when the Departments API request fails', async () => {
      mockDepartmentsClient.getActiveDepartments.mockResolvedValue(null)

      await expect(service.getActiveDepartments(prisonUser)).resolves.toBeNull()
    })

    it('does not call the departments API without an active caseload', async () => {
      const prisonUserWithoutCaseload: PrisonUser = { ...prisonUser, activeCaseLoadId: undefined }

      await expect(service.getActiveDepartments(prisonUserWithoutCaseload)).rejects.toThrow(
        'Caseload is required to fetch active departments',
      )
      expect(mockDepartmentsClient.getActiveDepartments).not.toHaveBeenCalled()
    })
  })
})
