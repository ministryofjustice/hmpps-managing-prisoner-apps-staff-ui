import type { Express } from 'express'
import request from 'supertest'
import { appWithAllRoutes, user } from './testutils/appSetup'
import AuditService from '../services/auditService'
import HmppsAuditClient from '../data/hmppsAuditClient'
import ManagingPrisonerAppsService from '../services/managingPrisonerAppsService'
import ManagingPrisonerAppsApiClient from '../data/managingPrisonerAppsApiClient'
import DepartmentsApiClient from '../data/departmentsApiClient'
import DepartmentsService from '../services/departmentsService'
import { PrisonUser } from '../interfaces/hmppsUser'
import { app as application } from '../testData'
import config from '../config'

jest.mock('../services/auditService')

const auditService = new AuditService({} as HmppsAuditClient) as jest.Mocked<AuditService>

let app: Express

beforeEach(() => {
  app = appWithAllRoutes({
    services: {
      auditService,
    },
    userSupplier: () => user,
  })
})

afterEach(() => {
  jest.resetAllMocks()
})

describe('GET /', () => {
  it('should render index page', () => {
    auditService.logAuditEvent.mockResolvedValue(undefined)

    return request(app)
      .get('/')
      .expect('Content-Type', /html/)
      .expect(200)
      .expect(res => {
        expect(auditService.logAuditEvent).toHaveBeenCalledTimes(2)
        expect(auditService.logAuditEvent).toHaveBeenCalledWith({
          what: 'VIEW_APPLICATIONS_HOME_ATTEMPT',
          who: user.username,
          correlationId: expect.any(String),
          subjectId: 'NONE',
          subjectType: 'NOT_APPLICABLE',
          details: {},
        })
        expect(auditService.logAuditEvent).toHaveBeenLastCalledWith(
          expect.objectContaining({ what: 'VIEW_APPLICATIONS_HOME_SUCCESS' }),
        )
      })
  })
})

describe('GET /accessibility-statement', () => {
  it('should render accessibility statement page', () => {
    return request(app)
      .get('/accessibility-statement')
      .expect('Content-Type', /html/)
      .expect(200)
      .expect(res => {
        expect(res.text).toContain('Accessibility statement for Manage Applications')
        expect(auditService.logAuditEvent).toHaveBeenCalledTimes(2)
        expect(auditService.logAuditEvent).toHaveBeenNthCalledWith(
          1,
          expect.objectContaining({ what: 'VIEW_ACCESSIBILITY_STATEMENT_ATTEMPT' }),
        )
        expect(auditService.logAuditEvent).toHaveBeenLastCalledWith(
          expect.objectContaining({ what: 'VIEW_ACCESSIBILITY_STATEMENT_SUCCESS' }),
        )
      })
  })
})

describe('application route auditing', () => {
  it('records rejected message actions as failures from the route', async () => {
    auditService.logAuditEvent.mockResolvedValue(undefined)
    const managingPrisonerAppsService = {
      getPrisonerApp: jest.fn().mockResolvedValue({ status: 'APPROVED' }),
    } as unknown as ManagingPrisonerAppsService
    app = appWithAllRoutes({ services: { auditService, managingPrisonerAppsService }, userSupplier: () => user })

    await request(app).post('/applications/A1234BC/123/messages').send({ comment: 'Text' }).expect(302)

    expect(auditService.logAuditEvent).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ what: 'CREATE_APPLICATION_MESSAGE_ATTEMPT' }),
    )
    expect(auditService.logAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({
        what: 'CREATE_APPLICATION_MESSAGE_FAILURE',
        details: expect.objectContaining({ failureReason: 'Application is closed' }),
      }),
    )
  })

  it('records a missing application redirect as a failed GET from the route', async () => {
    auditService.logAuditEvent.mockResolvedValue(undefined)
    const managingPrisonerAppsService = {
      getPrisonerApp: jest.fn().mockResolvedValue(null),
    } as unknown as ManagingPrisonerAppsService
    app = appWithAllRoutes({ services: { auditService, managingPrisonerAppsService }, userSupplier: () => user })

    await request(app).get('/applications/A1234BC/123/print-reply').expect(302)

    expect(auditService.logAuditEvent).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ what: 'PRINT_APPLICATION_REPLY_ATTEMPT' }),
    )
    expect(auditService.logAuditEvent).toHaveBeenLastCalledWith(
      expect.objectContaining({ what: 'PRINT_APPLICATION_REPLY_FAILURE' }),
    )
  })
})

