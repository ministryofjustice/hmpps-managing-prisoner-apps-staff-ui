import { asSystem, RestClient } from '@ministryofjustice/hmpps-rest-client'
import { AuthenticationClient } from '@ministryofjustice/hmpps-auth-clients'
import { ActiveDepartment } from '../@types/departmentsApi'

import config from '../config'
import logger from '../../logger'

export default class DepartmentsApiClient extends RestClient {
  constructor(authenticationClient: AuthenticationClient) {
    super('departmentsApiClient', config.apis.departments, logger, authenticationClient)
  }

  async getActiveDepartments(establishmentCode: string, username: string): Promise<ActiveDepartment[] | null> {
    try {
      return await this.get<ActiveDepartment[]>(
        {
          path: `/departments/activeAt/${encodeURIComponent(establishmentCode)}`,
        },
        asSystem(username),
      )
    } catch (error) {
      logger.error(`Error fetching active departments for establishment ${establishmentCode}`, error)
      return null
    }
  }
}
