import DepartmentsApiClient from '../data/departmentsApiClient'
import { PrisonUser } from '../interfaces/hmppsUser'

export default class DepartmentsService {
  constructor(private readonly departmentsApiClient: DepartmentsApiClient) {}

  async getActiveDepartments(user: PrisonUser): Promise<{ id: string; name: string }[] | null> {
    if (!user.activeCaseLoadId) {
      throw new Error('Caseload is required to fetch active departments')
    }

    const departments = await this.departmentsApiClient.getActiveDepartments(user.activeCaseLoadId, user.username)
    return departments?.map(department => ({ id: department.slug, name: department.name })) ?? null
  }
}