describe('forward application departments', () => {
  const originalFlag = config.featureFlags.departmentsApiEnabled
  const prisonUser: PrisonUser = { ...user, authSource: 'nomis', staffId: 1234, activeCaseLoadId: 'LEI' }
  const currentApplication = {
    ...application,
    departmentSlug: 'business-hub',
    assignedGroup: { ...application.assignedGroup, id: 'legacy-business-hub' },
  }
  let appsClient: jest.Mocked<ManagingPrisonerAppsApiClient>
  let departmentsClient: jest.Mocked<DepartmentsApiClient>
  let managingPrisonerAppsService: ManagingPrisonerAppsService
  let departmentsService: DepartmentsService

  beforeEach(() => {
    auditService.logAuditEvent.mockResolvedValue(undefined)
    appsClient = {
      getPrisonerApp: jest.fn().mockResolvedValue(currentApplication),
      getGroupsAndTypes: jest
        .fn()
        .mockResolvedValue([
          { id: 1, name: 'Group', appTypes: [{ id: currentApplication.applicationType.id, name: 'Application' }] },
        ]),
      getDepartments: jest.fn().mockResolvedValue([
        { id: 'legacy-business-hub', name: 'Business Hub' },
        { id: 'legacy-residential', name: 'Residential' },
      ]),
      forwardApp: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<ManagingPrisonerAppsApiClient>
    departmentsClient = {
      getActiveDepartments: jest.fn().mockResolvedValue([
        { slug: 'business-hub', name: 'Business Hub' },
        { slug: 'residential', name: 'Residential' },
      ]),
    } as unknown as jest.Mocked<DepartmentsApiClient>
    managingPrisonerAppsService = new ManagingPrisonerAppsService(appsClient)
    departmentsService = new DepartmentsService(departmentsClient)
  })

  afterEach(() => {
    config.featureFlags.departmentsApiEnabled = originalFlag
  })

  it.each([
    { enabled: false, value: 'legacy-residential' },
    { enabled: true, value: 'residential' },
  ])('uses the correct department source with the flag enabled=$enabled', async ({ enabled, value }) => {
    config.featureFlags.departmentsApiEnabled = enabled
    app = appWithAllRoutes({
      services: { auditService, managingPrisonerAppsService, departmentsService },
      userSupplier: () => prisonUser,
    })
    const path = `/applications/${currentApplication.requestedBy.username}/${currentApplication.id}/forward`

    const response = await request(app).get(path).expect(200)
    expect(response.text).toContain(`value="${value}"`)
    if (enabled) {
      expect(response.text).not.toContain('value="business-hub"')
      expect(departmentsClient.getActiveDepartments).toHaveBeenCalledWith('LEI', prisonUser.username)
      expect(appsClient.getDepartments).not.toHaveBeenCalled()
    } else {
      expect(appsClient.getDepartments).toHaveBeenCalled()
      expect(departmentsClient.getActiveDepartments).not.toHaveBeenCalled()
    }

    await request(app).post(path).type('form').send({ forwardTo: value, forwardingReason: 'Please review' }).expect(302)
    expect(appsClient.forwardApp).toHaveBeenCalledWith(prisonUser.username, currentApplication.id, value, {
      message: 'Please review',
      visibility: 'STAFF_ONLY',
    })
  })
})
