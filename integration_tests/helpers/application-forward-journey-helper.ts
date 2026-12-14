import { expect } from '@playwright/test'
import {
  createdApplication,
  editedApplication,
  editedDetails,
  forwardedApplication,
  forwardingDepartment,
  initialDepartment,
  otherDepartment,
} from '../fixtures/applicationForwardJourney'
import { getMatchingRequests, stubFor } from '../mockApis/wiremock'

const appPath = `/managingPrisonerApps/v1/prisoners/${createdApplication.requestedBy.username}/apps/${createdApplication.id}`
const forwardPath = `/managingPrisonerApps/v1/apps/${createdApplication.id}/forward/groups/${forwardingDepartment.id}`
export const forwardingReason = 'Forwarding for follow-up'
const updatePayload = {
  firstNightCenter: false,
  formData: [{ details: editedDetails, company: '', id: createdApplication.requests[0].id }],
}
const forwardPayload = { message: forwardingReason, visibility: 'STAFF_ONLY' }

export const stubEditAndForwardJourney = async (): Promise<void> => {
  await stubFor({
    priority: 1,
    request: { method: 'GET', url: '/departmentsApi/departments/activeAt/HMI' },
    response: {
      status: 200,
      headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      jsonBody: [initialDepartment, forwardingDepartment, otherDepartment].map(({ id, name }) => ({ slug: id, name })),
    },
  })

  await stubFor({
    priority: 1,
    scenarioName: 'edit-and-forward-application',
    requiredScenarioState: 'Started',
    newScenarioState: 'EDITED',
    request: {
      method: 'PUT',
      url: appPath,
      bodyPatterns: [{ equalToJson: updatePayload }],
    },
    response: {
      status: 200,
      headers: { 'Content-Type': 'application/json;charset=UTF-8' },
      jsonBody: editedApplication,
    },
  })

  await stubFor({
    priority: 1,
    scenarioName: 'edit-and-forward-application',
    requiredScenarioState: 'EDITED',
    newScenarioState: 'FORWARDED',
    request: {
      method: 'POST',
      url: forwardPath,
      bodyPatterns: [{ equalToJson: forwardPayload }],
    },
    response: { status: 200 },
  })

  await Promise.all(
    [
      { state: 'EDITED', application: editedApplication },
      { state: 'FORWARDED', application: forwardedApplication },
    ].map(({ state, application }) =>
      stubFor({
        priority: 1,
        scenarioName: 'edit-and-forward-application',
        requiredScenarioState: state,
        request: { method: 'GET', url: `${appPath}?requestedBy=true&assignedGroup=true` },
        response: {
          status: 200,
          headers: { 'Content-Type': 'application/json;charset=UTF-8' },
          jsonBody: application,
        },
      }),
    ),
  )
}

export const expectJourneyRequests = async (): Promise<void> => {
  const create = await getMatchingRequests({
    method: 'POST',
    url: `/managingPrisonerApps/v1/prisoners/${createdApplication.requestedBy.username}/apps`,
  })
  expect(create.body.requests).toHaveLength(1)
  expect(JSON.parse(create.body.requests[0].body)).toMatchObject({
    department: initialDepartment.id,
    requests: [{ details: createdApplication.requests[0].details }],
  })

  const update = await getMatchingRequests({ method: 'PUT', url: appPath })
  expect(update.body.requests).toHaveLength(1)
  expect(JSON.parse(update.body.requests[0].body)).toEqual(updatePayload)

  const forward = await getMatchingRequests({ method: 'POST', url: forwardPath })
  expect(forward.body.requests).toHaveLength(1)
  expect(JSON.parse(forward.body.requests[0].body)).toEqual(forwardPayload)
}
