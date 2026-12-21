import { SuperAgentRequest } from 'superagent'
import { app, departments } from '../../server/testData'
import { stubFor } from './wiremock'

const activeDepartments = [
  { slug: app.departmentSlug, name: app.assignedGroup.name },
  ...departments.map(({ id, name }) => ({ slug: id, name })),
]

const logDepartments = departments.map(({ id, name }) => ({ slug: id, name }))

export default {
  stubGetActiveDepartments: (establishmentCode: string): SuperAgentRequest =>
    stubFor({
      request: {
        method: 'GET',
        url: `/departmentsApi/departments/activeAt/${encodeURIComponent(establishmentCode)}`,
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: activeDepartments,
      },
    }),
  stubGetLogDepartments: (): SuperAgentRequest =>
    stubFor({
      request: {
        method: 'GET',
        urlPattern: '/departmentsApi/departments/activeAt/.*',
      },
      response: {
        status: 200,
        headers: { 'Content-Type': 'application/json;charset=UTF-8' },
        jsonBody: logDepartments,
      },
    }),
}
