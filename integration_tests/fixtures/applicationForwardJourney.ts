import { App } from '../../server/@types/managingAppsApi'
import { app, departments } from '../../server/testData'

export const initialDepartment = { id: departments[0].id, name: departments[0].name }
export const forwardingDepartment = { id: departments[1].id, name: departments[1].name }
export const otherDepartment = { id: '1ebf7110-82cf-4dc1-b872-92c7d71847fc', name: 'OMU' }
export const originalDetails = 'General enquiry details for PIN phone account'
export const editedDetails = 'Updated PIN phone enquiry details'

export const createdApplication: App = {
  ...app,
  appType: undefined,
  genericForm: true,
  applicationType: { id: 7, name: 'Make a general PIN phone enquiry' },
  departmentSlug: initialDepartment.id,
  assignedGroup: { ...app.assignedGroup, ...initialDepartment },
  requestedBy: { ...app.requestedBy, username: 'A1234AA' },
  requests: [{ ...app.requests[0], details: originalDetails }],
}

export const editedApplication: App = {
  ...createdApplication,
  requests: [{ ...createdApplication.requests[0], details: editedDetails }],
}

export const forwardedApplication: App = {
  ...editedApplication,
  departmentSlug: forwardingDepartment.id,
  assignedGroup: { ...editedApplication.assignedGroup, ...forwardingDepartment },
}
